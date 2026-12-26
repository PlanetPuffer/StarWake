// The planets' life: each flown low over its herd, or its flocks, as a pilot would; a herd run to a cliff and to a lava edge; one in a real fight.
//
//   npm run film -- planet-life <out> [--stills] [--only rocky,lava] [--seed 4242]
import { f, planet, ride, sim, sw, tail, ahead, v } from '../kit.js';

const N = 160, SPEED = 95;
const mix = (a, b, t) => a + (b - a) * t;
const quiet = () => { for (const e of sim.enemies) if (e.grounded) e.stun = 400; else e.alive = false; };
const drawn = (name) => sw.gfx.scene.getObjectByName(name);
/** Where each herd's beasts are: [[{ x, y, z }, …], …]. */
function herds() {
  const group = drawn('herds');
  if (!group) return [];
  const a = group.children[0].geometry.attributes.aAt.array, { of } = group.userData, out = [];
  for (let i = 0; i < a.length / 4; i += of) if (a[i * 4 + 3] > 0) out.push(Array.from({ length: of }, (_, k) => ({ x: a[(i + k) * 4], y: a[(i + k) * 4 + 1], z: a[(i + k) * 4 + 2] })));
  return out;
}
const middle = (herd) => ({ x: herd.reduce((s, b) => s + b.x, 0) / herd.length, z: herd.reduce((s, b) => s + b.z, 0) / herd.length });
/** The top of what stands at (x, z). */
function top(x, z) {
  let y = sim.terrain.surfaceAt(x, z);
  for (const { pos, radius } of sim.obstacleGrid.query(v(x, y + 40, z), 160, [])) { const r = radius + 10, d = Math.hypot(pos.x - x, pos.z - z); if (d < r) y = Math.max(y, pos.y + Math.sqrt(r * r - d * d)); }
  return y;
}
let way;
/** A straight way through `p` along `a` for `seconds`, `p` at `share` of it and `off` to its side, `up` over all that stands under and before it. */
function line(p, a, { seconds, share = 0.5, off = 0, up = 45, speed = SPEED }) {
  const c = Math.cos(a), s = Math.sin(a), long = seconds * speed, at = (t) => { const d = (t - share) * long; return [p.x + c * d - s * off, p.z + s * d + c * off]; };
  const under = Array.from({ length: N + 1 }, (_, i) => top(...at(i / N))), step = (long / N) * 0.22, y = under.map((_, i) => Math.max(...under.slice(Math.max(0, i - 2), i + 4)) + up);
  for (let i = 1; i <= N; i++) y[i] = Math.max(y[i], y[i - 1] - step);
  for (let i = N - 1; i >= 0; i--) y[i] = Math.max(y[i], y[i + 1] - step);
  const soft = y.map((_, i) => { let sum = 0, n = 0; for (let k = -10; k <= 10; k++) { sum += y[Math.min(N, Math.max(0, i + k))]; n++; } return sum / n; });
  way = (t) => { const u = t / seconds, i = Math.min(N - 1, Math.max(0, Math.floor(u * N))), [x, z] = at(u); return v(x, mix(soft[i], soft[i + 1], Math.min(1, Math.max(0, u * N - i))), z); };
  const near = soft[Math.round(share * N)] - under[Math.round(share * N)];
  return near * 3 + soft.reduce((sum, h, i) => sum + Math.abs(h - soft[Math.max(0, i - 1)]), 0) + (Math.max(...at(0).map(Math.abs), ...at(1).map(Math.abs)) > 1900 ? 1e4 : 0);
}
/** The lowest and levelest way past `p`. */
function past(p, options) {
  let best = null;
  for (let k = 0; k < 24; k++) { const a = (k / 24) * 2 * Math.PI, cost = line(p, a, options); if (!best || cost < best.cost) best = { a, cost }; }
  line(p, best.a, options);
}
/** The herd nearest an edge `edge(x, z, y)` knows, and the way from it to there. */
function toEdge(edge) {
  let best = null;
  for (const herd of herds()) {
    const m = middle(herd), y = sim.terrain.heightAt(m.x, m.z);
    for (let k = 0; k < 24; k++) for (let d = 60; d < 200; d += 10) {
      const a = (k / 24) * 2 * Math.PI;
      if (edge(m.x + Math.cos(a) * d, m.z + Math.sin(a) * d, y)) { if (!best || d < best.d) best = { d, a, m }; break; }
    }
  }
  if (!best) throw new Error('no herd by such an edge');
  return best;
}
const settle = (seconds) => { for (let t = 0; t < seconds; t += 0.05) { quiet(); f.position.set(f.position.x, 850, f.position.z); f.velocity.set(0, 0, 0); sw.advance(0.05); } };
function over(words, biome, plan, { seconds = 5, up = 5, seed = 4242, back = 15 } = {}) {
  return {
    words, seconds, rigid: true, fov: 68,
    set() { planet(biome, { sectorSeed: seed }); f.position.set(0, 850, 0); settle(4); plan(seconds); for (let k = 0; k < 20; k++) { quiet(); ride(way, 0); sw.advance(0.05); } },
    fly(u) { quiet(); ride(way, u * seconds); },
    eye: () => tail(back, up), at: () => ahead(60),
  };
}
const herd = (o) => (seconds) => past(middle(herds()[0]), { seconds, ...o });
const flock = (o) => (seconds) => { const a = drawn('flocks').geometry.attributes.aAt.array, i = [...a.keys()].find((k) => k % 4 === 3 && a[k] > 0) - 3; past({ x: a[i], z: a[i + 2] }, { seconds, ...o }); };
/** Low behind the herd by such an edge, driving it there. */
const drive = (edge, o) => (seconds) => { const { a, m } = toEdge(edge); line(m, a, { seconds, speed: 45, share: 0.55, ...o }); };
const cliff = (x, z, y) => Math.abs(sim.terrain.heightAt(x, z) - y) > 45, lava = (x, z) => sim.terrain.heightAt(x, z) < sim.terrain.plan.liquid.level;

export const SCENES = (options) => {
  const seed = Number(options.seed ?? 4242);
  return {
    rocky: over('Rocky', 'rocky', herd({ up: 34, off: 25, share: 0.6 }), { seed }),
    cliff: over('A herd comes to a cliff', 'rocky', drive(cliff, { up: 42 }), { seed, seconds: 6, up: 8 }),
    lava: over('A herd comes to the lava', 'lava', drive(lava, { up: 42 }), { seed, seconds: 6, up: 8 }),
    ice: over('Ice', 'ice', herd({ up: 36, off: 30, share: 0.6 }), { seed }),
    desert: over('Desert', 'desert', herd({ up: 34, off: 30, share: 0.6 }), { seed }),
    alien: over('Alien', 'alien', herd({ up: 40, off: 70, share: 0.75 }), { seed }),
    ocean: over('Ocean', 'ocean', flock({ up: 30, share: 0.7 }), { seed }),
    city: over('City', 'city', flock({ up: 60, share: 0.7 }), { seed }),
  };
};
