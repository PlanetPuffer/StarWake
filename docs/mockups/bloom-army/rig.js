// Jointed beasts: each part drawn once in its own frame and moved from then on, as the game would, so that a leg can go smoothly and a foot
// stay where it is put. A part's frame is a matrix; a limb is two bones, its joint found from its two ends.
import * as THREE from 'three';
import { coat, work } from './shellwork.js';

const V = (a) => new THREE.Vector3(...a);
/** A frame at `at`, turned `rx`, `ry`, `rz` (nose up, to its left, over on its side). */
export const frame = (at = [0, 0, 0], [rx, ry, rz] = [0, 0, 0]) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(...at);
/** `m`, turned by `turn` about `at`. */
export const hinged = (m, at, turn) => m.clone().multiply(frame(at, turn)).multiply(frame(at.map((v) => -v)));
export const point = (m, p) => V(p).applyMatrix4(m).toArray();
/** The frame of a bone drawn from its top (0) down -y, from `a` to `b`, its own right along `side`. */
function bone(a, b, side) {
  const y = V(a).sub(V(b)).normalize(), z = V(side).cross(y).normalize(), x = y.clone().cross(z);
  return new THREE.Matrix4().makeBasis(x, y, z).setPosition(...a);
}
/** Two bones, `l1` and `l2` long, from `a` to `end`, bent toward `way`; `side` their right. Out of reach, the limb is straight and falls short. */
export function limb(a, end, l1, l2, way, side = [1, 0, 0]) {
  const A = V(a), to = V(end).sub(A), far = Math.min(to.length(), (l1 + l2) * 0.999), d = to.normalize(), x = (l1 * l1 - l2 * l2 + far * far) / (2 * far), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const w = V(way), off = w.addScaledVector(d, -w.dot(d)).normalize(), knee = A.clone().addScaledVector(d, x).addScaledVector(off, h).toArray(), foot = A.clone().addScaledVector(d, far).toArray();
  return { upper: bone(a, knee, side), lower: bone(knee, foot, side), knee, foot };
}
/** A model of `parts` ({ name: draw(s) }), `pose(state)` giving `[[part, frame], ...]`; `state.charge` (0 to 1) runs the light up it, `state.crack` breaks its shell, `state.dead` (0 or 1) puts its light out. */
export function rig(name, size, parts, pose, look) {
  const drawn = new Map(), skins = new Map();
  const part = (id) => { if (!drawn.has(id)) { const s = work(); parts[id](s); drawn.set(id, s.finish(look)); } return drawn.get(id); };
  const skin = ({ charge = 0, crack = 0, dead = 0 }) => { const c = Math.round(charge * 12) / 12, key = `${c} ${crack} ${dead}`; if (!skins.has(key)) skins.set(key, coat({ ...look, charge: c, beat: (look.beat ?? 1) + 0.5 * c, crack, dead })); return skins.get(key); };
  const stand = (state) => pose(state).map(([id, m]) => { const mesh = part(id).clone(); mesh.material = skin(state); mesh.matrixAutoUpdate = false; mesh.matrix.copy(m); return mesh; });
  return {
    name, size, unit: 1, ground: 0, pieces: { body: { object: () => new THREE.Group() } },
    cost: () => { const p = pose({}); return { moving: p.length, triangles: p.reduce((n, [id]) => n + part(id).userData.triangles, 0) }; },
    stood: (state) => pose(state).map(([id, at]) => ({ name: id, p: part(id).geometry.attributes.position.array, at })), // for modelcheck, with the `travel` a model says
    pose(state, { body }) { const own = body.children[0]; own.clear(); own.add(...stand(state)); },
  };
}
