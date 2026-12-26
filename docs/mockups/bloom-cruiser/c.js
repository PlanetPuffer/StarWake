// Shape C, the crescent: a ship that stands tall, a thick armoured curve with its horns to the front and its engines
// behind the middle. Wrecks hang in the curve on taut lines; one at a time they go into the cradle at its heart, which
// shuts on them and opens on a raider awake.
import { AHEAD, TAU, block, brick, hash, horn, house, lames, lerp, ship, solid, spitter, tile, winch } from './kin.js';

const UNIT = 21, R = 7.2, ZC = -4.6, DEG = Math.PI / 180;
/** `r` out from the curve's middle line at `a` degrees round from the stern, up. */
const on = (a, r, x = 0) => [x, Math.sin(a * DEG) * (R + r), ZC + Math.cos(a * DEG) * (R + r)];
const WINCHES = [58, 27, -27, -56].map((a) => [on(a, -0.95), [0, -Math.sin(a * DEG), -Math.cos(a * DEG)]]);
const SPITS = [[[0, 2.6, 4.2], [0, 1, 0]], [[0, -2.5, 4.2], [0, -1, 0]]];
/** The mouth of each winch, where its line leaves it. */
export const MOUTHS = [58, 27, -27, -56].map((a) => on(a, -1.8));
/** The curve at `a`: half its width, how far it stands out behind and in to the front. Its upper horn is the longer. */
const RUN = [[-86, 0.14, 0.2, 0.2], [-68, 0.85, 0.95, 0.75], [-40, 1.5, 1.6, 1.0], [0, 1.85, 1.9, 1.1], [45, 1.6, 1.75, 1.05], [80, 1.05, 1.15, 0.8], [108, 0.14, 0.2, 0.2]];
function curve(a) {
  let i = 0;
  while (i < RUN.length - 2 && a > RUN[i + 1][0]) i++;
  const [p, q] = [RUN[i], RUN[i + 1]], t = Math.max(0, Math.min(1, (a - p[0]) / (q[0] - p[0]))), [w, back, front] = [1, 2, 3].map((n) => lerp(p[n], q[n], t));
  return [[0.16, back], [0.72, back * 0.62], [1, -0.05], [0.62, -front], [-0.62, -front], [-1, -0.05], [-0.72, back * 0.62], [-0.16, back]].map(([x, r]) => on(a, r, x * w));
}
/** The cradle's leaf: half a pod of armour that shuts round a wreck. */
function leaf(k, s) {
  const ring = (z, w, h) => [[0.03, h], [w * 0.7, h * 0.72], [w, 0], [w * 0.7, -h * 0.72], [0.03, -h], [0.03, -h + 0.3], [w * 0.7 - 0.25, -h * 0.6], [w - 0.32, 0], [w * 0.7 - 0.25, h * 0.6], [0.03, h - 0.3]].map(([x, y]) => [s * x, y, z]);
  solid(k, [ring(-4.0, 0.42, 0.5), ring(-3.2, 1.15, 1.25), ring(-1.6, 1.6, 1.65), ring(0.2, 1.45, 1.45)], { ends: ['metal', 'dark'], paint: (i, j) => (j < 4 ? 'patch' : j === 4 || j === 9 ? 'metal' : 'dark'), armour: (i, j) => (j < 4 ? { layer: true, rise: 0.12, gap: 0.045, cut: i ? 2 : 1, paint: 'body' } : null) });
  for (const z of [-2.9, -1.9, -0.9]) brick(k, [s * 0.95, s * 1.2], [-0.5, 0.5], [z, z + 0.16], 'vein');
}

