// What the ship kit draws (gen/shipkit/kit.js), as one plain geometry with a colour at each corner: for scenery that stands by the dozen.
import * as THREE from 'three';
import { createKit, SLOTS } from '../gen/shipkit/kit.js';

/** What `draw` draws, its parts in `paints` (a hex by its slot's name). */
export function plain(draw, paints) {
  const k = createKit();
  draw(k);
  const g = k.finish(), { slot } = g.attributes, colour = new Float32Array(slot.count * 3), of = SLOTS.map((name) => new THREE.Color(paints[name] ?? 0x808080));
  for (let v = 0; v < slot.count; v++) of[slot.getX(v)].toArray(colour, v * 3);
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', g.attributes.position.clone());
  if (g.index) out.setIndex(g.index.clone());
  out.setAttribute('color', new THREE.BufferAttribute(colour, 3));
  out.computeVertexNormals();
  g.dispose();
  return out;
}
