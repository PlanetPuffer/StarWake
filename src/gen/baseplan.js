// The base of your own (the player reads Cairn): its land, fixed and the same for every pilot, and where everything on it
// stands, as data. A broad flat-topped mountain over a river valley; the tower stands at the origin, the strip runs along +x
// and out over the drop on the south side (+z), and an enemy lands on the other three. What stands there is drawn by
// render/base.js. Lengths are the game's units.
import { HOME } from './homesystem.js';
import { createRng } from '../core/rng.js';
import { createNoise3D, fbm3 } from '../core/noise.js';
import { smooth } from './terrain.js';
import { hypot2 } from '../sim/hypot.js';

const DEG = Math.PI / 180;
const noise = createNoise3D(createRng(41)), broad = createNoise3D(createRng(97));
/** The base's own noise, about -1 to 1, a wave `scale` long. */
export const baseNoise = (x, z, scale, octaves = 4, n = noise) => fbm3(n, x / scale, 0.37, z / scale, { octaves });
const mix = (a, b, t) => a + (b - a) * t;

/** The height of the plateau's top, and of the lower table round its foot. */
export const LEVEL = 200, LOWER = 100;
/** The strip: along +x at this z, from its inland end; how far past the brink it runs; half its deck's width; how deep its cutting lies. */
export const STRIP = Object.freeze({ z: 268, from: -205, past: 80, half: 8, deep: 9 });

/** 1 on the strip's side of the mountain (its drop), 0 on the three sides where an enemy lands. */
const stripSide = (a) => { const d = ((a / DEG + 540) % 360) - 180; return smooth(8, 32, d) * smooth(158, 126, d); };
/** No nearer than this at any angle: asked before `brink`, whose noise is dear. */
export const BRINK_LEAST = 340;
/** How far out the plateau's top reaches at angle `a`, near by on the strip's side and far on the three where an enemy lands, and the lower table under it. */
export const brink = (a) => mix(672 + 44 * Math.max(0, baseNoise(Math.cos(a) * 300, Math.sin(a) * 300, 200, 3)), BRINK_LEAST + 44 + 44 * baseNoise(Math.cos(a) * 300, Math.sin(a) * 300, 220, 3), stripSide(a));
/** No nearer than this in each degree round: looked at at every quarter of it, and less by more than it can come in between those. */
const BRINKS = Float64Array.from({ length: 360 }, (_, i) => Math.min(...[0, 0.25, 0.5, 0.75, 1].map((k) => brink((i + k) * DEG))) - 2);
/** Whether (x, z), `out` from the middle, is on the plateau's top, `by` units in from its edge. */
export function onTop(x, z, by, out = hypot2(x, z)) {
  if (out < BRINK_LEAST - by) return true;
  const a = Math.atan2(z, x);
  return out < BRINKS[Math.floor(a / DEG + 360) % 360] - by || out < brink(a) - by;
}
export const lowerBrink = (a) => brink(a) + 74 + 34 * baseNoise(Math.cos(a) * 500, Math.sin(a) * 500, 210, 3);
/** How far along x the plateau reaches at this z. */
export const edgeX = (z) => { let x = 0; while (Math.hypot(x, z) < brink(Math.atan2(z, x))) x += 2; return x; };
/** The strip's far end, out in the air, and the height of its deck. */
export const STRIP_END = edgeX(STRIP.z) + STRIP.past, STRIP_DECK = LEVEL - STRIP.deep;
/** How high your ship's middle stands on it. */
export const STANDS = STRIP_DECK + 1.7;
/** How far along the strip it stands, near its end: the drop is in sight past it. */
export const STAND_X = 285;
/** How far (x, z) is from the strip's middle line. */
export const offStrip = (x, z) => hypot2(Math.max(0, STRIP_FROM - x), z - STRIP_Z);
const { z: STRIP_Z, from: STRIP_FROM } = STRIP; // (asked thousands of times a look for a way: code that reads STRIP itself does not stay compiled, see tests/tools/stepcost.mjs --loops)

