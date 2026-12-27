// The shadows on the four wild planets light enough to show them, each flown low where most of them lie across the way, the same way every time, and the great walkers:
//   npm run film -- docs/mockups/planets-touch-up/shadows.mjs <out> [--html <build> --words Before]   (another build, to set beside it)
import { ahead, f, planet, ride, sim, sw, tail, v, walker } from '../../../scripts/film/kit.js';

const SPEED = 120, SECONDS = 8, STANDS = 6.5, LONG = SPEED * SECONDS, N = 200, CELL = 20, SIDE = 200, HALF = (CELL * SIDE) / 2;
let way = null;
/** What stands over every place, and whether it lies in a shadow, on a grid of the whole sector. */
function shades() {
  const t = sim.terrain, { sunElevation: e, sunAzimuth: a } = t.plan, high = new Float32Array(SIDE * SIDE), dark = new Uint8Array(SIDE * SIDE), at = (i) => (i + 0.5) * CELL - HALF;
  for (let j = 0; j < SIDE; j++) for (let i = 0; i < SIDE; i++) high[j * SIDE + i] = t.surfaceAt(at(i), at(j));
  const land = high.slice();
  for (const { pos: [x, y, z], radius: r } of sim.props.flatMap((p) => p.spheres)) for (let j = Math.max(0, Math.floor((z - r + HALF) / CELL)); j <= Math.min(SIDE - 1, (z + r + HALF) / CELL); j++) for (let i = Math.max(0, Math.floor((x - r + HALF) / CELL)); i <= Math.min(SIDE - 1, (x + r + HALF) / CELL); i++) {
    const d = Math.hypot(at(i) - x, at(j) - z);
    if (d < r) high[j * SIDE + i] = Math.max(high[j * SIDE + i], y + Math.sqrt(r * r - d * d));
  }
  for (let j = 0; j < SIDE; j++) for (let i = 0; i < SIDE; i++) for (let s = 1.5; s < 25; s++) {
    const p = Math.round(i + Math.sin(a) * s), q = Math.round(j + Math.cos(a) * s);
    if (p < 0 || q < 0 || p >= SIDE || q >= SIDE) break;
    if (high[q * SIDE + p] - s * CELL * Math.tan(e) > land[j * SIDE + i] + 4) { dark[j * SIDE + i] = high[j * SIDE + i] > land[j * SIDE + i] + 2 ? 0 : 1; break; }
  }
  const cell = (x, z) => Math.min(SIDE - 1, Math.max(0, Math.floor((z + HALF) / CELL))) * SIDE + Math.min(SIDE - 1, Math.max(0, Math.floor((x + HALF) / CELL)));
  return { high: (x, z) => high[cell(x, z)], dark: (x, z) => dark[cell(x, z)] };
}
/** A straight way `low` over the ground with the sun behind one shoulder and shadows lying before it. */
function plan(low) {
  const t = sim.terrain, a = t.plan.sunAzimuth, { high, dark } = shades();
  let best = null;
  for (let k = 0; k < 900; k++) for (const turn of [140, -140, 125, -125]) {
    const b = a + (turn * Math.PI) / 180, dx = Math.sin(b), dz = Math.cos(b), x = ((k % 30) / 29 - 0.5) * 2900, z = (Math.floor(k / 30) / 29 - 0.5) * 2900, x1 = x + dx * (LONG + 200), z1 = z + dz * (LONG + 200);
    if (Math.max(Math.abs(x1), Math.abs(z1)) > 1900) continue;
    let shade = 0, rough = 0, last = high(x, z), sea = 0;
    for (let s = 0; s <= LONG + 200; s += CELL) {
      const px = x + dx * s, pz = z + dz * s, y = Math.max(high(px, pz), high(px + dz * 12, pz - dx * 12), high(px - dz * 12, pz + dx * 12));
      rough += Math.max(0, Math.abs(y - last) - 5); last = y;
      if (t.liquidAt(px, pz)) sea++;
      for (const o of [-140, -100, -60, -30, 0, 30, 60, 100, 140]) shade += dark(px + dz * o, pz - dx * o) * (Math.abs(o) < 70 ? 2 : 1);
    }
    const score = Math.min(shade, 220) - rough * 0.9 - sea * 2;
    if (!best || score > best.score) best = { score, x, z, dx, dz };
  }
  const { x, z, dx, dz } = best, ground = Array.from({ length: N + 1 }, (_, i) => { const s = (i / N) * LONG; return high(x + dx * s, z + dz * s); });
  const top = ground.map((_, i) => Math.max(...ground.slice(Math.max(0, i - 6), i + 11)));
  const y = top.map((_, i) => { let s = 0; for (let k = -8; k <= 8; k++) s += top[Math.min(N, Math.max(0, i + k))]; return Math.max(s / 17, ground[i] + 8) + low; });
  way = (time) => { const s = Math.min(1, Math.max(0, time / SECONDS)) * N, i = Math.min(N - 1, Math.floor(s)); return v(x + dx * (s / N) * LONG, y[i] + (y[i + 1] - y[i]) * (s - i), z + dz * (s / N) * LONG); };
}
const quiet = () => { for (const e of sim.enemies) if (e.grounded) e.stun = 400; else if (!e.mount && e !== sim.walker?.core) e.alive = false; };
const settle = (t) => { ride(way, t); sw.advance(1 / 60); for (let k = 0; k < 40; k++) { ride(way, t); sw.advance(1 / 60); } };
const flight = (words, biome, low, seed) => ({
  words, seconds: SECONDS, rigid: true, fov: 68,
  set: () => { planet(biome, { sectorSeed: seed }); quiet(); plan(low); settle(0); },
  fly: (u) => { quiet(); ride(way, u * SECONDS); },
  eye: () => tail(16, 7), at: () => ahead(45).add(v(0, -6, 0)),
});
/** The great walker `id` on its way, seen `far` off and `up`, the eye going round it. */
const stands = (id, words, far, up) => ({
  words, seconds: STANDS, rigid: true, fov: 60,
  set: () => { walker('desert', { id }); sw.advance(1 / 60); },
  fly: () => { const p = sim.walker.gait.pos, a = sim.terrain.plan.sunAzimuth + 2; f.position.set(p[0] + Math.sin(a) * 700, sim.terrain.surfaceAt(p[0], p[2]) + 330, p[2] + Math.cos(a) * 700); f.velocity.set(0, 0, 0); },
  eye: (u) => { const p = sim.walker.gait.pos, a = sim.terrain.plan.sunAzimuth + 1.9 + u * 0.7; return v(p[0] + Math.sin(a) * far, p[1] + up, p[2] + Math.cos(a) * far); },
  at: () => { const p = sim.walker.gait.pos; return v(p[0], p[1] - 30, p[2]); },
});
const GROUNDS = { desert: [18, 10], rocky: [20, 8], ice: [18, 1], ocean: [20, 8] };
export const SCENES = ({ words = '' }) => ({
  ...Object.fromEntries(Object.entries(GROUNDS).map(([biome, [low, seed]]) => [biome, flight(`${biome[0].toUpperCase()}${biome.slice(1)}${words && `: ${words.toLowerCase()}`}`, biome, low, seed)])),
  siege: stands('siege', `A siege gun${words && `: ${words.toLowerCase()}`}`, 250, 70),
  keep: stands('keep', `The Keep${words && `: ${words.toLowerCase()}`}`, 330, 90),
});
