// Rough costs of the choices, and how much of each lies past today's hit spheres: node docs/mockups/still-creatures/costs.mjs
import { bones, cage, clutch, lungs, windpipe, womb } from './broods.js';
import { fists, jaws } from './mimics.js';
import { blisters, burr, gall, seed, tusk, watcher } from './nests.js';
import { hooded, maw, sting } from './spitters.js';
const at = (x, y, z, r) => [x, y, z, r], spread = (a, b, n) => Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1));
const lean = (h) => 1.5 * (h / 40) ** 2, wide = (h) => 4 - 0.07 * h; // (gen/sites.js spireSpheres)
const spire = [...spread(2, 38.5, 17).map((h) => at(lean(h) + 0.12, h, 0, wide(h) * 0.86 + 0.4)), at(-4.2, 1.2, 0.4, 2), ...spread(0.5, 30, 9).slice(1).map((h) => at(lean(h) - wide(h) * 0.9 - 0.39, h, 0, wide(h) * 0.55 - 0.1)), ...[0, 1, 2, 3, 4].map((i) => { const a = ((i + 0.5) / 5) * Math.PI * 2; return at(Math.sin(a) * 3.66, 1.2, -Math.cos(a) * 3.66, 1.5); }), ...[6, 15, 24].flatMap((h) => [1, -1].map((side) => at(lean(h) + 0.3, h, side * wide(h) * 0.92, 1.55)))];
const HIT = { spitter: [at(0, 2.4, 0, 7.75)], sac: [at(0, 2.1, 0, 14)], broad: [at(0, 4.5, 0, 15)], tall: [at(0, 5, 0, 15)], pod: [at(0.25, 3.3, 0, 4), at(0, 5.5, 0, 1.75)], spire, mimic: [at(0, 0, 0, 8)], spore: [at(0, 0, 0, 1)] };
for (const [name, make, hit, state] of [['spitter B', hooded, 'spitter'], ['spitter A', maw, 'spitter'], ['spitter C', sting, 'spitter'], ['sac A', womb, 'sac'], ['sac B', clutch, 'sac'], ['hive B broad', lungs, 'broad'], ['hive B tall', windpipe, 'tall'], ['hive A broad', bones, 'broad'], ['hive A tall', cage, 'tall'], ['pod A', gall, 'pod'], ['pod B', blisters, 'pod'], ['spire A', tusk, 'spire'], ['spire B', watcher, 'spire'], ['mimic A', jaws, 'mimic'], ['mimic B', fists, 'mimic'], ['spore A', burr, 'spore'], ['spore B', seed, 'spore']]) for (const s of [{}, { open: 1, charge: 1 }]) {
  const from = performance.now(), made = [make(s)].flat(), took = performance.now() - from;
  let triangles = 0, worst = 0;
  for (const m of made) {
    m.updateMatrixWorld(true);
    m.traverse((o) => { if (!o.isMesh) return; triangles += o.userData.triangles; const p = o.geometry.attributes.position, v = o.position.clone(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); if (v.y < 0 && !['mimic', 'spore'].includes(hit)) continue; worst = Math.max(worst, Math.min(...HIT[hit].map(([x, y, z, r]) => Math.hypot(v.x - x, v.y - y, v.z - z) - r))); } });
  }
  console.log(`${name.padEnd(13)}${s.open ? 'acting' : 'rest  '} ${String(triangles).padStart(6)} triangles, ${worst.toFixed(1).padStart(5)} past its hit shape, made in ${took.toFixed(0)} ms`);
}
