// The warship the Swarm's last command drone builds round itself (docs/superpowers/specs/2026-12-24-swarm-design.md, "The
// fourth"): where each drone of it stands, for any number of them. A hull of frames twelve drones round, narrow and high at
// the bow, open at the stern; two turrets on the foredeck, a bridge and its mast behind them; four engines. With fewer
// drones the frames stand farther apart: the ship is as long, and thinner. The swarm flies and fires it (droneswarm.js).
// Its own frame: x to its right, y up, z toward the bow, its middle at nought.

const lerp = (a, b, t) => a + (b - a) * t;
/** `at` read off the line through `points` ([x, y], x rising). */
function along(points, at) {
  for (let i = 1; i < points.length; i++) if (at <= points[i][0]) return lerp(points[i - 1][1], points[i][1], (at - points[i - 1][0]) / (points[i][0] - points[i - 1][0]));
  return points[points.length - 1][1];
}

/** Half its beam and half its depth amidships; and its length, for so many drones or more. */
export const HULL = Object.freeze({ beam: 29, deep: 20, length: 292, from: 270, room: 0.6 });
/** One frame, from the deck's right round by the keel to its left: how far out and up, as shares, and which row of the broadside's guns (0 none). */
const FRAME = [[0.3, 0.8, 0], [0.8, 0.74, 1], [1, 0.26, 2], [0.96, -0.26, 3], [0.62, -0.74, 0], [0.2, -1, 0]];
export const ROUND = 2 * FRAME.length;
const WIDE = [[0, 0.16], [0.1, 0.46], [0.28, 0.88], [0.42, 1], [0.85, 1], [1, 0.84]], TALL = [[0, 0.5], [0.12, 0.72], [0.3, 0.95], [0.45, 1], [1, 0.94]], SHEER = [[0, 9], [0.14, 5], [0.34, 0], [1, 0]];
const EXTRA = 0.215, LEAST = 3;     // the share of its drones that stand off the frames; the fewest frames it has
const APART = 60;                   // frames farther apart than this have no plate between them

/**
 * The ship of `n` drones, `full` of them at its greatest: `{ slots, plates, length, apart }`. A slot: `x, y, z`; `gun` the side it fires to
 * (1 right, -1 left, 0 none) and its `row`, `burn` whether it is an engine's, `down` how far down the ship it is (0 the bow, 1 the stern)
 * and `spare`: what is taken first to mend a hole (0: never). `plates`: fours of slots with a sheet of armour between them.
 */
export function layShip(n, full = n) {
  const size = lerp(HULL.room, 1, Math.min(1, full / HULL.from)), long = HULL.length * lerp(0.72, 1, Math.min(1, (full - 120) / (HULL.from - 120)));
  const beam = HULL.beam * lerp(0.86, 1, size), deep = HULL.deep * lerp(0.86, 1, size), half = long / 2;
  const slots = [], plates = [], deck = 0.8 * deep;
  const add = (x, y, z, spare = 0, gun = 0, burn = false, row = 0) => slots.push({ x, y, z, gun, row, burn, spare, down: Math.min(1, Math.max(0, 0.5 - z / long)) }) - 1;
  const budget = Math.floor(n * EXTRA), frames = Math.max(LEAST, Math.floor((n - budget) / ROUND)), apart = long / (frames - 1);
  for (let i = 0; i < frames; i++) {
    const t = i / (frames - 1), w = along(WIDE, t) * beam, h = along(TALL, t) * deep, y0 = along(SHEER, t), z = half - t * long;
    const guns = t > 0.12 && t < 0.97;
    for (const [x, y, gun] of FRAME) add(x * w, y * h + y0, z, 0, guns && gun ? 1 : 0, false, gun - 1);
    for (const [x, y, gun] of FRAME.toReversed()) add(-x * w, y * h + y0, z, 0, guns && gun ? -1 : 0, false, gun - 1);
    if (i && apart <= APART) for (let j = 0; j < ROUND; j++) plates.push([(i - 1) * ROUND + j, (i - 1) * ROUND + ((j + 1) % ROUND), i * ROUND + ((j + 1) % ROUND), i * ROUND + j]);
  }
  // What stands off the frames, the first to be built the last to be spared.
  let left = n - frames * ROUND;
  const group = (spare, places, sheets = []) => {
    if (places.length > left) return;
    left -= places.length;
    const first = slots.length;
    for (const [x, y, z, burn = false] of places) add(x, y, z, spare, 0, burn);
    for (const sheet of sheets) plates.push(sheet.map((k) => first + k));
  };
  const at = (t) => half - t * long, corners = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
  group(1, corners.flatMap(([a, b]) => [[a * 0.62 * beam, b * 0.5 * deep, -half - 9, true], [a * 0.36 * beam, b * 0.5 * deep, -half - 9, true]]));
  group(2, [[0, 8, half + 9], [0, 7, half + 20], [0, 6, half + 32]]);
  const bridge = at(0.66), tall = deck + 1;
  group(3, [[12, tall + 7, bridge + 22], [13, tall + 7, bridge], [12, tall + 7, bridge - 20], [-12, tall + 7, bridge - 20], [-13, tall + 7, bridge], [-12, tall + 7, bridge + 22],
    [8, tall + 24, bridge + 11], [8, tall + 24, bridge - 10], [-8, tall + 24, bridge - 10], [-8, tall + 24, bridge + 11], [0, tall + 36, bridge + 2]],
  [[0, 1, 7, 6], [1, 2, 7, 7], [3, 4, 8, 8], [4, 5, 9, 8], [5, 0, 6, 9], [2, 3, 8, 7], [6, 7, 8, 9]]);
  const turret = (t, up, spare) => { const z = at(t), y = deck + up; group(spare, [[8, y, z + 8], [8, y, z - 8], [-8, y, z - 8], [-8, y, z + 8], [4, y + 1.5, z + 19], [-4, y + 1.5, z + 19], [4, y + 2.4, z + 30], [-4, y + 2.4, z + 30]], [[0, 1, 2, 3], [0, 3, 5, 4]]); };
  turret(0.44, 13, 4);
  turret(0.27, 9, 5);
  group(6, [[0, tall + 47, bridge], [0, tall + 58, bridge - 1], [11, tall + 42, bridge + 1], [-11, tall + 42, bridge + 1]]);
  group(7, corners.flatMap(([a, b]) => [[a * 0.62 * beam, b * 0.5 * deep, -half - 19, true], [a * 0.36 * beam, b * 0.5 * deep, -half - 19, true]]));
  group(8, [[5, tall + 9, at(0.82)], [-5, tall + 9, at(0.82)], [5, tall + 9, at(0.82) - 11], [-5, tall + 9, at(0.82) - 11], [0, tall + 20, at(0.82) - 5]]);
  for (let k = 0; left > 0; k++, left--) add(0, -deep - 8 - 7 * (k % 2), -half * 0.35 - 9 * k, 9); // the rest a fin along its keel
  return { slots, plates, length: long, apart, beam, deep };
}
