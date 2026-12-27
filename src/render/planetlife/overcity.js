// What a city has over its streets that is no part of its traffic: banners on the roofs.
import * as THREE from 'three';
import { PROP_CHUNK } from '../../gen/props.js';
import { createRng, hashSeed } from '../../core/rng.js';
import { landMaterial } from './landbodies.js';
import { createStrewn } from './strewn.js';
import { banner } from './worldbodies.js';

/** On roofs `over` the ground (higher ones carry masts of their own, citydetail.js), `share` of them, `size` of what is drawn (12 high, 10 long), out to `reach`. */
export const BANNERS = Object.freeze({ over: [38, 100], share: 0.42, size: [1.1, 1.6], reach: 640, off: 20 });
/** The colours of the lines that own what flies over a city: its liners and airships (cityliners.js), and its banners. */
export const HUES = [0x9cd4de, 0xf4f0e2, 0xb4c6f0, 0xd2e4b8, 0xd6c8f2, 0xa6dcd0].map((c) => new THREE.Color(c));
const LEE = 0.62, NARROW = 10; // a banner's mast on a round roof: how far out, of its radius (the cap goes to 0.8), and the narrowest that has room beside a board 6 either way of its middle
const ROOFS = new Set(['tower', 'twin tower', 'stilt tower', 'slab block', 'stepped tower']); // (flat, and lived under)

/** Banners in the wind on roofs: in the middle of a flat one, towards the lee of a round one, for its own light and its board stand in its middle. `chunk(i, j)`: what stands in a chunk of the city (gen/props.js). */
export function createBanners({ terrain, seed, shared, fill, fought, chunk }) {
  const { over, share, size, reach, off } = BANNERS, { wind } = terrain.plan;
  function grow(i, j) {
    const r = createRng(hashSeed(seed, 'banners', i, j)), out = [];
    for (const p of chunk(i, j)) {
      if (!ROOFS.has(p.kind) || p.height < over[0] || p.height > over[1]) continue;
      const mine = r.next(), big = r.next(), hue = HUES[r.int(0, HUES.length - 1)];
      if (mine >= share || fought(p.x, p.z, off)) continue;
      const wide = p.tiers?.at(-1)[0] ?? 0, lee = wide * LEE; // (a round roof is a cap)
      if (p.tiers && wide < NARROW) continue;
      out.push({ x: p.x + Math.cos(wind) * lee, y: p.y + p.height - wide + Math.sqrt(wide * wide - lee * lee), z: p.z + Math.sin(wind) * lee, size: size[0] + (size[1] - size[0]) * big, turn: wind + Math.PI / 2, how: [hue.r, hue.g, hue.b, 0] });
    }
    return out;
  }
  return createStrewn({ name: 'banners', geometry: banner(), material: landMaterial(shared, fill), cell: PROP_CHUNK, reach, most: 90, squares: 1, grow });
}
