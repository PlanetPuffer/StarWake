// Rough costs of the choices, and how much of each lies past today's hit spheres: node docs/mockups/still-creatures/costs.mjs
import { GLASSY } from './glass.js';
import { SHELLED } from './shelled.js';
import { STONES } from './stones.js';
const at = (x, y, z, r) => [x, y, z, r], spread = (a, b, n) => Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1));
const lean = (h) => 1.5 * (h / 40) ** 2, wide = (h) => 4 - 0.07 * h; // (gen/sites.js spireSpheres)
const spire = [...spread(2, 38.5, 17).map((h) => at(lean(h) + 0.12, h, 0, wide(h) * 0.86 + 0.4)), at(-4.2, 1.2, 0.4, 2), ...spread(0.5, 30, 9).slice(1).map((h) => at(lean(h) - wide(h) * 0.9 - 0.39, h, 0, wide(h) * 0.55 - 0.1)), ...[0, 1, 2, 3, 4].map((i) => { const a = ((i + 0.5) / 5) * Math.PI * 2; return at(Math.sin(a) * 3.66, 1.2, -Math.cos(a) * 3.66, 1.5); }), ...[6, 15, 24].flatMap((h) => [1, -1].map((side) => at(lean(h) + 0.3, h, side * wide(h) * 0.92, 1.55)))];
const HIT = { spitter: [at(0, 2.4, 0, 7.75)], sac: [at(0, 2.1, 0, 14)], broad: [at(0, 4.5, 0, 15)], tall: [at(0, 5, 0, 15)], pod: [at(0.25, 3.3, 0, 4), at(0, 5.5, 0, 1.75)], spire, mimic: [at(0, 0, 0, 8)], spore: [at(0, 0, 0, 1)] };
const TODAY = { spitter: 1974, sac: 2716, hive: 3757, tall: 1031, pod: 753, spire: 1968, mimic: null, spore: null }; // triangles
for (const { name, make } of [...SHELLED, ...GLASSY, ...STONES].sort((a, b) => a.name.localeCompare(b.name))) for (const [says, s] of [['rest', {}], ['acting', { open: 1 }], ['dead', { dead: 1 }]]) {
  const kind = name.split(' ')[0], hit = kind === 'hive' ? 'broad' : kind, from = performance.now(), made = [make(s)], took = performance.now() - from;
  let triangles = 0, worst = 0;
  for (const m of made) {
    m.updateMatrixWorld(true);
    m.traverse((o) => { if (!o.isMesh) return; triangles += o.userData.triangles; const p = o.geometry.attributes.position, v = o.position.clone(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); if (v.y < 0 && !['mimic', 'spore'].includes(hit)) continue; worst = Math.max(worst, Math.min(...HIT[hit].map(([x, y, z, r]) => Math.hypot(v.x - x, v.y - y, v.z - z) - r))); } });
  }
  console.log(`${name.padEnd(11)}${says.padEnd(7)}${String(triangles).padStart(6)} triangles (today ${TODAY[kind] ?? '?'}), ${worst.toFixed(1).padStart(5)} past its hit shape, made in ${took.toFixed(0)} ms`);
}