/**
 * The paving by the strip, where the base's own ships stand and roll. South of it two aprons, `from` to `to` along it: pads as far as `pads`, open down
 * to the strip before them; behind them a way at z TAXI_BACK, and to it from the strip a `lane`; `by` them the ground is level [x, z, r] for the crew's two landing plates. All of it lies at PAVED, but for the slope down to the
 * strip's deck.
 */
export const PAVED = STRIP_DECK + 1.9, TAXI_HALF = 4.5, TAXI_BACK = 322, TAXI_SOUTH = TAXI_BACK + TAXI_HALF;
export const APRONS = Object.freeze([[-130, -87.5, -77, []], [-26, 16.5, 27, [[2, 338, 9], [34, 342, 13.5]]]].map(([from, pads, lane, by]) => Object.freeze({ from, pads, lane, to: lane + TAXI_HALF, by })));
export const apronAt = (x) => APRONS.find(({ from, to }) => x > from && x < to);
/** Whether (x, z) is within `by` of an apron's paving, or between it and the strip. */
export const onApron = (x, z, by = 0) => z > STRIP_Z && APRONS.some(({ from, to }) => hypot2(Math.max(0, from - x, x - to), Math.max(0, z - TAXI_SOUTH)) <= by);
const SLOPE = Object.freeze([STRIP.z + STRIP.half + 4, STRIP.z + STRIP.half + 20]); // from the strip's edge up to the pads
/** How high the paving lies at z, on an apron, on the strip or before the halls. */
export const pavedAt = (z) => mix(STRIP_DECK, PAVED, Math.min(1, Math.max(0, (z - SLOPE[0]) / (SLOPE[1] - SLOPE[0]))));
/**
 * The Hangar's halls under the wall, in the rock north of the strip: eight side by side from `from` on, `apart` from each other, a ship in each at `z`, their
 * mouths at `mouth`; ships that come home go in at the gate at `lane` and through the rock, at `back`, to the halls' far ends (`hidden`).
 */
export const HALLS = Object.freeze({ from: -50, apart: 12, many: 8, z: 244, mouth: 251, hidden: 237, lane: -77, back: 226 });

/** The landing grounds outside, kept bare, `r` across the half, and the sections of wall each one faces: three near, and two `far` out where few of your guns reach. */
export const LANDINGS = Object.freeze([['east', 552, -40, [2, 3, 4]], ['north', 88, -540, [4, 5, 6]], ['west', -556, 12, [7, 8]], ['north-east', 324, -463, [4], true], ['north-west', -212, -524, [7], true]]
  .map(([id, x, z, faces, far = false]) => Object.freeze({ id, x, z, r: 70, faces, far })));
/** The plateau's top as it grew, and how high each landing ground, made level for a dropship's length, lies on it. */
const grownTop = (x, z) => LEVEL + 5 * baseNoise(x, z, 90, 3) * smooth(285, 340, Math.hypot(x, z)) + 0.5 * baseNoise(x, z, 30, 2);
const LEVELLED = LANDINGS.map(({ x, z, r }) => ({ x, z, r, y: grownTop(x, z) }));

/** The ground on top of the plateau, the strip's cutting in it. */
export function topAt(x, z) {
  let y = grownTop(x, z);
  for (const l of LEVELLED) y = mix(y, l.y, smooth(l.r, 48, Math.hypot(x - l.x, z - l.z)));
  if (x <= STRIP.from - 46) return y;
  const off = z - STRIP.z, floor = STRIP_DECK - 1.5, { half } = STRIP;
  if (off < 0) return mix(y, floor, smooth(-half - 35, -half - 25, off));
  y -= 7 * smooth(120, 50, off);
  if (off < 100) for (const { from, to, by } of APRONS) { // levelled under the pads and the ways round them, and by them where craft come down
    let d = Math.hypot(Math.max(0, from - x, x - to), Math.max(0, z - TAXI_SOUTH));
    if (d > 0) for (const [p, q, r] of by) d = Math.min(d, Math.max(0, Math.hypot(x - p, z - q) - r));
    if (d < 9) y = mix(y, PAVED - 1, smooth(9, 2, d));
  }
  return mix(floor, y, smooth(half + 9, half + 19, off));
}

