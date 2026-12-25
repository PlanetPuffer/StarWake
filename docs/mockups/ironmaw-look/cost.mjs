// What each version costs in triangles, near and far: node docs/mockups/ironmaw-look/cost.mjs
import { createKit } from '../../../src/gen/shipkit/kit.js';
import { BOSS_DRAW } from '../../../src/gen/shipkit/bosses.js';
import { VERSIONS } from './designs.js';

for (const [name, draw] of Object.entries({ today: BOSS_DRAW.ironmaw, ...VERSIONS })) {
  const [near, far] = [true, false].map((fine) => { const k = createKit({ fine }); draw(k); return { n: k.size(), parts: k.parts.length }; });
  console.log(name, 'near', near.n, 'far', far.n, 'moving parts', near.parts);
}
