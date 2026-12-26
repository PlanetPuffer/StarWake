// The home base's land: a broad flat-topped mountain over a river valley, its brink, the ground on top and where the base's
// wall runs. The tower stands at the origin.
import { createRng } from '../../../src/core/rng.js';
import { createNoise3D, fbm3 } from '../../../src/core/noise.js';
import { smooth } from '../../../src/gen/terrain.js';

const noise = createNoise3D(createRng(41)), broad = createNoise3D(createRng(97));
export const f = (x, z, scale, octaves = 4, n = noise) => fbm3(n, x / scale, 0.37, z / scale, { octaves });
export const mix = (a, b, t) => a + (b - a) * t;
export const DEG = Math.PI / 180, LEVEL = 200, LOWER = 100;
export const ACCENT = 0xb8527a; // deep pink, cooler and lighter than the enemy's red
/** The strip: along +x at this z, from its inland end; how far past the brink it goes; half its deck's width. */
export const STRIP = { z: 268, from: -205, past: 80, half: 8 };

/** 1 on the strip's side of the mountain (its drop), 0 on the three sides where an enemy lands. */
const stripSide = (a) => { const d = ((a / DEG + 540) % 360) - 180; return smooth(15, 36, d) * smooth(150, 122, d); };
/** How far out the plateau's top reaches at angle `a`, and the lower table under it. */
export const brink = (a) => mix(508 + 44 * Math.max(0, f(Math.cos(a) * 300, Math.sin(a) * 300, 200, 3)), 384 + 44 * f(Math.cos(a) * 300, Math.sin(a) * 300, 220, 3), stripSide(a));
export const lowerBrink = (a) => brink(a) + 74 + 34 * f(Math.cos(a) * 500, Math.sin(a) * 500, 210, 3);

/** The ground on top. `slot`: how deep the strip's cutting lies in it (0: none). */
export function topAt(x, z, slot = 0) {
  const d = Math.hypot(x, z), roll = 5 * f(x, z, 90, 3) * smooth(285, 340, d) + 0.5 * f(x, z, 30, 2);
  let y = LEVEL + roll;
  if (slot && x > STRIP.from - 46) { const off = z - STRIP.z; y = off < 0 ? mix(y, LEVEL - slot - 1.5, smooth(-STRIP.half - 35, -STRIP.half - 25, off)) : mix(LEVEL - slot - 1.5, y - 7 * smooth(120, 50, off), smooth(STRIP.half + 9, STRIP.half + 19, off)); }
  return y;
}
/** The land the game draws: it lies under the base's own ground and cliffs, and is the valley and the other tables. */
function land(x, z) {
  const d = Math.hypot(x, z), a = Math.atan2(z, x);
  const valley = -10 + 60 * smooth(0.02, 0.4, Math.abs(f(x, z, 900, 3, broad))) + 34 * f(x, z, 340, 4);
  const other = f(x + 2600, z - 700, 620, 3, broad) - 0.75 * smooth(1080, 700, d);
  const far = Math.max(valley, valley + 125 * smooth(0.16, 0.2, other) + 70 * smooth(0.34, 0.37, other));
  const lower = smooth(lowerBrink(a) - 8, lowerBrink(a) - 30, d), upper = smooth(brink(a) - 14, brink(a) - 36, d);
  return mix(mix(far, LOWER + 5 * f(x, z, 120, 3), lower), LEVEL - 26, upper);
}

const plan = {
  seed: 5, biome: 'ocean', sky: { zenith: 0x5a8ce6, horizon: 0xdcd6fb }, ground: [0x75803f, 0x8d9650, 0xf1e6da], liquid: { kind: 'water', level: 0 },
  sunElevation: 36 * DEG, sunAzimuth: -8 * DEG, wind: 0.6, overlay: null,
};
export const terrain = {
  plan, pads: [], heightAt: land, mean: LEVEL - 34, ceiling: LEVEL + 900,
  liquidAt: (x, z) => (plan.liquid.level > land(x, z) ? plan.liquid : null),
  surfaceAt: (x, z) => Math.max(plan.liquid.level, land(x, z)),
  normalAt(x, z, out) { return out.set(land(x - 2, z) - land(x + 2, z), 4, land(x, z - 2) - land(x, z + 2)).normalize(); },
};