/**
 * The four hills an outpost may be bought on, by the side of Cairn they lie on: [x, z], how high its `top` is, which way its strip runs (`yaw`, about the vertical, from +x), and the
 * landing grounds it looks over (`sees`): the south's side has none, it looks out for the raids that come in there. The hills are there whatever is bought.
 */
export const OUTPOSTS = Object.freeze([['west', -1020, 220, 250, 0.5, ['west', 'north-west']], ['north', 100, -1140, 170, 2.6, ['north', 'north-east', 'north-west']], ['east', 1120, 140, 250, 2.2, ['east', 'north-east']], ['south', -220, 1000, 230, 0.25, []]]
  .map(([id, x, z, top, yaw, sees]) => Object.freeze({ id, x, z, top, yaw, sees: Object.freeze(sees) })));
export const outpostAt = (id) => OUTPOSTS.find((o) => o.id === id);
/** How high over its hill's `top` an outpost's ground lies, clear of every rise of the land; and its strip: how far off the hill's middle its line runs, how far each way it goes, and half its deck's width. */
export const POST_FLOOR = 3.5, POST_STRIP = Object.freeze({ off: 27, long: 56, half: 6.5 });
/** The point of outpost `o` that is `along` its strip's way and `across` it from its middle, [x, z]. */
export const onPost = ({ x, z, yaw }, along, across) => [x + along * Math.cos(yaw) + across * Math.sin(yaw), z - along * Math.sin(yaw) + across * Math.cos(yaw)];
/** What of an outpost shoots, each on a stand of its own at the edge of its ground, from the level it comes with (`from`): `at` along and across, how `wide` its stand is and how high `up` it stands on it. All of it is for what flies: nothing lands there. */
export const POST_GUNS = Object.freeze([['flak', [-55, -32], 7, 6, 2], ['flak', [57, -26], 7, 6, 2], ['flakbattery', [20, -42], 10, 8, 3], ['flakbattery', [-34, -58], 11, 12, 4]].map(([id, at, wide, up, from]) => Object.freeze({ id, at: Object.freeze(at), wide, up, from })));
/** The pads its ships stand on, the second with the second ship: `at` as above, on the hill beside its ground; `out`, the way along its strip that one leaves. */
export const POST_PADS = Object.freeze([Object.freeze({ at: Object.freeze([78, 6]), out: 1, from: 3 }), Object.freeze({ at: Object.freeze([-84, -20]), out: -1, from: 4 })]);
/** The wall behind an outpost at level IV: its corners in turn, along and across; and how high it stands. */
export const POST_WALL = Object.freeze({ at: Object.freeze([[-74, 6], [-74, -6], [-62, -40], [-26, -56], [26, -60], [60, -44], [70, -12]].map(Object.freeze)), high: 7.7 });
const HILL = 118, SLOPE_OUT = 26, HILL_REACH = 175; // about how far out a hill's top is level, how far down its side goes on from there, and how far from its middle the land is its own
/** `y`, the land's own height at (x, z), brought up or down to the top of the outpost's hill there is there. */
function withHills(x, z, y) {
  for (const o of OUTPOSTS) {
    const d = Math.hypot(x - o.x, z - o.z);
    if (d >= HILL_REACH) continue;
    const r = HILL + 10 * baseNoise(x, z, 70, 2);
    return mix(y, o.top + 3 * baseNoise(x, z, 90, 2), smooth(r + SLOPE_OUT, r, d));
  }
  return y;
}

