// A nebula's banks as LOOK.nebula has them, in place of src/render/nebula.js in the mockup's build: A, dark curtains
// of dust before the lit gas; B, round heads of cloud lit on the star's side; C, thin veils. They hide no more of what
// is behind them, taken together, than today's.
import { createClouds as cloudsToday } from '../../../src/render/nebula.js';
import * as THREE from 'three';
import { createPuffs } from './puff.js';

export function createClouds(clouds, colors) {
  const look = window.LOOK?.nebula, sw = window.starwake;
  if (!clouds.length || !sw || !['A', 'B', 'C'].includes(look)) return cloudsToday(clouds, colors);
  const [a, b] = colors.map((c) => { const k = new THREE.Color(c); return [k.r, k.g, k.b]; }), cards = [], R = Math.random, star = window.STAR ?? [0, 4000, 0];
  for (const c of clouds) {
    const n = { A: 4, B: 7, C: 3 }[look];
    for (let i = 0; i < n; i++) {
      const [x, y, z] = [R() - 0.5, R() - 0.5, R() - 0.5].map((v) => v * c.radius * (look === 'B' ? 1.3 : 1.0)), k = c.radius * (look === 'B' ? 0.34 + 0.4 * R() : 0.8 + 0.4 * R());
      cards.push({ pos: [c.pos[0] + x, c.pos[1] + y * 0.6, c.pos[2] + z], w: k, h: k * { A: 0.42, B: 0.8, C: 0.2 }[look], roll: look === 'B' ? R() : (R() - 0.5) * 0.12, alpha: c.opacity * { A: 2.6, B: 2.1, C: 2.2 }[look], tone: R() * 0.99 });
    }
  }
  const paint = {
    B: { kind: 'heads', dark: a.map((v) => v * 0.16), lit: b.map((v, i) => v * 0.75 + a[i] * 0.2), rim: 0.5 },
    A: { kind: 'dust', dark: a.map((v) => v * 0.05), lit: b.map((v, i) => v * 0.22 + a[i] * 0.1), rim: 1.6 },
    C: { kind: 'veils', dark: a.map((v) => v * 0.5), lit: b.map((v) => v * 0.8), rim: 0.6 },
  }[look];
  let puffs;
  sw.gfx.bake((renderer) => { puffs = createPuffs(renderer, cards, { star, near: 70, ...paint }); });
  return { object: puffs.object, update: puffs.update, dispose: puffs.dispose };
}
