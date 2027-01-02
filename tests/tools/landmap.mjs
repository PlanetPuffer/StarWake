// The land of a richer planet's landings drawn without a browser, to judge its shapes by: for each seed the whole arena from above
// (north, the way you start, up; the start a white dot) and under it the land from 420 up at the arena's south edge. No fog, no light of the game's own.
//   node tests/tools/landmap.mjs <out.jpg> [--seeds 1,2,3] [--wide 300] [--half 2400]
// Without seeds: the first landing of each region and then others, six in all. It says each seed's region. Needs ffmpeg.
import { spawnSync } from 'node:child_process';
import { planLava } from '../../src/gen/places/lava.js';

const arg = (name, or) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? or : process.argv[i + 1]; };
const out = process.argv[2], W = Number(arg('wide', 300)), HALF = Number(arg('half', 2400)), LOW = Math.round(W * 0.56);

/** Six seeds: two of the great place, and each other region, the first of each found; then one more. */
export function sixSeeds(plan = planLava) {
  const want = { caldera: 2, rivers: 2, basalt: 1, vents: 1 }, found = [];
  for (let seed = 1; found.length < 6 && seed < 400; seed++) { const { kind } = plan(seed).region; if (want[kind]-- > 0) found.push(seed); }
  return found;
}

const seeds = arg('seeds') ? arg('seeds').split(',').map(Number) : sixSeeds();
const wide = W * seeds.length, high = W + LOW, px = Buffer.alloc(wide * high * 3);
const put = (x, y, c) => { const k = (y * wide + x) * 3; for (let i = 0; i < 3; i++) px[k + i] = Math.max(0, Math.min(255, c[i])); };
seeds.forEach((seed, slot) => {
  const { land, liquid, region } = planLava(seed);
  const shade = (x, z) => {
    const h = land(x, z);
    if (h < liquid.level) return [255, 110 + 2 * (liquid.level - h), 20];
    const dx = land(x + 12, z) - land(x - 12, z), dz = land(x, z + 12) - land(x, z - 12), l = (0.62 * 24 + 0.55 * dx + 0.56 * dz) / Math.hypot(24, dx, dz);
    const up = Math.min(1, h / 330), lit = 35 + 170 * Math.max(0, l);
    return [lit * (0.62 + 0.3 * up), lit * (0.62 + 0.34 * up), lit * (0.68 + 0.4 * up)];
  };
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) put(slot * W + i, j, Math.hypot(i - W / 2, j - W / 2) < 3 ? [255, 255, 255] : i === 0 ? [0, 0, 0] : shade((i / W * 2 - 1) * HALF, (j / W * 2 - 1) * HALF));
  // From the south edge, column by column from near to far.
  const eye = [0, land(0, 2100) + 420, 2100], f = W * 0.62, sky = LOW * 0.3;
  for (let i = 0; i < W; i++) {
    let top = LOW;
    const side = (i - W / 2) / f;
    for (let d = 60; d < 6200 && top > 0; d += Math.max(5, d * 0.006)) {
      const x = side * d, z = eye[2] - d, h = Math.max(land(x, z), liquid.level), y = Math.max(0, Math.round(sky + (eye[1] - h) / d * f));
      if (y >= top) continue;
      const c = shade(x, z), far = Math.min(0.75, d / 7000);
      for (let q = y; q < top; q++) put(slot * W + i, W + q, c.map((v, k) => v * (1 - far) + [70, 62, 72][k] * far));
      top = y;
    }
    for (let q = 0; q < top; q++) put(slot * W + i, W + q, [44, 30, 38]);
  }
  console.log(seed, region.kind, 'great place', region.away ? `${Math.round(region.away)} off` : 'here');
});
const made = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${wide}x${high}`, '-i', '-', '-q:v', '3', out], { input: px });
if (made.status !== 0) throw new Error(String(made.stderr));