/** The land's heights: the valley's `floor`, its broad `rise`, its `swells`, and the other `table`s on it with the `step` on them. */
const LIES = { floor: -10, rise: 60, swells: 34, table: 125, step: 70 };
/** No land is higher than all of those together: every hill and all of the base's own ground is lower. */
const HIGHEST = LIES.floor + LIES.rise + LIES.swells + LIES.table + LIES.step;
/** The land beyond and under: the valley, the other tables, and what lies under the base's own ground and cliffs. */
function land(x, z) {
  const d = Math.hypot(x, z), a = Math.atan2(z, x);
  const valley = LIES.floor + LIES.rise * smooth(0.02, 0.4, Math.abs(baseNoise(x, z, 900, 3, broad))) + LIES.swells * baseNoise(x, z, 340, 4);
  const other = baseNoise(x + 2600, z - 700, 620, 3, broad) - 0.75 * smooth(1160, 830, d);
  const far = Math.max(valley, valley + LIES.table * smooth(0.16, 0.2, other) + LIES.step * smooth(0.34, 0.37, other));
  if (d > 820) return withHills(x, z, far); // past the lower table, whose brink is within it
  const lower = smooth(lowerBrink(a) - 8, lowerBrink(a) - 30, d), upper = smooth(brink(a) - 14, brink(a) - 36, d);
  return mix(mix(far, LOWER + 5 * baseNoise(x, z, 120, 3), lower), LEVEL - 26, upper);
}

/** The base's surface, for createTerrain (gen/terrain.js): planned by hand, with its own land, where a biome's is drawn from a seed. */
export const BASE_PLAN = Object.freeze({
  seed: 5, biome: 'base', land, highest: HIGHEST, mean: LEVEL - 34, sky: Object.freeze({ zenith: 0x5a8ce6, horizon: 0xdcd6fb }), ground: Object.freeze([0x75803f, 0x8d9650, 0xf1e6da]),
  liquid: Object.freeze({ kind: 'water', level: 0 }), sunElevation: HOME.star.noon.elevation, sunAzimuth: HOME.star.noon.azimuth, wind: 0.6, overlay: null,
});

/** The wall's corners in turn, [x, z]; the sides (by the corner they start at) with a gate in the middle. */
export const WALL = Object.freeze([[-60, 218], [95, 216], [205, 184], [266, 112], [292, -50], [240, -150], [110, -232], [-60, -250], [-215, -190], [-300, -60], [-292, 70], [-205, 178]]);
export const GATES = Object.freeze([0, 3, 9]);
/** The eight sections, each bought, improved and broken by itself: its sides, and the corner of it whose bastion carries its gun. */
export const SECTIONS = Object.freeze([[[0], 0], [[1, 2], 1], [[3], 3], [[4, 5], 5], [[6], 6], [[7], 7], [[8, 9], 9], [[10, 11], 11]].map(([sides, gun], i) => Object.freeze({ id: i + 1, sides, gun })));
/** Side `i` of the wall: its two corners. */
export const sideOf = (i) => [WALL[i], WALL[(i + 1) % WALL.length]];
/** How far out the wall runs at angle `a`. */
export function wallAt(a) {
  const u = Math.cos(a), v = Math.sin(a);
  return Math.max(...WALL.map((_, i) => { const [[ax, az], [bx, bz]] = sideOf(i), ex = bx - ax, ez = bz - az, k = u * ez - v * ex, t = (ax * ez - az * ex) / k, w = (ax * v - az * u) / k; return t > 0 && w >= 0 && w <= 1 ? t : 0; }));
}
/** Whether (x, z) is inside the wall by `by`. */
export function inWall(x, z, by = 0) {
  return WALL.every((_, i) => { const [[ax, az], [bx, bz]] = sideOf(i); return ((bx - ax) * (z - az) - (bz - az) * (x - ax)) / Math.hypot(bx - ax, bz - az) < -by; });
}
const SIDES = Object.freeze(WALL.map((_, i) => i));
/** Of each of them in turn, in plain numbers: where it starts, how far it goes along x and z, and how long it is, squared. */
const RUNS = Float64Array.from(WALL.flatMap((_, i) => { const [[ax, az], [bx, bz]] = sideOf(i), ex = bx - ax, ez = bz - az; return [ax, az, ex, ez, ex * ex + ez * ez]; }));
/** The wall's sides (their numbers) that may come within `by` of the line from (ax, az) to (bx, bz), into `out`: by the box each lies in. */
export function sidesBy(ax, az, bx, bz, by, out) {
  const x0 = Math.min(ax, bx) - by, x1 = Math.max(ax, bx) + by, z0 = Math.min(az, bz) - by, z1 = Math.max(az, bz) + by;
  out.length = 0;
  for (let i = 0; i < WALL.length; i++) {
    const [ux, uz] = WALL[i], [vx, vz] = WALL[(i + 1) % WALL.length];
    if ((ux >= x0 || vx >= x0) && (ux <= x1 || vx <= x1) && (uz >= z0 || vz >= z0) && (uz <= z1 || vz <= z1)) out.push(i);
  }
  return out;
}
/** How far (x, z) is from the wall's line, or of it only from `sides`. */
export function offWall(x, z, sides = SIDES) {
  let least = Infinity;
  for (let i = 0; i < sides.length; i++) {
    const k = 5 * sides[i], ax = RUNS[k], az = RUNS[k + 1], ex = RUNS[k + 2], ez = RUNS[k + 3], t = Math.min(1, Math.max(0, ((x - ax) * ex + (z - az) * ez) / RUNS[k + 4])), dx = x - ax - t * ex, dz = z - az - t * ez;
    least = Math.min(least, dx * dx + dz * dz);
  }
  return Math.sqrt(least);
}

