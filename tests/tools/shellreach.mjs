// How far each of the Bloom's shelled creatures is drawn past the shape the sim hits it by (gen/shipkit/bloomshells.js), at rest, open, aiming
// and dead, with its triangles, its moving parts and what it takes to make: node tests/tools/shellreach.mjs
import { pathToFileURL } from 'node:url';
import { Vector3 } from 'three';
import { NESTLINGS, SHELLED } from '../../src/gen/shipkit/bloomshells.js';
import { createKit } from '../../src/gen/shipkit/kit.js';
import { createMoves, restState } from '../../src/gen/shipkit/motion.js';
import { structureSpheres } from '../../src/gen/sites.js';

export const STATES = { rest: {}, open: { charge: 1 }, 'aiming up': { pitch: Math.PI / 2, kick: 1 }, dead: { dead: 1 } };
/** Every shelled creature made: its geometry, its parts, the milliseconds that took, and `reach(state)`: how far its furthest corner over the ground is past its hit shape, by its radius of 1 (a structure's in the world's units), where (`at`), the share of its corners in the last tenth of it, where a fast shot at a slope may pass (`over`), and of those over 0.3 past it (`proud`). */
export function* shells() {
  const all = [...Object.entries(SHELLED), ...Object.entries(NESTLINGS).map(([kind, draw]) => [kind, { draw, spheres: structureSpheres({ kind, x: 0, z: 0, yaw: 0 }, 0).map((s) => [...s.pos, s.radius]) }])];
  for (const [name, { draw, foot = 0, reach: size = 1, rest = 0, afloat = false, spheres = [[0, foot / size, 0, 1]] }] of all) {
    const from = performance.now(), k = createKit();
    draw(k);
    const geometry = k.finish(), took = performance.now() - from, moves = createMoves(k.parts), { position, part } = geometry.attributes, v = new Vector3();
    const reach = (asked) => {
      const state = { ...restState(), charge: 0, dead: 0, ...asked };
      Object.assign(state.turrets[0], { pitch: asked.pitch ?? rest, kick: asked.kick ?? 0 });
      moves.set(state);
      let past = -Infinity, at = null, over = 0, proud = 0;
      for (let i = 0; i < position.count; i++) {
        moves.carry(v.fromBufferAttribute(position, i), part.getX(i)).divideScalar(size);
        if (v.y < 0 && !afloat) continue; // in the ground
        const out = Math.min(...spheres.map(([x, y, z, r]) => Math.hypot(v.x - x, v.y - y, v.z - z) - r));
        if (out > -0.1) over++;
        if (out > 0.3) proud++;
        if (out > past) [past, at] = [out, v.toArray()];
      }
      return { past, at, over: over / position.count, proud: proud / position.count };
    };
    yield { name, geometry, parts: k.parts, took, reach };
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) for (const { name, geometry, parts, took, reach } of shells()) {
  const said = Object.entries(STATES).map(([state, asked]) => { const { past, at, over } = reach(asked); return `${state} ${past.toFixed(3)} at ${at.map((x) => x.toFixed(2))}, ${(100 * over).toFixed(1)}% in its last tenth`; });
  console.log(`${name.padEnd(9)} ${geometry.attributes.position.count / 3} triangles, ${parts.length} parts, ${took.toFixed(0)} ms; ${said.join('; ')}`);
}