function* draw(k, rig) {
  // Lapped from each horn to the middle.
  const dress = { lap: 2.4, about: (a) => on(a, 0), swells: [0.93, 1.08, 1.05], cut: 2, under: (j) => j === 2 || j === 4 };
  lames(k, curve, [106, 92, 77, 62, 47, 32, 16], { ...dress, salt: 4 });
  yield;
  lames(k, curve, [-85, -71, -57, -43, -29, -15], { ...dress, salt: 9 });
  solid(k, [-17, -6, 6, 18].map(curve), { paint: () => 'patch' });
  yield;
  // Ivory down the horns' tips, and a keel of plates standing off the outer edge.
  for (const [a, b] of [[104, 117], [-83, -95]]) k.rod(on(a, 0), on(b, -0.1), 0.3, { r1: 0.03, seg: 6, paint: 'metal' });
  for (let a = -64; a <= 84; a += 11) if (Math.abs(a) > 20) {
    const back = curve(a)[0], out = Math.hypot(back[1], back[2] - ZC) - R, d = Math.sign(a) * 5.2;
    block(k, [on(a - d, out - 0.15, 0.11), on(a + d * 0.7, out - 0.15, 0.11), on(a + d * 0.7, out - 0.15, -0.11), on(a - d, out - 0.15, -0.11)], [on(a - d, out + 0.26, 0.07), on(a + d * 0.1, out + 0.12, 0.07), on(a + d * 0.1, out + 0.12, -0.07), on(a - d, out + 0.26, -0.07)], 'accent');
  }
  // The inner curve: red light between ivory frames, where the wrecks hang.
  for (let a = -66; a <= 84; a += 5) {
    if (Math.abs(a) < 15 || WINCHES.some((_, i) => Math.abs(a - [58, 27, -27, -56][i]) < 6)) continue;
    const front = curve(a)[3], r = Math.hypot(front[1], front[2] - ZC) - R, w = front[0] * 0.9, wide = a % 10 ? 0.7 : 1.3;
    for (const [paint, hw, rise, x] of a % 10 ? [['vein', w * 0.8, 0.1, 0]] : [['metal', w * 1.15, 0.26, 0]]) block(k, [on(a - wide, r + 0.05, x - hw), on(a + wide, r + 0.05, x - hw), on(a + wide, r + 0.05, x + hw), on(a - wide, r + 0.05, x + hw)], [on(a - wide * 0.7, r - rise, x - hw * 0.8), on(a + wide * 0.7, r - rise, x - hw * 0.8), on(a + wide * 0.7, r - rise, x + hw * 0.8), on(a - wide * 0.7, r - rise, x + hw * 0.8)], paint);
  }
  // Lit slits down the flanks of the curve.
  for (let a = -52; a <= 66; a += 3) if (Math.abs(a) > 19 && hash(a, 2) > 0.35) for (const s of [1, -1]) {
    const e = curve(a)[2], x = s * (e[0] + 0.02);
    block(k, [on(a - 0.7, 0.1, x), on(a + 0.7, 0.1, x), on(a + 0.7, -0.05, x), on(a - 0.7, -0.05, x)], [on(a - 0.7, 0.1, x + s * 0.13), on(a + 0.7, 0.1, x + s * 0.13), on(a + 0.7, -0.05, x + s * 0.13), on(a - 0.7, -0.05, x + s * 0.13)], 'vein');
  }
  yield;
  // The hull astride its middle: from the cradle's root aft to the engines.
  const hull = (z) => { const t = (z - 0.2) / 6.6, w = lerp(1.7, 2.15, Math.sin(Math.min(1, t) * Math.PI)), h = lerp(1.75, 2.35, Math.sin(Math.min(1, t) * Math.PI)); return [[0.35, 1], [0.8, 0.72], [1, 0.1], [0.82, -0.62], [0.35, -1], [-0.35, -1], [-0.82, -0.62], [-1, 0.1], [-0.8, 0.72], [-0.35, 1]].map(([x, y]) => [x * w, y * h, z]); };
  lames(k, hull, [0.2, 2.4, 4.6, 6.6], { salt: 14, cut: 2, under: (j) => j > 2 && j < 6 });
  // Two outriggers held off its flanks, each with an engine: kin to the Ovarch's.
  for (const s of [1, -1]) {
    lames(k, (z) => { const w = z < 0 ? lerp(0.12, 0.62, (z + 3.4) / 3.4) : lerp(0.62, 0.8, Math.min(1, z / 5)), x = 3.3; return [[-0.6, 0.9], [0.5, 0.8], [1, 0], [0.4, -1.1], [-0.7, -0.7]].map(([a, b]) => [s * (x + a * w), b * w, z]); }, [-3.4, -1.2, 1.4, 4.0, 6.2], { salt: s > 0 ? 17 : 19, cut: 2, under: (j) => j > 1 && j < 4 });
    for (const z of [1.6, 4.4]) block(k, [[s * 1.7, 0.45, z - 0.5], [s * 3.1, 0.3, z - 0.4], [s * 3.1, -0.2, z - 0.4], [s * 1.7, -0.4, z - 0.5]], [[s * 1.7, 0.45, z + 0.6], [s * 3.1, 0.3, z + 0.5], [s * 3.1, -0.2, z + 0.5], [s * 1.7, -0.4, z + 0.6]], 'patch', 'accent');
    horn(k, [s * 3.3, 0, 7.6], 0.68);
  }
  for (const [y, r] of [[1.15, 0.85], [-1.15, 0.85]]) horn(k, [0, y, 8.0], r);
  yield;
  // The cradle's root, a ring of light behind the leaves.
  k.drum([0, 0], [[0.45, 1.3, 1.3, 'accent'], [0.1, 1.55, 1.55, 'metal'], [-0.05, 1.45, 1.45, 'dark'], [-0.05, 1.1, 1.1, 'vein'], [0.0, 0.7, 0.7, 'soot'], [0.0, 0.01, 0.01, 'soot']].reverse(), { seg: 14, both: false });
  for (const s of [1, -1]) rig.act('cradle', { how: 'turn', hinge: [s * 1.45, 0, 0.3], axis: [0, 1, 0], turn: s * -0.85 }, () => leaf(k, s));
  house(k, [0, 2.15, 2.2], 0.6);
  WINCHES.forEach(([at, n], i) => winch(k, rig, `winch-${i + 1}`, at, n, 0.62));
  SPITS.forEach(([at, n], i) => spitter(k, rig, `spit-${i + 1}`, at, n, 0.6));
}

export const C = ship({ id: 'crescent', name: 'crescent', unit: UNIT, length: 13.5, size: 0.6, winches: WINCHES, spits: SPITS, cuts: [-1.5, 1.6], draw,
  more: { cradle: { at: [0, 0, -2], n: AHEAD }, horn: { at: on(66, 0.8, 0.6), n: [0.6, 0.8, 0], r: 26 } } });