/** A place in the yard, `deg` degrees round and `k` of the way out to the wall. */
const inYard = (deg, k) => { const a = deg * DEG, r = k * wallAt(a); return [Math.cos(a) * r, Math.sin(a) * r]; };
const spot = (zone, r) => ([x, z], i) => Object.freeze({ id: `${zone[0]}${i + 1}`, zone, x, z, r });
/** The 26 marked spots a defence may stand on, by their id in the save: eight inside (i1 to i8), one on each section of the wall (w1 to w8: its bastion), six outside (o1 to o6), four by the strip (s1 to s4). `r`: the half across. */
export const SPOTS = Object.freeze([
  ...[[17, 0.86], [70.5, 0.86], [122.5, 0.87], [187, 0.7], [212, 0.72], [237, 0.76], [262, 0.76], [287, 0.76]].map(([d, k]) => inYard(d, k)).map(spot('inside', 11)),
  ...SECTIONS.map(({ gun }) => WALL[gun]).map(spot('wall', 11.6)),
  ...[[345, 74], [342, -118], [206, -262], [-62, -312], [-350, -116], [-354, 116]].map(spot('outside', 13)),
  ...[[-150, 316], [-46, 318], [58, 312], [-268, 226]].map(spot('strip', 12)),
]);
/** How tall a section of wall stands over its foot at each level, of its drawing; how high `v` of that drawing then is. */
export const WALL_TALL = Object.freeze([0, 0.74, 0.9, 1]);
export const wallHigh = (level, v) => (v > 3 ? 3 + (v - 3) * WALL_TALL[level] : v);
/** Half a gate's opening between its towers; and how much higher than a gate's own its bridge is on a wall of `level` where vehicles of yours drive out by it (it clears 15). */
export const GATE_WAY = 17, bridgeOver = (level) => Math.max(0, 15 - wallHigh(level, 15.2));
/** A bastion's head, in the wall's drawing. */
export const BASTION = 21.4;
const PLATE = 0.95; // a marked spot's plate over its own height
/** The height a marked spot's plate is drawn at, its section of wall at `level` (a spot on the wall alone), and that of the feet of what stands on it. */
export const spotHigh = ({ zone, x, z }, level) => (zone === 'wall' ? LEVEL + wallHigh(level, BASTION) - 0.4 : (zone === 'inside' ? LEVEL : topAt(x, z)) + 0.6);
export const standHigh = (spot, level) => spotHigh(spot, level) + PLATE;
/** How far round it a shield dome of yours reaches. */
export const DOME_REACH = 96;
/** The nine building lots (l1 to l9), along the yard's near side and round its ends; `yaw`: which way its front looks. */
export const LOTS = Object.freeze([[-48, 0.73], [-22, 0.71], [4, 0.7], [30, 0.72], [57, 0.77], [84, 0.76], [108, 0.75], [137, 0.72], [161, 0.7]].map(([d, k], i) => { const [x, z] = inYard(d, k); return Object.freeze({ id: `l${i + 1}`, x, z, yaw: Math.atan2(436 - x, 606 - z) }); }));
/** Half a lot, across and along its front: the largest building's stand (the Hangar's); and half of what fills the town. */
export const LOT_HALF = Object.freeze([27, 22]);
export const FILL_HALF = Object.freeze({ houses: [16, 13], greenhouse: [12, 15], market: [17, 12], garden: [16, 16] });
/** What stands on the brink south of the town, by its angle round it: the cargo lift and the waterfall. */
export const CLIFF = Object.freeze({ port: 77 * DEG, lift: 103 * DEG, falls: 114 * DEG });
/**
 * The carts' two ways inside the wall, closed lines of [x, z] that share the stretch south of the town: round the town's foot, and round the
 * yard between the wall and what may stand there. No cart on them touches anything that stands, whatever is bought (`baselife.test.js`).
 */
