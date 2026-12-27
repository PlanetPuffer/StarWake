// The gas giant: down on its sea of cloud, between its floating works, low over the billows at boost, into the cloud and out
// again, and the storms far off.
//
//   npm run film -- gas-giant <out> [--stills] [--only works,dip] [--seed 7]
import { planWorks } from '../../../src/gen/gasworks.js';
import { ahead, f, gasGiant, ride, sim, sw, tail, v } from '../kit.js';

const SEED = 7;
/** A smooth way through `pts` ([x, over the cloud's level, z]) in `seconds`, evenly from one to the next. */
const through = (pts, seconds) => (t) => {
  const u = Math.min(1.2, Math.max(-0.2, t / seconds)) * (pts.length - 1), i = Math.min(pts.length - 2, Math.max(0, Math.floor(u))), k = u - i;
  const at = (n) => (n < 0 ? pts[0].map((c, q) => 2 * c - pts[1][q]) : n >= pts.length ? pts.at(-1).map((c, q) => 2 * c - pts.at(-2)[q]) : pts[n]), [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
  return v(...[0, 1, 2].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * k + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * k * k + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * k * k * k)));
};
const scene = (words, seconds, points, { back = 17, up = 5, fov = 70, wait = 0, before = null } = {}) => {
  let way;
  return {
    words, seconds, rigid: true, fov, hud: false,
    set() {
      gasGiant({ sectorSeed: SEED });
      sim.enemies.length = 0; // the place alone: no guns, no fliers, no bolt
      sim.objective = null;
      sim.hazards.bolt.timer = Infinity;
      way = through(points(planWorks(sim.seed)), seconds);
      for (let t = 0; t < wait; t += 0.05) { ride(way, 0); sw.advance(0.05); }
      before?.(() => { ride(way, 0); sw.advance(1 / 30); });
      for (let k = 0; k < 30; k++) { ride(way, (k - 30) / 30); sw.advance(1 / 30); }
    },
    fly(u) { ride(way, u * seconds); },
    eye: () => tail(back, up), at: () => ahead(70),
  };
};
/** On the way from works `a` to `b`: `t` of it, `off` to the right of it and `y` high. */
const between = (a, b, t, off, y) => { const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz); return [a.x + dx * t - (dz / l) * off, y, a.z + dz * t + (dx / l) * off]; };
/** `far` along from works `a` in the plane. */
const from = (a, x, y, z) => [a.x + x, y, a.z + z];
/** The way to the sun over the level, `k` times. */
const sunward = (k) => { const { sunAzimuth: a } = sim.terrain.plan; return [Math.sin(a) * k, Math.cos(a) * k]; };

export const SCENES = {
  down: scene('The gas giant', 8, ([a]) => { const [x, z] = sunward(1); return [[a.x - x * 1050 + z * 260, 430, a.z - z * 1050 - x * 260], [a.x - x * 800 + z * 200, 360, a.z - z * 800 - x * 200], [a.x - x * 500 + z * 150, 270, a.z - z * 500 - x * 150], [a.x - x * 200 + z * 120, 215, a.z - z * 200 - x * 120]]; }),
  works: scene('Between the works', 11, ([a, b, c]) => [between(a, b, -0.45, 190, 240), between(a, b, 0, 180, 220), between(a, b, 0.5, 60, 200), between(a, b, 1, -200, 215), between(b, c, 0.5, -170, 180), between(b, c, 1, -165, 200)]),
  boost: scene('Low over the billows, at boost', 7, ([a, , , d]) => { const at = (t, y) => between(d, a, t, 210, y); return [at(-0.35, 95), at(-0.05, 62), at(0.25, 74), at(0.55, 58), at(0.85, 80), at(1.15, 105)]; }, { fov: 84, back: 15 }),
  dip: scene('Into the cloud, and out', 11, ([a, b]) => { const at = (t, off, y) => between(b, a, t, off, y); return [at(-0.5, 300, 170), at(-0.25, 290, 90), at(0, 290, 5), at(0.25, 270, -70), at(0.5, 250, -75), at(0.75, 220, -10), at(1.0, 190, 90), at(1.25, 170, 190)]; }),
  storms: scene('Storms far off, inside it', 9, ([, , c, d]) => [between(c, d, -0.25, -230, 250), between(c, d, 0.1, -240, 235), between(c, d, 0.45, -260, 225), between(c, d, 0.8, -280, 230)], {
    before: (on) => { // begun as one goes off, well before you
      let sea; sw.gfx.scene.traverse((o) => { if (o.name === 'sea of cloud') sea = o; });
      const seen = (b) => { const d = v(b.x, 0, b.z).sub(f.position).setY(0), l = d.length(); return b.w > 1 && l < 2300 && d.normalize().dot(ahead(1).sub(f.position)) > 0.86; };
      for (let k = 0; k < 2400 && !sea.userData.bolts.some(seen); k++) on();
    },
  }),
};
