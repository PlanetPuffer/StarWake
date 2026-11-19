// The sandbox sector as plain data: an asteroid belt around the spawn point,
// a planet and a star just beyond it, and nebula colours for the backdrop.
import { createRng } from '../core/rng.js';
import { createSpatialGrid } from '../sim/collision.js';

export const FIELD_RADIUS = 900;
export const CLEAR_RADIUS = 60;
/** A drawn rock may bump out this far past its collision radius; rocks are spaced so their drawn shapes never touch. */
export const ROCK_EXTENT = 1.15;
const TARGET_ASTEROIDS = 260;
const MIN_R = 3, MAX_R = 45;
const PLACE_ATTEMPTS = 40;

const PLANET_COLORS = {
  rocky: [[0x8a6a4f, 0xb89a72, 0x4e3b2c], [0x9c5a3c, 0xd29b6b, 0x5b2e1f], [0x6f7468, 0xa3a38f, 0x3c3f38]],
  ice: [[0xcfe8f5, 0x8fb8d6, 0x5a7fa8], [0xe6f0f2, 0xa9c9c4, 0x6a8f99]],
  gas: [[0xd9a066, 0xa8623a, 0xf2d6a2], [0x6fa3c9, 0x2f5c8a, 0xbfe0f0], [0xb58fd1, 0x5e3f8a, 0xe7d3f2]],
};
const STAR_COLORS = [0xfff1d6, 0xffd27a, 0xffa552, 0xff7a4a, 0xcfe0ff];
const NEBULA_COLORS = [
  [0x3a1c71, 0xd76d77], [0x0f3b5f, 0x2fb7a8], [0x5b1a3a, 0xff8a3d], [0x1b2a6b, 0x9a5cff], [0x123a2e, 0x7fd36b],
];

const len = (p) => Math.hypot(p[0], p[1], p[2]);
const toV = (p) => ({ x: p[0], y: p[1], z: p[2] });

function unitVector(r) {
  const z = r.range(-1, 1), a = r.range(0, Math.PI * 2), s = Math.sqrt(1 - z * z);
  const v = [s * Math.cos(a), s * Math.sin(a), z];
  const l = len(v);
  return [v[0] / l, v[1] / l, v[2] / l];
}

function gaussian(r) {
  return Math.sqrt(-2 * Math.log(1 - r.next())) * Math.cos(2 * Math.PI * r.next());
}

function planAsteroids(r) {
  const radii = Array.from({ length: TARGET_ASTEROIDS }, () => MIN_R + (MAX_R - MIN_R) * r.next() ** 3).sort((a, b) => b - a);
  const grid = createSpatialGrid(MAX_R * 2);
  const placed = [];
  const near = [];
  for (const radius of radii) {
    for (let attempt = 0; attempt < PLACE_ATTEMPTS; attempt++) {
      // A thick belt: uniform over the disc, flattened vertically.
      const a = r.range(0, Math.PI * 2);
      const d = Math.sqrt(r.next()) * FIELD_RADIUS;
      const pos = [Math.cos(a) * d, gaussian(r) * 110, Math.sin(a) * d];
      const l = len(pos);
      if (l > FIELD_RADIUS || l - radius < CLEAR_RADIUS) continue;
      near.length = 0;
      grid.query(toV(pos), (radius + MAX_R) * ROCK_EXTENT, near);
      if (near.some((o) => Math.hypot(o.pos[0] - pos[0], o.pos[1] - pos[1], o.pos[2] - pos[2]) < (o.radius + radius) * ROCK_EXTENT)) continue;
      const rock = {
        pos, radius,
        axis: unitVector(r),
        spin: r.range(0.05, 0.5) * (12 / Math.max(radius, 12)),
        variant: r.int(0, 5),
        destructible: radius < 12,
      };
      grid.insert(rock, toV(pos), radius);
      placed.push(rock);
      break;
    }
  }
  return placed;
}

function placeBody(r, radius, gapMin, gapMax, avoidDir) {
  for (;;) {
    const dir = unitVector(r);
    dir[1] *= 0.5; // keep big bodies nearer the belt plane so they frame the view
    const l = len(dir);
    const unit = [dir[0] / l, dir[1] / l, dir[2] / l];
    if (avoidDir && unit[0] * avoidDir[0] + unit[1] * avoidDir[1] + unit[2] * avoidDir[2] > 0.5) continue;
    const dist = FIELD_RADIUS + radius + r.range(gapMin, gapMax);
    return { dir: unit, pos: [unit[0] * dist, unit[1] * dist, unit[2] * dist] };
  }
}

export function planSandbox(seed) {
  const root = createRng(seed);
  const asteroids = planAsteroids(root.fork('asteroids'));

  const br = root.fork('bodies');
  const type = br.pick(['rocky', 'ice', 'gas']);
  const planetRadius = type === 'gas' ? br.range(500, 650) : br.range(380, 520);
  const planetAt = placeBody(br, planetRadius, 100, 500);
  const planet = {
    type,
    radius: planetRadius,
    pos: planetAt.pos,
    colors: br.pick(PLANET_COLORS[type]).slice(),
    rings: br.chance(type === 'gas' ? 0.7 : 0.15),
  };
  const starRadius = br.range(260, 420);
  const star = { radius: starRadius, pos: placeBody(br, starRadius, 400, 900, planetAt.dir).pos, color: br.pick(STAR_COLORS) };

  const nr = root.fork('nebula');
  const nebula = { colors: nr.pick(NEBULA_COLORS).slice(), density: nr.range(0.4, 0.9) };

  return { seed, asteroids, planet, star, nebula };
}
