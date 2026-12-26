// The seven planets alive, each flown as a pilot would: 60 to 150 up, 110 to 140 a second.
//   npm run film -- docs/mockups/planets-life/film.mjs <out> [--stills] [--only rocky,ocean]
import { seedFor } from '../../../src/gen/scene.js';
import { ahead, nose, planet, ride, sim, sw, tail, v } from '../../../scripts/film/kit.js';

const quiet = () => { for (const e of sim.enemies) if (e.grounded) e.stun = 400; else e.alive = false; };
export const life = () => sw.gfx.scene.children.find((c) => c.userData.life).userData.life;
const N = 200, mix = (a, b, t) => a + (b - a) * t;
let way = null;
/** Through `points` ([x, z, height over the ground]) at one speed, the height smoothed over what stands under and before it. */
function flown(points, seconds) {
  const curve = (s) => { const f = Math.min(0.9999, Math.max(0, s)) * (points.length - 1), i = Math.floor(f), t = f - i, p = (k) => points[Math.min(points.length - 1, Math.max(0, k))]; return [0, 1, 2].map((k) => { const [a, b, c, d] = [p(i - 1)[k], p(i)[k], p(i + 1)[k], p(i + 2)[k]]; return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3); }); };
  const fine = Array.from({ length: 801 }, (_, i) => curve(i / 800)), gone = [0]; for (let i = 1; i < fine.length; i++) gone.push(gone[i - 1] + Math.hypot(fine[i][0] - fine[i - 1][0], fine[i][1] - fine[i - 1][1]));
  const at = Array.from({ length: N + 1 }, (_, i) => { const d = (i / N) * gone[800]; let k = 1; while (k < 800 && gone[k] < d) k++; return fine[k]; }), t = sim.terrain;
  const ground = at.map(([x, z]) => t.surfaceAt(x, z)), top = ground.map((_, i) => Math.max(...ground.slice(Math.max(0, i - 5), i + 9)));
  const y = top.map((_, i) => { let s = 0, n = 0; for (let k = -12; k <= 12; k++) { s += top[Math.min(N, Math.max(0, i + k))]; n++; } return Math.max(s / n, ground[i] + 3) + at[i][2]; });
  way = (time) => { const s = Math.min(0.9999, Math.max(0, time / seconds)) * N, i = Math.floor(s), f = s - i; return v(mix(at[i][0], at[i + 1][0], f), mix(y[i], y[i + 1], f), mix(at[i][1], at[i + 1][1], f)); };
  way.rough = top.reduce((n, q, i) => n + Math.abs(q - top[Math.max(0, i - 1)]), 0) + Math.max(...ground) - Math.min(...ground);
}
/** The levelest straight way of `long` that has `p` at `share` of it, `off` to its side: its points at `ups` over the ground, bent by `bend`. */
function by(p, { long = 850, share = 0.55, off = 0, ups = [150, 90, 60, 80], bend = 0, worth = () => 0, seconds = 7.5 }) {
  let best = null;
  for (let k = 0; k < 36; k++) {
    const a = (k / 36) * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), points = ups.map((up, i) => { const d = (i / (ups.length - 1) - share) * long, o = off + bend * Math.sin((i / (ups.length - 1)) * Math.PI); return [p.x + c * d - s * o, p.z + s * d + c * o, up]; });
    if (points.some(([x, z]) => Math.max(Math.abs(x), Math.abs(z)) > 1900)) continue;
    flown(points, seconds); const cost = way.rough - worth({ x: c, z: s }, points);
    if (!best || cost < best.cost) best = { cost, points };
  }
  flown(best.points, seconds);
}
const flight = (words, biome, plan, { seconds = 7.5, seed = seedFor('belt', 4242), settle = 9, up = 5 } = {}) => ({
  words, seconds, rigid: true, fov: 68,
  set: () => {
    planet(biome, { sectorSeed: seed }); quiet(); plan(seconds);
    ride(way, 0); for (let k = 0; k < settle * 10; k++) { ride(way, 0); sim.player.flight.velocity.multiplyScalar(0.01); sw.advance(0.1); quiet(); }
  },
  fly: (u) => { quiet(); ride(way, u * seconds); },
  eye: () => tail(15, up), at: () => ahead(60),
});
const nearest = (list) => list.filter(Boolean).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0];
const herd = (o) => () => by(nearest(life().herds.held.held), o);
export const SCENES = {
  rocky: flight('Rocky', 'rocky', herd({ ups: [140, 90, 42, 60], share: 0.6, off: 20 })),
  ocean: flight('Ocean', 'ocean', () => by(nearest(life().folk.places) ?? { x: 0, z: 0 }, { ups: [130, 80, 40, 14], share: 0.35, off: 70, long: 950 })),
  desert: flight('Desert', 'desert', herd({ ups: [150, 110, 70, 90], share: 0.6, off: 120 })),
  ice: flight('Ice', 'ice', herd({ ups: [140, 90, 60, 80], share: 0.6, off: 120 })),
  lava: flight('Lava', 'lava', herd({ ups: [140, 100, 70, 90], share: 0.6, off: 30 })),
  alien: flight('Alien', 'alien', herd({ ups: [150, 90, 60, 80], share: 0.65, off: 130 })),
  city: flight('City', 'city', () => by({ x: 0, z: 0 }, { ups: [190, 170, 160, 180], share: 0.6 })),
};
