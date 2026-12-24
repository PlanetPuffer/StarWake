// The ships met only over a planet: the grazer (a low, fast raider that rides the ground's own air), the warden (a slow
// armoured hoverer that keeps one site), and the airfield with its fighters. The nose at -Z.
import * as THREE from 'three';
import { flameMesh, flamesOf } from '../ship-looks/paint.js';
import { createMoves } from '../ship-looks/motion.js';
import { createKit } from '../ship-looks/kit.js';
import { FIELD, machinePaint, made } from './parts.js';

const DRAWN = {
  /** Low and broad: stub wings bent down to the ground, two fans over its nose blowing under them, an engine up on its tail. */
  grazer(k) {
    const h = k.hull([[-2.5, 0.12, 0.05, 0.1, 0, 0.02], [-2.0, 0.3, 0.14, 0.22, 0, 0.04], [-0.9, 0.5, 0.3, 0.32, 0, 0.06], [0.5, 0.46, 0.34, 0.3, 0, 0.08], [1.6, 0.24, 0.24, 0.16, 0, 0.16], [2.3, 0.12, 0.16, 0.08, 0, 0.24]], { section: 'belt', paint: (z, s) => (Math.abs(s) > 3.4 ? 'dark' : 'body'), cuts: [-1.5], ends: ['dark', 'dark'] });
    k.plate(h, [-1.85, -1.5], [-3, 3], { rise: 0.03, paint: 'accent' });
    k.plate(h, [0.1, 0.9], [0.2, 1.8], { rise: 0.04, both: true, paint: 'patch' });
    k.hull([[-1.3, 0.12, 0.02, 0.08, 0, 0.32], [-0.95, 0.2, 0.2, 0.08, 0, 0.34], [-0.3, 0.2, 0.18, 0.08, 0, 0.36], [0.2, 0.1, 0.04, 0.08, 0, 0.38]], { section: 'fold', paint: (z, s) => (z < -0.4 && s < 1.6 ? 'glass' : 'body'), cuts: [-0.4] });
    const w = k.wing([[0.35, 0.02, -0.7, 1.15, 0.26], [1.5, 0.0, -0.25, 1.05, 0.2], [2.25, -0.16, 0.1, 1.0, 0.13], [2.62, -0.5, 0.35, 1.12, 0.07]], { paint: (i, c) => (i === 1 && c > 0.3 ? 'accent' : c > 0.82 ? 'dark' : 'body') });
    k.detail(() => { for (const x of [0.8, 1.2, 1.9]) k.box([0.04, 0.02, 0.6], w(x, 0.45, 1, 0.01), { paint: 'dark', cut: 0 }); });
    // The fans on its shoulders, tipped to blow under the wing.
    k.box([0.5, 0.12, 0.3], [0.62, 0.12, -1.25], { paint: 'dark' });
    k.drum([0.95, 0.16], [[-1.75, 0.3, 0.3, 'body'], [-1.62, 0.4, 0.4, 'body'], [-0.85, 0.36, 0.36, 'dark'], [-0.85, 0.28, 0.28, 'soot'], [-1.5, 0.28, 0.28, 'metal'], [-1.5, 0.001, 0.001, 'metal']], { seg: 16 });
    k.drum([0.95, 0.16], [[-1.76, 0.29, 0.29, 'soot'], [-1.6, 0.29, 0.29, 'soot'], [-1.6, 0.09, 0.09, 'metal'], [-1.78, 0.02, 0.02, 'metal']].reverse(), { seg: 14 });
    k.detail(() => { for (let i = 0; i < 6; i++) { const a = i * 1.047; k.rod([0.95 + Math.cos(a) * 0.08, 0.16 + Math.sin(a) * 0.08, -1.64], [0.95 + Math.cos(a) * 0.28, 0.16 + Math.sin(a) * 0.28, -1.66], 0.03, { seg: 4, paint: 'metal', both: true }); } });
    // A tall tail, its engine across the top.
    k.fin([[0.1, 0], [1.25, 0.85], [1.25, 1.5], [0.1, 1.45]], 0.13, [0, 0.16, 1.0], 0, { both: false, paint: 'body' });
    k.fin([[0.5, 0.38], [0.75, 0.55], [0.75, 1.5], [0.5, 1.48]], 0.15, [0, 0.16, 1.0], 0, { both: false, paint: 'accent' });
    k.wing([[0, 1.42, 1.7, 2.5, 0.1], [1.15, 1.46, 2.1, 2.62, 0.04]], { paint: (i, c) => (c > 0.7 ? 'accent' : 'body') });
    k.hull([[1.5, 0.2, 0.18, 0.18, 0, 1.42], [1.9, 0.27, 0.25, 0.25, 0, 1.42], [2.6, 0.25, 0.23, 0.23, 0, 1.42]], { section: 'round', smooth: true, paint: 'dark' });
    k.bell([0, 1.42, 3.0], 0.25, 0.25, { long: 1.5 });
    // Two guns laid along its chin.
    k.box([0.16, 0.16, 0.9], [0.3, -0.22, -1.6], { paint: 'dark' });
    k.rod([0.3, -0.22, -2.0], [0.3, -0.22, -2.95], 0.05, { seg: 8, paint: 'metal', both: true });
    k.box([0.06, 0.05, 0.1], [2.5, -0.42, 0.4], { paint: 'lamp', cut: 0 });
  },
  /** A shield with a ship behind it: a thick curved brow, two great lift fans at its sides, its guns hung under. */
  warden(k) {
    const h = k.hull([[-2.5, 0.3, 0.12, 0.22, 0, 0.05], [-1.7, 0.7, 0.42, 0.5, 0, 0.02], [-0.7, 0.92, 0.72, 0.7], [0.7, 0.88, 0.74, 0.62], [1.9, 0.52, 0.5, 0.34, 0, 0.12], [3.3, 0.24, 0.24, 0.14, 0, 0.32], [3.8, 0.18, 0.18, 0.1, 0, 0.36]], { section: 'belt', paint: (z, s) => (Math.abs(s) > 3.4 ? 'dark' : 'body'), ends: ['dark', 'dark'], cuts: [1.2] });
    k.plate(h, [-0.5, 0.3], [0, 2.4], { rise: 0.07, paint: 'accent', both: true });
    k.plate(h, [1.2, 2.6], [0.4, 2.4], { rise: 0.05, paint: 'patch', both: true });
    k.detail(() => { for (let i = 0; i < 5; i++) k.box([0.9, 0.08, 0.1], [0, 0.72 - i * 0.05, 0.75 + i * 0.2], { paint: 'dark', both: false }); });
    // Its shield: a plough of thick plate, swept back either side of its nose, a second lip over it.
    k.sheet([[0, -3.0], [2.15, -1.35], [2.3, -0.75], [1.9, -0.7], [0, -2.1], [-1.9, -0.7], [-2.3, -0.75], [-2.15, -1.35]], -0.14, 1.05, { paint: 'body', edge: 'body', cut: 0.34 });
    k.sheet([[0, -2.72], [1.9, -1.25], [1.95, -0.95], [0, -2.3], [-1.95, -0.95], [-1.9, -1.25]], 0.5, 0.26, { paint: 'accent', edge: 'accent', cut: 0.09 });
    for (const t of [0.3, 0.55, 0.8]) k.box([0.36, 0.09, 0.06], [2.1 * t, 0.34, -2.98 + 1.62 * t], { paint: 'lamp', cut: 0, rot: [0, -0.655, 0] });
    // A cab sunk behind it, all slit.
    k.hull([[-1.5, 0.34, 0.1, 0.1, 0, 0.6], [-1.1, 0.46, 0.4, 0.1, 0, 0.6], [-0.4, 0.44, 0.4, 0.1, 0, 0.62], [0.2, 0.3, 0.1, 0.1, 0, 0.66]], { section: 'fold', paint: (z, s) => (z < -1.1 && s < 1.6 ? 'glass' : 'body') });
    // The fans: a girder out, a deep duct, blades over a glow.
    k.box([1.3, 0.34, 0.7], [1.35, 0.12, 0.45], { paint: 'dark' });
    const fan = [2.75, 0.12, 0.45], put = (rows, seg = 22) => { for (const s of [-1, 1]) k.drum([s * fan[0], 0], rows.map(([y, r, p, q]) => [y, r, r, p, q]), { both: false, seg, stand: [fan[1], fan[2]] }); };
    put([[-0.42, 0.98, 'dark'], [-0.42, 1.2, 'dark'], [-0.2, 1.3, 'body'], [0.3, 1.34, 'body'], [0.46, 1.24, 'dark'], [0.46, 1.06, 'soot'], [-0.42, 0.98, 'soot']]);
    put([[-0.3, 1.0, 'fire', 0.18], [-0.3, 0.3, 'fire', 0.7], [-0.32, 0.001, 'fire', 0.7]].reverse());
    put([[-0.44, 0.001, 'metal'], [-0.44, 0.3, 'metal'], [0.42, 0.3, 'dark'], [0.62, 0.16, 'dark'], [0.62, 0.001, 'dark']], 12);
    for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283; for (const s of [-1, 1]) k.box([0.8, 0.04, 0.24], [s * fan[0] + Math.cos(a) * 0.66, 0.2, fan[2] + Math.sin(a) * 0.66], { paint: 'metal', cut: 0, both: false, rot: [0.35, -a, 0] }); }
    for (const a of [0.8, 2.35]) k.box([2.5, 0.1, 0.12], [fan[0], 0.48, fan[2]], { paint: 'dark', rot: [0, a, 0] });
    k.box([0.5, 0.36, 1.1], [3.98, 0.08, 0.45], { paint: 'accent', nose: [0.6, 0.6], tail: [0.6, 0.6] });
    // Its guns: a turret under the chin, a rack at each hip.
    k.drum([0, 0], [[-1.0, 0.001, 0.001, 'dark'], [-1.0, 0.46, 0.46, 'dark'], [-0.6, 0.5, 0.5, 'dark']], { both: false, seg: 16, stand: [0, -0.9] });
    k.box([0.62, 0.42, 1.0], [0, -1.12, -1.0], { paint: 'body', both: false, nose: [0.7, 0.7] });
    k.rod([0.16, -1.12, -1.4], [0.16, -1.12, -2.9], 0.085, { seg: 10, paint: 'metal', both: true }); k.rod([0.16, -1.12, -1.4], [0.16, -1.12, -1.95], 0.14, { seg: 10, paint: 'dark', both: true }); k.rod([0.16, -1.12, -2.8], [0.16, -1.12, -3.0], 0.12, { seg: 10, paint: 'dark', both: true });
    k.box([0.56, 0.46, 1.3], [0.98, -0.72, 0.3], { paint: 'patch' });
    for (const [x, y] of [[0.84, -0.6], [1.12, -0.6], [0.84, -0.84], [1.12, -0.84]]) k.drum([x, y], [[-0.42, 0.001, 0.001, 'soot'], [-0.38, 0.09, 0.09, 'soot'], [-0.38, 0.12, 0.12, 'dark'], [-0.2, 0.12, 0.12, 'dark']], { seg: 8 });
    // Its tail: a boom with a broad fin either way.
    k.fin([[0, 0], [0.95, 0.5], [0.95, 0.95], [0, 0.95]], 0.12, [0.16, 0.36, 2.75], 0.5, { paint: 'accent' });
    k.wing([[0.2, 0.3, 2.9, 3.6, 0.12], [1.2, 0.26, 3.2, 3.7, 0.05]], { paint: 'body' });
    k.bell([0, 0.34, 3.95], 0.2, 0.16, { ring: 'square' });
  },
  /** What an airfield sends up: a plain delta, two guns in its cheeks. */
  fighter(k) {
    const h = k.hull([[-1.7, 0.08, 0.04, 0.05], [-0.9, 0.26, 0.2, 0.14], [0.6, 0.34, 0.24, 0.18], [1.2, 0.28, 0.2, 0.16]], { section: 'belt', paint: 'body', ends: ['dark', 'dark'] });
    k.plate(h, [0.0, 0.5], [-2.4, 2.4], { rise: 0.03, paint: 'accent' });
    k.hull([[-0.9, 0.08, 0.02, 0.05, 0, 0.18], [-0.55, 0.14, 0.14, 0.05, 0, 0.2], [0.1, 0.1, 0.06, 0.05, 0, 0.22]], { section: 'fold', paint: 'glass' });
    k.wing([[0.25, 0, -0.5, 1.1, 0.14], [1.0, -0.02, 0.35, 1.15, 0.08], [1.55, -0.04, 0.95, 1.3, 0.03]], { paint: (i, c) => (c > 0.75 ? 'dark' : i ? 'accent' : 'body') });
    k.fin([[0, 0], [0.6, 0.45], [0.6, 0.75], [0, 0.8]], 0.05, [0.3, 0.14, 0.5], 0.3, { paint: 'body' });
    k.rod([0.42, -0.06, -0.2], [0.42, -0.06, -1.15], 0.035, { seg: 6, paint: 'metal', both: true });
    k.bell([0, 0, 1.65], 0.22);
  },
};
export const SIZE = { grazer: 2.0, warden: 3.4, fighter: 2.1 };
/** Flyer `id` at the ship's own scale, its flames lit; pose it as any object. */
export function flyer(id, { side = 'hegemony', flame = 2, fill = 0.26, fine = true} = {}) {
  const k = createKit({ fine }), { hull } = k;
  k.hull = (keys, o) => hull(keys.map((q) => [...q, 0, 0].slice(0, 6)), o);
  DRAWN[id](k);
  const g = k.finish(), moves = createMoves(k.parts), body = new THREE.Mesh(g, machinePaint(side, { fill, fire: 1.2, moves })), out = new THREE.Group();
  body.frustumCulled = false;
  const fire = flameMesh(flamesOf(k.engines), FIELD[side].engine, 2.6, 1.2, moves);
  fire.userData.set(flame);
  out.add(body, fire);
  out.scale.setScalar(SIZE[id]);
  out.userData.tris = g.attributes.position.count / 3;
  return out;
}

