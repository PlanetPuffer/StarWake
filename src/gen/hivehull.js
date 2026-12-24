// The shapes of the Hive-ark's four hulls (see hiveplan.js): three wrecks of three wars, one over and two under, their
// prows splayed like a claw, and what grew between them. Each is drawn through stations along its length. The plan puts
// its solids and working parts on these, and the look draws their skins (see render/hiveship.js), so what is hit is what
// is seen. The ship's own frame: +x starboard, +y up, its bow toward -z.
import { Vector3 } from 'three';

/** Where its maw's ring stands, deep between the prows. */
export const MAW_Z = -305;
/** The maw's and the throat's middle stand this far under the ship's axis. */
export const MOUTH_Y = -30;

/** Section outlines from the top round the right side to the bottom, [x, y] of the half width and half height. */
const SECTIONS = {
  slab: [[0, 1], [0.4, 1], [0.72, 1], [0.92, 0.8], [1, 0.52], [1, 0.1], [1, -0.32], [0.94, -0.68], [0.7, -1], [0.35, -1], [0, -1]],
  round: Array.from({ length: 13 }, (_, i) => [Math.sin((Math.PI * i) / 12), Math.cos((Math.PI * i) / 12)]),
};

/** `keys` ([z, ...values], z rising) at z: a smooth curve through them that never overshoots. */
function curve(keys, z) {
  const last = keys.length - 1;
  if (z <= keys[0][0]) return keys[0].slice(1);
  if (z >= keys[last][0]) return keys[last].slice(1);
  let i = 0;
  while (z > keys[i + 1][0]) i++;
  const [a, b] = [keys[i], keys[i + 1]], d = b[0] - a[0], t = (z - a[0]) / d;
  return a.slice(1).map((v, k) => {
    const slope = (j) => (keys[j + 1][k + 1] - keys[j][k + 1]) / (keys[j + 1][0] - keys[j][0]);
    const here = slope(i), at = (j, l, r) => (j < 0 || j > last - 1 ? here : l * r <= 0 ? 0 : (2 * l * r) / (l + r));
    const m0 = i ? at(i - 1, slope(i - 1), here) : here, m1 = i < last - 1 ? at(i + 1, here, slope(i + 1)) : here;
    const t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * v + (t3 - 2 * t2 + t) * d * m0 + (3 * t2 - 2 * t3) * b[k + 1] + (t3 - t2) * d * m1;
  });
}

const mix = (a, b, t) => a + (b - a) * t;

/**
 * A hull through `keys` ([z, half width, top, bottom, x, y], z rising from the nose). `point(z, u, off)`: on its skin,
 * `u` round it (0 the top, 0.25 its right flank, 0.5 its keel), `off` out from it. `normal(z, u)`. `at(z)`: its half
 * width `w`, `t` over and `b` under its middle `x`, `y` there. `line(from, to, u, off, step)`: its outline along the
 * ship at `u` (a number, or one of the way along), points every `step`. `round` the corners of its section.
 */
export function hull(keys, section, { steps = 40 } = {}) {
  const half = SECTIONS[section], ring = [...half, ...half.slice(1, -1).reverse().map(([x, y]) => [-x, y])];
  ring.push(ring[0]);
  const n = ring.length - 1, z0 = keys[0][0], z1 = keys[keys.length - 1][0];
  const at = (z) => { const [w, t, b, x = 0, y = 0] = curve(keys, z); return { w, t, b, x, y }; };
  const point = (z, u, off = 0) => {
    const { w, t, b, x, y } = at(z), k = (((u % 1) + 1) % 1) * n, i = Math.floor(k), f = k - i;
    const [ax, ay] = ring[i], [bx, by] = ring[i + 1], px = ax + (bx - ax) * f, py = ay + (by - ay) * f;
    const tall = py > 0 ? t : b, nx = -(by - ay) * tall, ny = (bx - ax) * w, m = Math.hypot(nx, ny) || 1; // the edge's own way out
    return [x + px * w + (nx / m) * off, y + py * tall + (ny / m) * off, z];
  };
  const normal = (z, u) => {
    const a = new Vector3(...point(z, u + 0.004)).sub(new Vector3(...point(z, u - 0.004)));
    const e = 2, b = new Vector3(...point(Math.min(z1, z + e), u)).sub(new Vector3(...point(Math.max(z0, z - e), u)));
    return a.cross(b).negate().normalize();
  };
  const line = (from, to, u, off = 0, step = 20) => {
    const count = Math.max(2, Math.round(Math.abs(to - from) / step));
    return Array.from({ length: count + 1 }, (_, i) => { const z = mix(from, to, i / count); return point(z, typeof u === 'function' ? u(i / count) : u, off); });
  };
  return { at, point, normal, line, z0, z1, steps, round: n };
}

const under = (z0, tip, side) => hull([[z0, ...tip], [z0 + 70, 27, 24, 32, side * 143, -84], [-250, 41, 36, 40, side * 131, -74], [-60, 46, 42, 42, side * 122, -65], [180, 46, 42, 42, side * 122, -64], [330, 42, 38, 38, side * 128, -69], [392, 36, 32, 32, side * 130, -71]], 'slab', { steps: 42 });

/** The three old hulls, and `core`, what grew between them: a narrow throat behind the maw, a great waist, a tail. */
export const HULLS = Object.freeze({
  over: hull([[-398, 6, 10, 14, 0, 142], [-346, 30, 26, 34, 0, 137], [-240, 44, 36, 40, 0, 123], [-60, 48, 42, 42, 0, 104], [180, 46, 42, 42, 0, 100], [330, 42, 38, 40, 0, 108], [388, 36, 32, 34, 0, 112]], 'slab', { steps: 40 }),
  starboard: under(-430, [5, 9, 14, 151, -91], 1),
  port: under(-392, [24, 22, 30, -146, -87], -1), // its prow broken off: it ends short
  core: hull([[-257, 62, 60, 60, 0, -30], [-226, 58, 56, 56, 0, -26], [-160, 44, 44, 44, 0, -16], [-90, 78, 78, 66, 0, -4], [0, 118, 122, 94, 0, 0], [80, 124, 130, 100, 0, 0], [160, 112, 116, 90, 0, 0], [240, 74, 76, 64, 0, 0], [310, 46, 46, 42, 0, 0], [346, 24, 24, 24, 0, 0], [374, 3, 3, 3, 0, 0]], 'round', { steps: 50 }),
});

/** Its engines' mouths, one at each hull's stern: port, over, starboard. */
export const NOZZLES = Object.freeze([[-130, -71, 440], [0, 110, 436], [130, -71, 440]].map(Object.freeze));
