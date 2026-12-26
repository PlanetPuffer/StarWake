// The base's land in numbers: node docs/mockups/home-look/land-check.mjs. How far the wall runs, how deep the level ground
// lies past it on each side, how steep it is, and how the marked spots stand to the wall and the landing grounds.
import { build } from 'esbuild';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const { outputFiles: [{ text }] } = await build({ stdin: { contents: "export * from './places.js'; export { smooth } from '../../../src/gen/terrain.js';", resolveDir: here }, bundle: true, format: 'esm', write: false, platform: 'node', logLevel: 'error' });
const { DEG, FILL, LANDINGS, LOTS, SECTIONS, SPOTS, STRIP, WALL, brink, topAt, wallAt } = await import(`data:text/javascript;base64,${Buffer.from(text).toString('base64')}`);
const steep = (x, z) => Math.atan(Math.hypot(topAt(x + 1, z, 9) - topAt(x - 1, z, 9), topAt(x, z + 1, 9) - topAt(x, z - 1, 9)) / 2) / DEG, span = (l) => `${Math.min(...l).toFixed(0)} to ${Math.max(...l).toFixed(0)}`;
/** How far (x, z) is outside the wall's line. */
const past = (x, z) => Math.min(...WALL.map(([ax, az], i) => { const [bx, bz] = WALL[(i + 1) % WALL.length], ex = bx - ax, ez = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez))); return Math.hypot(x - ax - t * ex, z - az - t * ez); }));
const round = Array.from({ length: 360 }, (_, d) => d);
console.log(`wall ${span(round.map((d) => wallAt(d * DEG)))} out; sections ${SECTIONS.map(({ sides }) => sides.reduce((n, i) => n + Math.hypot(WALL[(i + 1) % 12][0] - WALL[i][0], WALL[(i + 1) % 12][1] - WALL[i][1]), 0).toFixed(0)).join(' ')} long`);
for (const [i, [x, z, r]] of LANDINGS.entries()) {
  const mid = Math.atan2(z, x) / DEG, arc = round.filter((d) => Math.abs(((d - mid + 540) % 360) - 180) < 22), depth = arc.map((d) => { const a = d * DEG; const k = brink(a) - 4; return past(Math.cos(a) * k, Math.sin(a) * k); });
  let worst = 0; for (const d of arc) for (let k = wallAt(d * DEG) + 14; k < brink(d * DEG) - 4; k += 4) worst = Math.max(worst, steep(Math.cos(d * DEG) * k, Math.sin(d * DEG) * k));
  console.log(`${['east', 'north', 'west'][i]}: middle ${past(x, z).toFixed(0)} past the wall, ${r} across the half, brink ${span(arc.map((d) => brink(d * DEG)))} out, level ${span(depth)} deep, ${worst.toFixed(0)} degrees at most; its edge ${(brink(Math.atan2(z, x)) - Math.hypot(x, z) - r).toFixed(0)} from the brink`);
}
let edge = 0; while (Math.hypot(edge, STRIP.z) < brink(Math.atan2(STRIP.z, edge))) edge++;
console.log(`strip ${2 * STRIP.half} wide, ${edge + STRIP.past - STRIP.from} long, ${STRIP.past} of it past the brink at x ${edge}; brink on its side ${span(round.filter((d) => d > 40 && d < 120).map((d) => brink(d * DEG)))}`);
for (const [zone, list] of Object.entries({ ...SPOTS, lots: LOTS, fill: FILL })) console.log(zone, list.map(([x, z]) => `${x.toFixed(0)},${z.toFixed(0)}: ${past(x, z).toFixed(0)} from the wall, ${Math.min(...LANDINGS.map(([p, q, r]) => Math.hypot(x - p, z - q) - r)).toFixed(0)} from a landing, ${Math.min(...[...LOTS, ...FILL, ...Object.values(SPOTS).flat()].filter(([p, q]) => p !== x || q !== z).map(([p, q]) => Math.hypot(x - p, z - q))).toFixed(0)} from the next`).join('\n  '));
