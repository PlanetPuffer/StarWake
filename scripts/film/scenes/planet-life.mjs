// The planets' life: each flown low over its herd, or its flocks, as a pilot would; a herd run to a cliff and to a lava edge; one in a real fight.
//
//   npm run film -- planet-life <out> [--stills] [--only rocky,lava] [--seed 4242]
import { engage, f, planet, ride, sim, sw, tail, tough, ahead, v } from '../kit.js';

const N = 160, SPEED = 95;
const mix = (a, b, t) => a + (b - a) * t;
/** Whoever flies held far off (killed, the next would come, and where a foe flies there are no birds), the guns still. */
export const quiet = () => { for (const e of sim.enemies) { e.stun = 400; if (!e.grounded) { e.flight.position.set(9000, 3000, 9000); e.flight.velocity.set(0, 0, 0); } } };
export const drawn = (name) => sw.gfx.scene.getObjectByName(name);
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
export function top(x, z) {
  let y = sim.terrain.surfaceAt(x, z);
  for (const { pos, radius } of sim.obstacleGrid.query(v(x, y + 40, z), 160, [])) { const r = radius + 10, d = Math.hypot(pos.x - x, pos.z - z); if (d < r) y = Math.max(y, pos.y + Math.sqrt(r * r - d * d)); }
  return y;
}
let way;
/** Where the way last laid is at `t` seconds. */
export const wayAt = (t) => way(t);
/** A straight way through `p` along `a` for `seconds`, `p` at `share` of it and `off` to its side, `up` over all that stands under and before it. */
export function line(p, a, { seconds, share = 0.5, off = 0, up = 45, speed = SPEED }) {
  const c = Math.cos(a), s = Math.sin(a), long = seconds * speed, at = (t) => { const d = (t - share) * long; return [p.x + c * d - s * off, p.z + s * d + c * off]; };
  const under = Array.from({ length: N + 1 }, (_, i) => top(...at(i / N))), step = (long / N) * 0.22, y = under.map((_, i) => Math.max(...under.slice(Math.max(0, i - 2), i + 4)) + up);
  for (let i = 1; i <= N; i++) y[i] = Math.max(y[i], y[i - 1] - step);
  for (let i = N - 1; i >= 0; i--) y[i] = Math.max(y[i], y[i + 1] - step);
  const soft = y.map((_, i) => { let sum = 0, n = 0; for (let k = -10; k <= 10; k++) { sum += y[Math.min(N, Math.max(0, i + k))]; n++; } return sum / n; });
  way = (t) => { const u = t / seconds, i = Math.min(N - 1, Math.max(0, Math.floor(u * N))), [x, z] = at(u); return v(x, mix(soft[i], soft[i + 1], Math.min(1, Math.max(0, u * N - i))), z); };
  const near = soft[Math.round(share * N)] - under[Math.round(share * N)];
  const climb = Math.max(...soft) - soft[Math.round(share * N)];
  return near * 3 + climb * 4 + soft.reduce((sum, h, i) => sum + Math.abs(h - soft[Math.max(0, i - 1)]), 0) + (Math.max(...at(0).map(Math.abs), ...at(1).map(Math.abs)) > 1900 ? 1e4 : 0);
}
/** The lowest and levelest way past `p`. */
export function past(p, options) {
  let best = null;
  for (let k = 0; k < 24; k++) { const a = (k / 24) * 2 * Math.PI, cost = line(p, a, options); if (!best || cost < best.cost) best = { a, cost }; }
  line(p, best.a, options);
}
/** The herd nearest an edge `edge(x, z, y)` knows, and the way from it to there. */
const toEdge = (edge) => {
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
};
const settle = (seconds) => { for (let t = 0; t < seconds; t += 0.05) { quiet(); f.position.set(f.position.x, 850, f.position.z); f.velocity.set(0, 0, 0); sw.advance(0.05); } };
export const over = (words, biome, plan, { seconds = 5, up = 5, seed = 4242, back = 15, settled = 4 } = {}) => {
  return {
    words, seconds, rigid: true, fov: 68,
    set() {
      for (let k = 0; ; k++) { // the first planet from `seed` on that has what is asked for
        planet(biome, { sectorSeed: seed + k });
        f.position.set(0, 850, 0);
        settle(settled);
        try { plan(seconds); break; } catch (e) { if (k > 20) throw e; }
      }
      for (let k = 0; k < 20; k++) { quiet(); ride(way, 0); sw.advance(0.05); }
    },
    fly(u) { quiet(); ride(way, u * seconds); },
    eye: () => tail(back, up), at: () => ahead(60),
  };
};
const herd = (o) => (seconds) => past(middle(herds()[0]), { seconds, ...o });
/** Level with the lowest flock, and through it. */
const flock = (o) => (seconds) => {
  const a = drawn('flocks').geometry.attributes.aAt.array, n = a.length / 12, all = [0, 1, 2].filter((i) => a[i * n * 4 + 3] > 0).map((i) => { const m = [0, 0, 0]; for (let k = 0; k < n; k++) for (let c = 0; c < 3; c++) m[c] += a[(i * n + k) * 4 + c] / n; return { x: m[0], y: m[1], z: m[2] }; }).map((m) => ({ ...m, over: m.y - top(m.x, m.z) }));
  const m = all.sort((p, q) => p.over - q.over)[0];
  past(m, { seconds, up: Math.max(14, m.over - 9), ...o });
};
/** The planet's own fight, over a herd, or what stands at `by()`: your ship by itself at whoever is nearest, from the pilot's seat. */
export function battle(words, biome, { seconds = 9, seed, n = 9, by = () => middle(herds()[0]), wait = 4 }) {
  let foe = null, m;
  const off = (e) => e.flight.position.distanceTo(f.position), nearest = () => sim.enemies.filter((e) => e.alive && !e.grounded && Math.hypot(e.flight.position.x - m.x, e.flight.position.z - m.z) < 600).sort((p, q) => off(p) - off(q))[0];
  return {
    words, seconds, seat: true,
    set() {
      for (let k = 0; ; k++) { // the first planet from `seed` on that has it
        planet(biome, { sectorSeed: seed + k, n });
        f.position.set(0, 850, 0);
        for (let t = 0; t < wait; t += 0.05) { f.position.set(0, 850, 0); f.velocity.set(0, 0, 0); sw.advance(0.05); }
        try { m = by(); break; } catch (e) { if (k > 20) throw e; }
      }
      const foes = sim.enemies.filter((e) => e.alive && !e.grounded).slice(0, 5); // (the fight comes to the herd)
      line(m, 0.6, { seconds: 4, up: 42, share: 0.8, speed: 80 });
      foes.forEach((e, k) => { tough(e, 3); e.flight.position.copy(way(3.2)).add(v(45 * (k - 2), 6 * (k % 3) - 22, 30 * (k % 2))); });
      ride(way, 0);
      foe = null;
      sw.advance(1 / 60);
    },
    fly() { if (!foe?.alive) foe = nearest(); if (foe) engage(foe); f.position.y = Math.max(f.position.y, top(f.position.x, f.position.z) + 18); },
  };
}
/** The herd nearest such an edge run to it by your ship coming up behind it, seen from beside its way. */
function driven(words, biome, edge, { seconds = 6, seed }) {
  let from, which, to;
  const now = () => { const m = middle(herds()[which]); return v(m.x, sim.terrain.heightAt(m.x, m.z) + 3, m.z); };
  const scene = over(words, biome, () => {
    const { a, m } = toEdge(edge), all = herds().map((h) => { const c = middle(h); return Math.hypot(c.x - m.x, c.z - m.z); });
    which = all.indexOf(Math.min(...all));
    line(m, a, { seconds, speed: 62, share: 0.55, up: 34, off: 22 });
    const c = Math.cos(a - 0.5), s = Math.sin(a - 0.5), x = m.x - c * 58, z = m.z - s * 58;
    from = v(x, Math.max(top(x, z) + 16, sim.terrain.heightAt(m.x, m.z) + 44), z);
    to = null;
  }, { seconds, seed });
  return { ...scene, eye: () => from.clone().add(v(0, 0, 0)), at: () => { const n = now(); to = to ? to.lerp(n, 0.06) : n; return to.clone(); } };
}
const hole = (x, z, y) => sim.terrain.heightAt(x, z) < y - 25, cliff = (x, z, y) => sim.terrain.heightAt(x, z) < y - 28, lava = (x, z) => sim.terrain.heightAt(x, z) < sim.terrain.plan.liquid.level;

export const SCENES = (options) => {
  const seed = Number(options.seed ?? 4242);
  return {
    rocky: over('Rocky', 'rocky', herd({ up: 34, off: 25, share: 0.6 }), { seed }),
    cliff: driven('A herd comes to a cliff', 'rocky', cliff, { seed }),
    lava: driven('A herd comes to the lava', 'lava', lava, { seed }),
    holes: driven('A line comes to a hole', 'ice', hole, { seed }),
    ice: over('Ice', 'ice', herd({ up: 36, off: 30, share: 0.6 }), { seed }),
    desert: over('Desert', 'desert', herd({ up: 34, off: 30, share: 0.6 }), { seed }),
    alien: over('Alien', 'alien', herd({ up: 40, off: 70, share: 0.75 }), { seed }),
    ocean: over('Ocean', 'ocean', flock({ share: 0.7 }), { seed, settled: 14, seconds: 4 }),
    city: over('City', 'city', flock({ share: 0.7 }), { seed, settled: 14, seconds: 4 }),
    fight: battle('', 'rocky', { seed }),
    dunes: battle('', 'desert', { seed }),
  };
};
