// The nebula's layouts by seed (src/gen/places/nebula.js) drawn without a browser, to judge them by: each from above (the way you come in facing
// up; the start a white dot, the lane pale with its buoys, the lighthouse yellow, lightning white, the planet grey) and under it the view from the start, plain shapes only.
//   node tests/tools/nebulamap.mjs <out.jpg> [--seeds 1,2,3] [--stand arch] [--wide 320] [--half 3600] [--planet]
// Without seeds: six, one of each stand, two of them with the lighthouse; with `--stand` six of that one. Needs ffmpeg.
import { spawnSync } from 'node:child_process';
import { planSector } from '../../src/gen/scene.js';
import { offLane, planNebula, seaAt } from '../../src/gen/places/nebula.js';

const arg = (name, or) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? or : process.argv[i + 1]; };
const out = process.argv[2], W = Number(arg('wide', 320)), HALF = Number(arg('half', 3600)), LOW = Math.round(W * 0.6), only = arg('stand');
const of = (seed) => planNebula(planSector(seed, 'nebula', { descent: process.argv.includes('--planet') }));
const six = () => {
  const want = { true: 2, false: 4 }, found = [], had = new Set();
  for (let s = 1; found.length < 6 && s < 2000; s++) { const n = of(s), lit = Boolean(n.lighthouse); if (only ? n.stand === only : !had.has(n.stand) && want[lit] > 0) { want[lit]--; had.add(n.stand); found.push(s); } }
  return found;
};
const seeds = arg('seeds') ? arg('seeds').split(',').map(Number) : six(), wide = W * 3, high = (W + LOW) * Math.ceil(seeds.length / 3), px = Buffer.alloc(wide * high * 3);
const rgb = (c) => [c >> 16, (c >> 8) & 255, c & 255], mix = (a, b, t) => a.map((v, k) => v + (b[k] - v) * Math.max(0, Math.min(1, t)));
seeds.forEach((seed, slot) => {
  const n = of(seed), { colours, lane, pillars, sea, lighthouse, buoys, bolts, planet } = n, [low, body, edge] = [colours.sea, colours.body, colours.edge].map(rgb);
  const X = (slot % 3) * W, Y = Math.floor(slot / 3) * (W + LOW), still = (x, z) => sea.lake && Math.hypot(x - sea.lake.x, z - sea.lake.z) < sea.lake.radius;
  const put = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (x < 1 || x >= W || y < 1 || y >= W + LOW) return; const k = ((Y + y) * wide + X + x) * 3; for (let i = 0; i < 3; i++) px[k + i] = Math.max(0, Math.min(255, c[i])); };
  const dot = (x, y, r, c, from = 0, to = W + LOW) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r && y + j >= from && y + j < to) put(x + i, y + j, c); };
  const balls = pillars.flatMap(({ spine }) => spine.slice(1).flatMap((b, i) => [0.25, 0.5, 0.75, 1].map((t) => mix(spine[i], b, t)))); // [x, y, z, half width]
  const flat = { points: lane.points.map(([a, , b]) => [a, 0, b]) };
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
    const x = ((i / W) * 2 - 1) * HALF, z = ((j / W) * 2 - 1.35) * HALF, level = seaAt(sea, x, z);
    let top = -Infinity;
    for (const b of balls) { const d = (x - b[0]) ** 2 + (z - b[2]) ** 2; if (d < b[3] ** 2) top = Math.max(top, b[1] + Math.sqrt(b[3] ** 2 - d)); }
    const ground = top > level ? mix(body, edge, (top - level) / 2600) : mix(low.map((v) => v * (still(x, z) ? 1.15 : 0.35)), low, (level + 1500) / 2600);
    put(i, j, offLane([x, 0, z], flat) < 125 ? mix(ground, [235, 242, 255], 0.55) : ground);
  }
  const on = ([x, , z]) => [(x / HALF + 1) * W / 2, (z / HALF + 1.35) * W / 2];
  if (planet) dot(...on(planet.pos), Math.round((planet.radius / HALF) * W / 2), [150, 150, 160], 0, W);
  for (const b of buoys) dot(...on(b.pos), 1, b.side < 0 ? [255, 176, 74] : [125, 255, 200], 0, W);
  for (const b of bolts) dot(...on(b.to), 3, [255, 255, 255], 0, W);
  if (lighthouse) dot(...on(lighthouse.at), 5, [255, 240, 60], 0, W);
  dot(...on([0, 0, 0]), 3, [255, 255, 255], 0, W);
  // From the start: a ray a pixel, to the nearest gas, sea or planet.
  const f = LOW / 2 / Math.tan(0.61), at = ([x, y, z]) => (z < -30 ? [W / 2 + (x / -z) * f, W + LOW * 0.5 - (y / -z) * f, f / -z] : null), depth = new Float64Array(W * LOW);
  for (let j = 0; j < LOW; j++) for (let i = 0; i < W; i++) {
    const x = (i - W / 2) / f, y = (LOW / 2 - j) / f, long = Math.hypot(x, y, 1), d = [x / long, y / long, -1 / long];
    let far = Infinity, c = mix([16, 14, 40], edge, 0.45 - Math.hypot(i - W * 0.55, j - LOW * 0.4) / W);
    const ball = (p, r) => { const on = p[0] * d[0] + p[1] * d[1] + p[2] * d[2], deep = r * r - (p[0] ** 2 + p[1] ** 2 + p[2] ** 2 - on * on); return on > 0 && deep > 0 ? on - Math.sqrt(deep) : Infinity; };
    const tilt = sea.slope * (d[0] * Math.sin(sea.way) - d[2] * Math.cos(sea.way)) - d[1], down = tilt > 0 ? -sea.level / tilt : Infinity;
    if (down < 16000 && seaAt(sea, d[0] * down, d[2] * down) > -Infinity) {
      const px = d[0] * down, pz = d[2] * down, wave = still(px, pz) ? 0.25 : Math.sin(px * 0.011 + Math.sin(pz * 0.006) * 2) * Math.sin(pz * 0.013) * 0.22;
      far = down; c = mix(low.map((v) => v * (0.85 + wave)), [60, 50, 90], down / 14000);
    }
    let hit = null;
    for (const b of balls) { const t = ball(b, b[3]); if (t < far) { far = t; hit = b; } }
    if (hit) {
      const p = d.map((v) => v * far), nn = p.map((v, k) => (v - hit[k]) / hit[3]), up = (p[1] - seaAt(sea, p[0], p[2])) / 1300, lump = 0.13 * Math.sin(p[0] * 0.02 + p[1] * 0.013) * Math.sin(p[1] * 0.017 + p[2] * 0.019);
      c = mix(mix(mix(low, body, up).map((v) => v * 0.55), edge, nn[0] * 0.75 + nn[1] * 0.2 + lump), [60, 50, 90], far / 12000);
    }
    if (planet) { const t = ball(planet.pos, planet.radius); if (t < far) { far = t; c = [170, 170, 180]; } }
    depth[j * W + i] = far; put(i, W + j, c);
  }
  const near = (p, r, c) => { const q = at(p); if (!q || q[0] < 1 || q[0] >= W || q[1] < W || q[1] >= W + LOW) return; if (Math.hypot(...p) < depth[Math.floor(q[1] - W) * W + Math.floor(q[0])]) dot(q[0], q[1], r(q[2]), c, W); };
  const line = (a, b, c, r = 0) => { for (let i = 0; i <= 400; i++) near(mix(a, b, i / 400), () => r, c); };
  for (const b of bolts) line(b.from, b.to, [235, 240, 255], 1);
  for (const b of buoys) near(b.pos, () => 1, b.side < 0 ? [255, 176, 74] : [125, 255, 200]);
  const out2 = (from, { way, up }, d) => [from[0] + Math.sin(way) * d, from[1] + up * d, from[2] - Math.cos(way) * d];
  if (lighthouse) { for (const p of lighthouse.parts) for (const s of p.spheres) near(s.pos, (k) => Math.max(1, Math.round(s.radius * k)), [235, 225, 205]); line(lighthouse.lamp, out2(lighthouse.lamp, lighthouse.beam, 2500), [255, 255, 235], 1); }
  else { const lamp = [Math.sin(n.far.toward) * n.far.away, n.far.up, -Math.cos(n.far.toward) * n.far.away]; line(lamp, out2(lamp, n.far.beam, 3500), [255, 255, 235]); }
  for (let i = 0; i < W; i++) put(i, 0, [0, 0, 0]);
  console.log(seed, colours.name, n.stand, lighthouse ? 'lighthouse' : 'beam from afar', `${pillars.length} pillars, drawn ${n.draws} times`);
});
const made = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${wide}x${high}`, '-i', '-', '-q:v', '3', out], { input: px });
if (made.status !== 0) throw new Error(String(made.stderr));
