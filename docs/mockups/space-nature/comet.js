// The comet with its core as LOOK.comet has it, in place of src/render/spaceevents.js in the mockup's build: its glow and trail are today's.
import * as today from '../../../src/render/spaceevents.js';
import { bakeShape } from './shapes.js';
import { stoneMaterial } from './stone.js';

export function createSpaceEvents(sim, root, poseOf) {
  const made = today.createSpaceEvents(sim, root, poseOf), look = window.LOOK?.comet, lump = root.getObjectByName('lump');
  if (lump && look && look !== 'today' && window.starwake) window.starwake.gfx.bake((renderer) => {
    const shape = bakeShape(renderer, look, 'comet', { A: 5, B: 3, C: 9 }[look], [31], 512);
    lump.geometry = shape.geometries[0];
    lump.material = stoneMaterial(renderer, shape, look, 'comet', { transparent: true, opacity: 0 });
    window.CORE = shape.spread;
  });
  return made;
}