export const CARTWAYS = Object.freeze([
  [[144, 3], [141, 13], [137, 22], [122, 48], [106, 70], [82, 94], [60, 112], [45, 121], [28, 128], [-15, 130], [-67, 124], [-90, 112], [-108, 100], [-113, 92], [-129, 60], [-140, 32], [-141, 20], [-135, -3], [-122, -43], [-107, -75], [-100, -87], [-94, -93], [-77, -103], [-25, -124], [0, -130], [26, -133], [49, -130], [82, -120], [92, -114], [103, -103], [128, -69], [136, -55], [139, -42], [143, -22]],
  [[239, 0], [242, 28], [240, 38], [232, 50], [210, 67], [204, 69], [182, 66], [169, 68], [142, 79], [79, 99], [72, 103], [49, 119], [32, 127], [11, 130], [-14, 130], [-33, 129], [-65, 124], [-73, 122], [-112, 102], [-126, 97], [-141, 95], [-149, 96], [-169, 112], [-176, 114], [-186, 111], [-195, 105], [-221, 83], [-225.4, 77.6], [-226.8, 71], [-226, 37], [-230, 12], [-230, 4], [-227, -21], [-221, -37], [-219, -45], [-218, -55], [-219, -64], [-220, -70], [-219, -76], [-210, -92], [-193, -113], [-179, -124], [-171, -133], [-170, -139], [-170, -151], [-167, -158], [-119, -197], [-109, -202], [-99, -204], [-55, -210], [-13, -213], [13, -212], [35, -207], [65, -197], [91, -195], [101, -193], [134, -179], [146, -172], [153, -164], [157, -156], [160, -148], [162, -140], [162, -134], [160, -128], [147, -118], [144, -106], [146, -94], [158, -55], [166, -46], [173, -43], [187, -46], [201, -52], [207, -51], [212, -49], [220, -42], [231, -24], [236, -14]],
].map((way) => Object.freeze(way)));
/** The four pads by the strip where the base's own ships stand, two on each: [x, z]; and half of how far apart those two are. */
export const PADS = Object.freeze([[-98, 306], [6, 306], [-119.5, 306], [-15.5, 306]]);
export const PAD_ASIDE = 5;
/** What the town fills itself with between them, and from how many levels of building owned. */
export const FILL = Object.freeze([[174, 0.72, 'houses', 0], [274.5, 0.7, 'greenhouse', 6], [123, 0.73, 'market', 3], [199.5, 0.72, 'garden', 4], [43.5, 0.86, 'houses', 0], [298.5, 0.78, 'houses', 7], [-9, 0.86, 'garden', 9], [224.5, 0.74, 'greenhouse', 11], [-35, 0.88, 'houses', 14], [249.5, 0.76, 'market', 17], [147.5, 0.88, 'houses', 20]]
  .map(([d, k, what, from]) => { const [x, z] = inYard(d, k); return Object.freeze({ x, z, yaw: Math.atan2(x, z), what, from }); }));
