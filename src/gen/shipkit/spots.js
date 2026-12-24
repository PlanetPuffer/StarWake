// Where on a kit ship's painted plates something can be put: the Bloom's growths and the wounds of its damage.
import * as THREE from 'three';

export const WOUNDS = 3; // as render/damagelook.js

/** `rng`'s pick of `count` painted plates of `geometry`, a broad one the likelier, that `faces(normal)` allows and stand `apart` from each other and off the seats in `clear` (arsenal.js), either side (`fixed`: none on a moving part): `{ at, on }` each, its middle and the moving part it is on (-1 none). `unit`: how big the ship is to one of yours, so a small one's plates count as broad as they look. */
export function spotsOn(geometry, rng, { count, faces, apart, clear = [], fixed = false, unit = 1 }) {
  const { position: p, normal: n, slot, part } = geometry.attributes, open = [], out = [];
  const [a, b, c] = [0, 1, 2].map(() => new THREE.Vector3()), middle = (v) => [0, 1, 2].reduce((sum, i) => sum.add(a.fromBufferAttribute(p, v + i)), new THREE.Vector3()).divideScalar(3);
  const seated = (at) => clear.some(({ at: [x, , z], u }) => Math.hypot(Math.abs(at.x) - Math.abs(x), at.z - z) < 0.85 * u);
  for (let v = 0; v < p.count; v += 3) {
    if (slot.getX(v) > 2.5 || (fixed && part.getX(v) >= 0) || !faces(a.fromBufferAttribute(n, v)) || seated(middle(v))) continue;
    const area = b.fromBufferAttribute(p, v + 1).sub(a.fromBufferAttribute(p, v)).cross(c.fromBufferAttribute(p, v + 2).sub(a)).length();
    for (let i = Math.min(20, Math.floor((area * 16) / unit ** 2)); i > 0; i--) open.push(v); // none on a sliver, such as a fin's edge
  }
  for (let tries = 0; out.length < count; tries++) {
    const v = rng.pick(open), at = middle(v);
    if (tries > 60 || out.every((o) => o.at.distanceTo(at) > apart)) out.push({ at, on: part.getX(v) });
  }
  return out;
}

/** Where a ship of `geometry` is wounded: on plates that face up or aft, so the hurt is seen as it is flown. */
export const woundsOf = (geometry, rng) => spotsOn(geometry, rng, { count: WOUNDS, apart: 1.3, faces: (n) => n.y * 0.45 + n.z * 0.9 >= 0.4 }).map(({ at }) => at);
