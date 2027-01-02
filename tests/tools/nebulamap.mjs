// The nebula's layouts by seed (src/gen/places/nebula.js) drawn without a browser, to judge them by: each from above (the way you come in facing
// up; the start a white dot, the lane pale with its buoys, the lighthouse yellow, lightning white, the planet grey) and under it the view from the start, flat shapes only.
//   node tests/tools/nebulamap.mjs <out.jpg> [--seeds 1,2,3] [--wide 320] [--half 3600] [--planet]
// Without seeds: six, two of them with the lighthouse. Needs ffmpeg.
import { spawnSync } from 'node:child_process';
import { planSector } from '../../src/gen/scene.js';
import { offLane, pillarAt, planNebula, seaAt } from '../../src/gen/places/nebula.js';

const arg = (name, or) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? or : process.argv[i + 1]; };
const out = process.argv[2], W = Number(arg('wide', 320)), HALF = Number(arg('half', 3600)), LOW = Math.round(W * 0.6);
const of = (seed) => planNebula(planSector(seed, 'nebula', { descent: process.argv.includes('--planet') }));
const six = () => { const want = { true: 2, false: 4 }, found = []; for (let s = 1; found.length < 6; s++) if (want[Boolean(of(s).lighthouse)]-- > 0) found.push(s); return found; };
const seeds = arg('seeds') ? arg('seeds').split(',').map(Number) : six(), wide = W * 3, high = (W + LOW) * Math.ceil(seeds.length / 3), px = Buffer.alloc(wide * high * 3);
const rgb = (c) => [c >> 16, (c >> 8) & 255, c & 255], mix = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t);
seeds.forEach((seed, slot) => {
  const n = of(seed), { colours, lane, pillars, sea, lighthouse, buoys, bolts, planet } = n, [low, body, edge] = [colours.sea, colours.body, colours.edge].map(rgb);
  const X = (slot % 3) * W, Y = Math.floor(slot / 3) * (W + LOW);
  const put = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (x < 1 || x >= W || y < 0 || y >= W + LOW) return; const k = ((Y + y) * wide + X + x) * 3; for (let i = 0; i < 3; i++) px[k + i] = Math.max(0, Math.min(255, c[i])); };
  const dot = (x, y, r, c, from = 0, to = W + LOW) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r && y + j >= from && y + j < to) put(x + i, y + j, c); };
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
    const x = ((i / W) * 2 - 1) * HALF, z = ((j / W) * 2 - 1.35) * HALF, tall = pillars.filter((p) => { const c = pillarAt(p, 0); return Math.hypot(x - c.x, z - c.z) < c.wide; }).map((p) => p.high);
    put(i, j, tall.length ? mix(body, edge, Math.max(...tall) / 2400) : mix(low.map((v) => v * 0.45), offLane([x, 0, z], { points: lane.points.map(([a, , b]) => [a, 0, b]) }) < 125 ? [230, 240, 255] : low, Math.max(0, Math.min(1, (seaAt(sea, x, z) + 1300) / 1100))));
  }
  const on = ([x, , z]) => [(x / HALF + 1) * W / 2, (z / HALF + 1.35) * W / 2];
  if (planet) dot(...on(planet.pos), Math.round((planet.radius / HALF) * W / 2), [150, 150, 160], 0, W);
  for (const b of buoys) dot(...on(b.pos), 1, b.side < 0 ? [255, 176, 74] : [125, 255, 200], 0, W);
  for (const b of bolts) dot(...on(b.to), 3, [255, 255, 255], 0, W);
  if (lighthouse) dot(...on(lighthouse.at), 5, [255, 240, 60], 0, W);
  dot(...on([0, 0, 0]), 3, [255, 255, 255], 0, W);
  // From the start, far to near.
  const f = LOW / 2 / Math.tan(0.61), at = ([x, y, z]) => (z < -30 ? [W / 2 + (x / -z) * f, W + LOW * 0.5 - (y / -z) * f, f / -z] : null);
  for (let j = 0; j < LOW; j++) for (let i = 0; i < W; i++) put(i, W + j, mix([16, 14, 40], edge, Math.max(0, 0.45 - Math.hypot(i - W * 0.55, j - LOW * 0.4) / W)));
  const things = [...pillars.map((p) => ({ z: p.foot[1], p })), ...Array.from({ length: 30 }, (_, i) => ({ z: -6000 + i * 190, sea: true })), ...(planet ? [{ z: planet.pos[2], planet }] : [])].sort((a, b) => a.z - b.z);
  for (const t of things) {
    const dim = Math.max(0, Math.min(0.6, -t.z / 9000));
    if (t.planet) { const q = at(t.planet.pos); if (q) dot(q[0], q[1], Math.round(t.planet.radius * q[2]), [170, 170, 180], W); } else if (t.sea) for (let i = 0; i < W; i++) {
      const x = ((i - W / 2) / f) * -t.z, q = t.z < -60 && at([x, seaAt(sea, x, t.z) + 60 * Math.sin(x * 0.011 + t.z), t.z]);
      if (q) for (let y = Math.max(W, Math.round(q[1])); y < W + LOW; y++) put(i, y, mix(low.map((v) => v * (y - q[1] < 3 ? 1.25 : 0.9)), [60, 50, 90], dim));
    } else for (let h = -900; h < t.p.high; h += 14) {
      const c = pillarAt(t.p, h), q = at([c.x, h, c.z]); if (!q || c.wide <= 0) continue;
      const half = c.wide * q[2], thick = 14 * q[2] + 1;
      for (let i = -half; i <= half; i++) for (let y = 0; y < thick; y++) if (q[1] - y >= W) put(q[0] + i, q[1] - y, mix(mix(low, body, Math.min(1, (h + 900) / 1100)), i > half * 0.6 ? edge : [40, 24, 70], i > half * 0.6 ? 0.6 : dim));
    }
  }
  const line = (a, b, c, r = 0) => { const p = at(a), q = at(b); if (p && q) for (let i = 0; i <= 300; i++) dot(mix(p, q, i / 300)[0], mix(p, q, i / 300)[1], r, c, W); };
  for (const b of bolts) line(b.from, b.to, [235, 240, 255], 1);
  for (const b of buoys) { const q = at(b.pos); if (q) dot(q[0], q[1], 1, b.side < 0 ? [255, 176, 74] : [125, 255, 200], W); }
  const out2 = (from, { way, up }, d) => [from[0] + Math.sin(way) * d, from[1] + up * d, from[2] - Math.cos(way) * d];
  if (lighthouse) { for (const p of lighthouse.parts) for (const s of p.spheres) { const q = at(s.pos); if (q) dot(q[0], q[1], Math.max(1, Math.round(s.radius * q[2])), [235, 225, 205], W); } line(lighthouse.lamp, out2(lighthouse.lamp, lighthouse.beam, 500), [255, 255, 235], 1); }
  else { const lamp = [Math.sin(n.far.toward) * n.far.away, n.far.up, -Math.cos(n.far.toward) * n.far.away]; line(lamp, out2(lamp, n.far.beam, 3500), [255, 255, 235]); }
  for (let i = 0; i < W; i++) put(i, 0, [0, 0, 0]);
  console.log(seed, colours.name, n.stand, lighthouse ? 'lighthouse' : 'beam from afar', `${pillars.length} pillars, drawn ${n.draws} times`);
});
const made = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${wide}x${high}`, '-i', '-', '-q:v', '3', out], { input: px });
if (made.status !== 0) throw new Error(String(made.stderr));