/**
 * Where a craft comes down by each thing that may be bought, by its id (`fill0`: the first of FILL; `crew` and `hands`: the crew at the strip's second pad): the
 * nearest place clear of all that may ever stand or drive there, the crane that mends it too, for a plate `plateSize` across the half. i3 and l7 share the one place there is. A gun on the wall has none: it is fed from its bastion.
 */
export const PLATES = Object.freeze({
  i1: [251, 51], i2: [41, 190], i3: [-88, 185], i4: [-185, -20], i5: [-155, -92], i6: [-96, -144], i7: [-26, -162], i8: [51, -155],
  o1: [351, 48], o2: [316, -112], o3: [182, -274], o4: [-46, -290], o5: [-376, -122], o6: [-328, 110],
  s1: [-176, 314], s2: [-20, 342], s3: [84, 324], s4: [-248, 210],
  l1: [128, -102], l2: [227, -83], l3: [157, 24], l4: [222, 105], l5: [134, 180], l6: [57, 147], l7: [-88, 185], l8: [-166, 162], l9: [-161, 38],
  fill0: [-192, 4], fill4: [193, 148], fill5: [75, -157], fill8: [173, -146], fill10: [-215, 105], crew: [34, 342], hands: [2, 338],
});
/** Half a plate: a hauler's, and a shuttle's by the houses and the crew. */
const PLATE_HALF = Object.freeze({ large: 12.5, small: 8 });
export const plateSize = (id) => (/^(fill|hands)/.test(id) ? PLATE_HALF.small : PLATE_HALF.large);
/** Every level bought of what is owned in `state` (`{ lots, walls, spots, store, port }`, the last two none unless given), the two guns given aside: what the town grows by. */
export const grownBy = ({ lots, walls, spots, store = [], port = null }) => [lots, walls, spots, store, port ? [port] : []].reduce((n, things) => n + Object.values(things).reduce((m, t) => m + (t.free ? 0 : t.level), 0), 0);
/** The middle of the gate in side `i`. */
export const gateAt = (i) => { const [a, b] = sideOf(i); return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
/** Which way the gate in side `i` looks: +z of its own frame is out of the base. */
export const gateYaw = (i) => { const [a, b] = sideOf(i), x = b[1] - a[1], z = a[0] - b[0], out = Math.sign(x * a[0] + z * a[1]); return Math.atan2(x * out, z * out); };
/** How far out the town's lowest terrace reaches: a vehicle that comes this near is at the tower's foot. */
export const TOWN_FOOT = 142;
/**
 * The ways an enemy's vehicles drive, laid by hand over open ground: from a landing ground to a section of the wall, through
 * it, and on between the lots to the tower's foot. `breach`: which of the points stands in the wall's line, where a whole
 * section stops them (a gate's middle, where it has one). None goes to section 1: the strip's cutting lies before it.
 */
export const WAYS = Object.freeze([
  ['east', 2, 3, [[552, -40], [302, 152], [271, 153], [248, 134], [231, 119], [195, 57], [135, 57]]],
  ['east', 3, 2, [[552, -40], [309, 36], [279, 31], [257, 28], [195, 57], [135, 57]]],
  ['east', 4, 2, [[552, -40], [303, -94], [276, -80], [257, -70], [189, -33], [141, -33]]],
  ['north', 4, 2, [[88, -540], [191, -216], [175, -191], [163, -172], [173, -138], [165, -112], [123, -75]]],
  ['north', 5, 2, [[88, -540], [28, -271], [25, -241], [23, -219], [-15, -171], [-15, -141]]],
  ['north', 6, 3, [[88, -540], [-125, -296], [-117, -260], [-106, -232], [-99, -211], [-87, -159], [-69, -129]]],
  ['west', 7, 2, [[-556, 12], [-326, 7], [-296, 5], [-274, 4], [-177, -3], [-141, -3]]],
  ['west', 8, 2, [[-556, 12], [-289, 121], [-266, 102], [-249, 89], [-231, -3], [-141, -3]]],
  ['north-east', 4, 2, [[324, -463], [290, -132], [258, -115], [242, -107], [220, -45], [189, -33], [141, -33]]],
  ['north-west', 7, 2, [[-212, -524], [-305, -119], [-274, -99], [-259, -89], [-225, -5], [-141, -3]]],
].map(([from, section, breach, points]) => Object.freeze({ from, section, breach, points })));
/** The same ways with the Garage on its lot (garageplan.js), which is where the last of them came in: that one breaks the same section further north and goes round it. Each keeps its number. `garage`: it stands there. */
export const WAYS_BY_GARAGE = Object.freeze(WAYS.map((way) => Object.freeze({ ...way, garage: true, ...(way.from === 'north-west' && { points: [[-212, -524], [-270, -172], [-243.8, -146.5], [-227, -135], [-201, -101], [-186, -89], [-128, -62]] }) })));
/** Which of either it is. */
export const wayNumber = (way) => (way.garage ? WAYS_BY_GARAGE : WAYS).indexOf(way);
const LANE = 42; // units either side of a way outside the wall that are kept bare: the lane furthest off its middle (sim/basevehicles.js), and half of who drives it
/** Whether (x, z) is within `by` of a way outside the wall. */
const onWay = (x, z, by) => WAYS.some(({ breach, points }) => points.some(([ax, az], i) => {
  if (i >= breach) return false;
  const ex = points[i + 1][0] - ax, ez = points[i + 1][1] - az, t = Math.min(1, Math.max(0, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez)));
  return (x - ax - t * ex) ** 2 + (z - az - t * ez) ** 2 < by * by;
}));
/** How far (x, z) is from the closed line `way` of [x, z]. */
export const offWay = (way, x, z) => way.reduce((least, [ax, az], i) => {
  const [bx, bz] = way[(i + 1) % way.length], ex = bx - ax, ez = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez)));
  return Math.min(least, Math.hypot(x - ax - t * ex, z - az - t * ez));
}, Infinity);
const TAKEN = Object.freeze([...LANDINGS.map(({ x, z, r }) => [x, z, r + 14]), ...SPOTS.map(({ x, z, r }) => [x, z, r + 5]), ...WALL.map(([x, z]) => [x, z, 22]), ...GATES.map((i) => [...gateAt(i), 36]), ...LOTS.map(({ x, z }) => [x, z, 31]), ...FILL.map(({ x, z }) => [x, z, 19]), ...PADS.map(([x, z]) => [x, z, 14])]);
/** Whether a thing `w` across the half may grow or lie at (x, z) on the plateau's top: nothing stands there, bought or yet to be, or drives by. */
export function bare(x, z, w) {
  if (x < STRIP_END && offStrip(x, z) < OFF_STRIP + w) return false;
  if (onApron(x, z, 2 + w)) return false;
  if (x * x + z * z < (TOWN_FOOT + 4 + w) ** 2) return false;
  for (const [p, q, r] of TAKEN) if ((x - p) ** 2 + (z - q) ** 2 < (r + w) ** 2) return false;
  return offWall(x, z) > 13 + w && !onWay(x, z, LANE + w);
}

const OFF_STRIP = STRIP.half + 25; // units from the strip's middle line that its cutting takes
const SHUT = Object.freeze([...WALL.map(([x, z]) => [x, z, 22]), ...LOTS.map(({ x, z }) => [x, z, 31]), ...FILL.map(({ x, z }) => [x, z, 20])]);
/** Whether something `w` across the half that drives may be at (x, z): on the plateau, and not in the strip's cutting, the town, the wall or its banks, a lot, what fills the town or the aprons its ships stand and roll on: by the strip it goes round behind them. */
export function drivable(x, z, w) {
  if ((x < STRIP_END && offStrip(x, z) < OFF_STRIP + w) || x * x + z * z < (TOWN_FOOT + w) ** 2) return false;
  if (onApron(x, z, w)) return false;
  for (let i = 0; i < SHUT.length; i++) {
    const [p, q, r] = SHUT[i];
    if ((x - p) ** 2 + (z - q) ** 2 < (r + w) ** 2) return false;
  }
  return offWall(x, z) > 11 + w && onTop(x, z, 20 + w); // (that last: its noise costs the most)
}