/** An airfield, ten to the unit: a raised strip with a launch ramp, three mouths in one long shed, a tower. */
export function airfield({ side = 'hegemony' } = {}) {
  const paint = machinePaint(side, { fill: 0.24, lamp: 1.5 }), g = new THREE.Group();
  g.add(made((k) => {
    // The strip: a slab on a skirt, its line and edge lamps; the ramp at its end.
    k.box([4.0, 1.4, 17], [0, -0.45, 1.0], { paint: 'dark', both: false, cut: 0.12 });
    k.box([3.6, 0.06, 16.6], [0, 0.27, 1.0], { paint: 'body', both: false, cut: 0 });
    k.hull([[-12.2, 1.5, 0.12, 0.2, 0, 1.75], [-10.4, 1.6, 0.12, 0.3, 0, 0.95], [-8.8, 1.7, 0.12, 0.4, 0, 0.42], [-7.2, 1.8, 0.1, 0.4, 0, 0.22]], { section: 'block', paint: (z, s) => (s < 1.2 ? 'body' : 'dark') });
    for (const z of [-11.6, -10.2, -8.8]) for (const x of [1.1]) k.rod([x, z < -11 ? 1.4 : z < -10 ? 0.7 : 0.2, z], [x, -1.6, z + 0.4], 0.14, { seg: 8, paint: 'metal', both: true });
    for (let i = 0; i < 9; i++) k.box([0.14, 0.03, 1.0], [0, 0.31, -5.5 + i * 1.75], { paint: 'patch', cut: 0, both: false });
    for (const x of [0.62]) k.box([0.08, 0.06, 14], [x, 0.32, 0.6], { paint: 'metal', cut: 0 });
    for (let i = 0; i < 13; i++) k.box([0.12, 0.12, 0.12], [1.72, 0.36, -7 + i * 1.32], { paint: 'lamp', cut: 0 });
    for (const z of [8.2, 8.5, 8.8]) k.box([3.0, 0.03, 0.12], [0, 0.31, z], { paint: 'accent', cut: 0, both: false });
    // The apron and the shed: a long vaulted roof, three mouths to the strip, lit within.
    k.box([6.4, 1.2, 11.5], [-5.0, -0.42, 2.4], { paint: 'dark', both: false, cut: 0.1 });
    k.box([6.2, 0.05, 11.2], [-5.0, 0.2, 2.4], { paint: 'body', both: false, cut: 0 });
  }, paint));
  // The sheds, laid beside the strip with their mouths to it.
  for (const z of [-1.2, 2.4, 6.0]) {
    const shed = made((k) => {
      const h = k.hull([[-1.9, 1.62, 2.2, 0.02], [-1.7, 1.72, 2.35, 0.02], [1.9, 1.72, 2.35, 0.02], [2.4, 1.5, 1.6, 0.02]], { section: 'block', paint: (zz, s) => (s > 1.9 ? 'body' : 'patch'), ends: ['dark', 'dark'] });
      for (const zz of [-1.2, -0.1, 1.0]) k.plate(h, [zz, zz + 0.3], [-2.9, 2.9], { rise: 0.1, paint: 'dark' });
      k.box([2.3, 1.3, 0.1], [0, 0.72, -1.95], { paint: 'soot', both: false, cut: 0 });
      k.box([2.1, 0.12, 0.08], [0, 1.28, -2.02], { paint: 'lamp', both: false, cut: 0 });
      k.box([2.0, 0.5, 0.05], [0, 0.4, -2.0], { paint: 'fire', both: false, cut: 0 });
      k.box([2.7, 0.24, 0.5], [0, 1.6, -2.0], { paint: 'accent', both: false });
      for (const s of [1]) k.box([0.24, 1.5, 0.5], [s * 1.3, 0.75, -2.0], { paint: 'dark' });
    }, paint);
    shed.position.set(-5.6, 0.2, z); shed.rotation.y = -Math.PI / 2;
    g.add(shed);
  }
  // The tower, and the tanks behind it.
  g.add(made((k) => {
    const [x, z] = [-4.6, 9.6];
    k.drum([x, 0], [[-1.2, 0.95, 0.95, 'dark'], [0.4, 0.95, 0.95, 'body'], [0.4, 0.62, 0.62, 'body'], [3.6, 0.5, 0.5, 'dark'], [3.9, 1.05, 1.05, 'dark'], [4.15, 1.12, 1.12, 'lamp'], [4.5, 1.2, 1.2, 'dark'], [4.62, 1.25, 1.25, 'accent'], [4.85, 0.9, 0.9, 'dark'], [4.85, 0.01, 0.01, 'dark']], { both: false, seg: 10, stand: [0, z] });
    k.rod([x, 4.8, z], [x, 6.6, z], 0.05, { seg: 6, paint: 'metal' }); k.box([0.14, 0.14, 0.14], [x, 6.65, z], { paint: 'lamp', cut: 0, both: false });
    k.box([1.5, 0.7, 0.08], [x, 5.5, z], { paint: 'metal', both: false, rot: [0.3, 0.6, 0] });
    for (const [tx, tz] of [[-7.4, 9.4], [-7.4, 11.4]]) { k.drum([tx, 0], [[-1.2, 0.85, 0.85, 'dark'], [0.1, 0.85, 0.85, 'body'], [1.3, 0.85, 0.85, 'accent'], [1.5, 0.85, 0.85, 'body'], [1.75, 0.6, 0.6, 'dark'], [1.75, 0.01, 0.01, 'dark']], { both: false, seg: 18, stand: [0, tz] }); }
    k.rod([-7.4, 1.0, 9.6], [-7.4, 1.0, 11.2], 0.1, { seg: 8, paint: 'metal' });
  }, paint));
  for (const [x, z, yaw] of [[-2.6, -1.0, 0.3], [-2.6, 2.6, 0.25], [0, 6.2, 0], [0, -4.2, 0]]) { const f = flyer('fighter', { side, flame: z === -4.2 ? 4 : 0.02 }); f.scale.setScalar(0.4); f.position.set(x, 0.52, z); f.rotation.y = yaw; g.add(f); }
  g.scale.setScalar(10);
  return g;
}
