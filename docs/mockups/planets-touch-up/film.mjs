// The two grounds of the round flown out of the clouds, low over the ground and up to a target, the same way every time:
//   npm run film -- docs/mockups/planets-touch-up/film.mjs <out> --html <build> --words Today      (then the other build, "Touched up")
import { seedFor } from '../../../src/gen/scene.js';
import { ahead, planet, ride, sim, sw, tail, v } from '../../../scripts/film/kit.js';

const SPEED = 140, SECONDS = 8.6, LONG = SPEED * SECONDS, N = 240, ease = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
let way = null;
/** A way in on the site nearest the middle over the lowest ground, ending `off` to its side: from the clouds down to `low` over the ground. */
function plan(low, off) {
  const t = sim.terrain, sites = sim.sites.map((s) => s.targets).filter((s) => s.length).map((s) => v(s.reduce((n, p) => n + p.x, 0) / s.length, 0, s.reduce((n, p) => n + p.z, 0) / s.length));
  const c = sites.sort((a, b) => a.length() - b.length())[0], rocks = (x, z) => { let y = t.surfaceAt(x, z); for (const o of sim.obstacles ?? []) { const r = (o.radius ?? 0) + 8, d = Math.hypot(o.position.x - x, o.position.z - z); if (d < r) y = Math.max(y, o.position.y + Math.sqrt(r * r - d * d)); } return y; };
  /** How much high ground stands close beside the way, once it is low. */
  const walls = (at) => { let n = 0; for (let i = N * 0.4; i < N; i += 4) { const [x, z] = at(i / N), [p, q] = at(i / N + 0.01), l = Math.hypot(p - x, q - z); for (const k of [-110, -70, 70, 110]) if (t.heightAt(x - ((q - z) / l) * k, z + ((p - x) / l) * k) > t.heightAt(x, z) + 60) n++; } return n; };
  let best = null;
  for (let k = 0; k < 24; k++) for (const bend of [-0.5, 0, 0.5]) {
    const a = (k / 24) * 2 * Math.PI, at = (s) => { const back = (1 - s) * LONG + 40, q = a + bend * Math.sin(s * Math.PI) * 0.5; return [c.x + Math.sin(q) * back + Math.cos(a) * off, c.z + Math.cos(q) * back - Math.sin(a) * off]; };
    const ground = Array.from({ length: N + 1 }, (_, i) => rocks(...at(i / N)));
    const cost = ground.reduce((sum, y, i) => sum + (i > N * 0.35 ? Math.abs(y - ground[Math.max(0, i - 8)]) * 3 + y - t.mean : 0), 0) + - walls(at) * 9 + (Math.max(...at(0).map(Math.abs)) > 1950 ? 1e6 : 0);
    if (!best || cost < best.cost) best = { cost, at, ground };
  }
  const top = best.ground.map((_, i) => Math.max(...best.ground.slice(Math.max(0, i - 7), i + 12)));
  const y = top.map((_, i) => { let s = 0, n = 0; for (let k = -9; k <= 9; k++) { const q = top[Math.min(N, Math.max(0, i + k))]; s += q; n++; } return Math.max(s / n, best.ground[i] + 6) + low + 330 * (1 - ease(0, 0.42, i / N)) ** 1.3 + 34 * ease(0.72, 1, i / N); });
  way = (time) => { const s = Math.min(1, Math.max(0, time / SECONDS)) * N, i = Math.min(N - 1, Math.floor(s)), [x, z] = best.at(time / SECONDS); return v(x, y[i] + (y[i + 1] - y[i]) * (s - i), z); };
}
/** Nothing in the air and no gun firing: the ground is what is looked at. */
const quiet = () => { for (const e of sim.enemies) if (e.grounded) e.stun = 400; else e.alive = false; };
const flight = (words, biome, low, off, seed) => ({
  words, seconds: SECONDS, rigid: true, fov: 68,
  set: () => { planet(biome, { sectorSeed: seed }); quiet(); plan(low, off); ride(way, 0); sw.advance(1 / 60); for (let k = 0; k < 30; k++) { ride(way, 0); sw.advance(1 / 60); } },
  fly: (u) => { quiet(); ride(way, u * SECONDS); },
  eye: () => tail(15, 5), at: () => ahead(60),
});
export const SCENES = ({ words = 'Today' }) => ({ rocky: flight(`Rocky: ${words.toLowerCase()}`, 'rocky', 17, 70, 4242), desert: flight(`Desert: ${words.toLowerCase()}`, 'desert', 15, 60, seedFor('belt', 4242)) });