/** The wall's corners in turn, [x, z]; the sides (by the corner they start at) with a gate in the middle. */
export const WALL = [[-60, 218], [95, 216], [205, 184], [266, 112], [292, -50], [240, -150], [110, -232], [-60, -250], [-215, -190], [-300, -60], [-292, 70], [-205, 178]];
export const GATES = [0, 3, 9];
/** The eight sections, each bought, improved and broken by itself: its sides, and the corner of it that carries its gun. */
export const SECTIONS = [{ sides: [0], gun: 0 }, { sides: [1, 2], gun: 1 }, { sides: [3], gun: 3 }, { sides: [4, 5], gun: 5 }, { sides: [6], gun: 6 }, { sides: [7], gun: 7 }, { sides: [8, 9], gun: 9 }, { sides: [10, 11], gun: 11 }];
/** The three landing grounds outside, kept bare: [x, z, across the half]. East, north, west. */
export const LANDINGS = [[412, -8, 70], [62, -372, 70], [-424, 8, 70]];
/** How far out the wall runs at angle `a`. */
export function wallAt(a) {
  const u = Math.cos(a), v = Math.sin(a);
  return Math.max(...WALL.map(([ax, az], i) => { const [bx, bz] = WALL[(i + 1) % WALL.length], ex = bx - ax, ez = bz - az, k = u * ez - v * ex, t = (ax * ez - az * ex) / k, w = (ax * v - az * u) / k; return t > 0 && w >= 0 && w <= 1 ? t : 0; }));
}
const inYard = (deg, k) => { const a = deg * DEG, r = k * wallAt(a); return [Math.cos(a) * r, Math.sin(a) * r]; };
/** The marked spots, by zone: eight inside, one on each section of wall (its bastion), six outside, four by the strip. */
export const SPOTS = {
  inside: [[17, 0.86], [70.5, 0.86], [122.5, 0.87], [187, 0.7], [212, 0.72], [237, 0.76], [262, 0.76], [287, 0.76]].map(([d, k]) => inYard(d, k)),
  outside: [[345, 74], [342, -118], [206, -262], [-62, -312], [-350, -116], [-354, 116]],
  strip: [[-150, 316], [-46, 318], [58, 312], [-268, 226]],
};
/** The four parking pads by the strip, two of them there from the start: [x, z]. */
export const PADS = [[-98, 306], [6, 306], [-98, 332], [6, 332]];
/** The nine building lots, along the yard's near side and round its ends: [x, z, which way its front looks]. */
export const LOTS = [[-48, 0.73], [-22, 0.71], [4, 0.7], [30, 0.72], [57, 0.77], [84, 0.76], [108, 0.75], [137, 0.72], [161, 0.7]].map(([d, k]) => { const [x, z] = inYard(d, k); return [x, z, Math.atan2(436 - x, 606 - z)]; });
export const BUILT = ['gunnery', 'radar', 'homes', 'power', 'hangar', 'workshop', 'beacon', 'medical', 'builders'];
/** What the town fills itself with, and from how many levels owned: [x, z, yaw, what]. */
export const FILL = [[174, 0.72, 'houses', 0], [274.5, 0.7, 'greenhouse', 6], [97, 0.86, 'market', 3], [199.5, 0.72, 'garden', 4], [43.5, 0.86, 'houses', 0], [299, 0.74, 'houses', 7], [-9, 0.86, 'garden', 9], [224.5, 0.74, 'greenhouse', 11], [-35, 0.88, 'houses', 14], [249.5, 0.76, 'market', 17], [147.5, 0.88, 'houses', 20]].map(([d, k, what, from]) => { const [x, z] = inYard(d, k); return [x, z, Math.atan2(x, z), what, from]; });
/** Whether (x, z) is inside the wall by `by`. */
export function inWall(x, z, by = 0) {
  return WALL.every(([ax, az], i) => { const [bx, bz] = WALL[(i + 1) % WALL.length], l = Math.hypot(bx - ax, bz - az); return ((bx - ax) * (z - az) - (bz - az) * (x - ax)) / l < -by; });
}
/** How far along x the plateau reaches at this z. */
export const edgeX = (z) => { let x = 0; while (Math.hypot(x, z) < brink(Math.atan2(z, x))) x += 2; return x; };
/** How far (x, z) is from the strip's middle line. */
export const offStrip = (x, z) => Math.hypot(Math.max(0, STRIP.from - x), z - STRIP.z);

const A = { eye: [436, 366, 606], look: [2, 230, 46], fov: 37 };
export const VIEWS = {
  wide: { ...A, ships: [{ at: [-62, 27, -150], yaw: -1 }, { at: [-40, 40, -215], yaw: -1 }] },
  high: { eye: [560, 640, 760], look: [0, 190, 10], fov: 46 },
  strip: { you: 232, eye: [217.5, LEVEL + 0.5, STRIP.z + 5.4], look: [290, LEVEL - 24, STRIP.z - 6], fov: 62, ships: [{ at: [14, 17, -62], yaw: 0.2 }, { at: [40, 24, -96], yaw: 0.2 }] },
};
