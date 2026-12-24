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
  /** A wall that flies: a deep plough of stepped plate three ships wide, a slim gun hull slung behind it, lift engines boxed in either side. */
  warden(k) {
    // The hull: long, low and square, its deck stepped, a tall bridge set far back.
    const h = k.hull([[-3.4, 0.5, 0.3, 0.4, 0, 0], [-2.2, 0.78, 0.46, 0.62], [1.6, 0.82, 0.5, 0.66], [3.6, 0.62, 0.42, 0.5, 0, 0.06], [4.7, 0.4, 0.3, 0.3, 0, 0.1]], { section: 'block', paint: (z, s) => (Math.abs(s) > 3.2 ? 'dark' : 'body'), ends: ['dark', 'dark'] });
    for (const z of [-1.9, -0.9, 0.1]) k.plate(h, [z, z + 0.8], [1.1, 2.4], { rise: 0.06, both: true, paint: z === -0.9 ? 'accent' : 'body' });
    k.hull([[0.7, 0.3, 0.26, 0.1, 0, 0.6], [1.2, 0.42, 0.66, 0.1, 0, 0.6], [2.6, 0.4, 0.62, 0.1, 0, 0.6], [3.3, 0.24, 0.2, 0.1, 0, 0.6]], { section: 'block', paint: 'body' });
    k.box([0.66, 0.09, 0.08], [0, 1.08, 1.02], { paint: 'lamp', both: false, cut: 0 });
    for (const z of [1.5, 1.8, 2.1, 2.4]) k.box([0.05, 0.07, 0.13], [0.42, 0.98, z], { paint: 'lamp', cut: 0 });
    k.rod([0.14, 1.2, 2.3], [0.14, 2.5, 2.4], 0.03, { seg: 6, paint: 'metal', both: false }); k.rod([-0.16, 1.2, 2.5], [-0.16, 2.0, 2.6], 0.025, { seg: 6, paint: 'metal', both: false }); k.box([0.7, 0.05, 0.12], [0.14, 2.05, 2.38], { paint: 'dark', both: false, cut: 0 });
    // The plough: four tall plates a side, each lapped behind the last and leaning back like a ship's bow, one belt of colour
    // low across them all, a hard edge along the foot; the frame that holds them shows from behind.
    const turn = 0.5;
    for (let i = 0; i < 4; i++) {
      const u = 0.6 + i * 1.2, x = u * Math.cos(turn), z = -4.6 + u * Math.sin(turn) + i * 0.03, tall = 2.3, o = { rot: [-0.2, -turn, 0] };
      k.box([1.36, tall, 0.24], [x, 0.0, z], { paint: 'body', cut: 0.03, ...o });
      k.box([1.36, 0.34, 0.1], [x, -tall * 0.24, z - 0.12], { paint: 'accent', cut: 0, ...o });
      k.box([0.07, tall * 0.9, 0.1], [x + 0.55, 0, z + 0.2], { paint: 'dark', cut: 0, ...o });
      k.box([1.36, 0.2, 0.36], [x, -tall / 2 + 0.06, z + 0.1], { paint: 'dark', cut: 0, ...o });
      k.box([1.36, 0.12, 0.3], [x, tall / 2 - 0.04, z + 0.12], { paint: 'dark', cut: 0, ...o });
      k.detail(() => { for (const y of [0.18, 0.5]) k.box([1.1, 0.03, 0.04], [x, y * tall * 0.6, z - 0.13 + y * 0.12], { paint: 'dark', cut: 0, ...o }); });
      if (i % 3 === 0) k.box([0.34, 0.07, 0.08], [x, tall / 2 - 0.34, z - 0.02], { paint: 'lamp', cut: 0, ...o });
      for (const y of [0.4, -0.5]) k.rod([x, y, z + 0.2], [Math.min(x, 0.7), y * 0.6, -2.4 + i * 0.5], 0.07, { seg: 8, paint: 'metal' });
    }
    k.box([0.3, 2.6, 0.5], [0, 0.0, -4.62], { paint: 'dark', both: false, rot: [-0.2, 0, 0], cut: 0.06 }); // the stem they meet on
    // Lift engines, boxed in beside it: two square ducts a side, louvred over, burning under.
    for (const z of [-0.9, 1.9]) {
      k.box([1.9, 0.86, 2.3], [2.15, 0.02, z], { paint: 'body', nose: [0.92, 0.62], tail: [0.92, 0.7], cut: 0.1 });
      k.box([1.96, 0.5, 0.16], [2.15, 0.02, z + 0.1], { paint: 'accent', cut: 0.03 });
      k.box([1.4, 0.06, 1.7], [2.15, 0.45, z], { paint: 'soot', cut: 0 });
      for (let i = 0; i < 6; i++) k.box([1.4, 0.05, 0.2], [2.15, 0.5, z - 0.7 + i * 0.28], { paint: 'metal', cut: 0, rot: [0.5, 0, 0] });
      k.box([1.5, 0.3, 1.8], [2.15, -0.5, z], { paint: 'dark', nose: [0.9, 0.9], tail: [0.9, 0.9], cut: 0.04 });
      k.box([1.2, 0.06, 1.5], [2.15, -0.66, z], { paint: 'fire', cut: 0 });
      for (const x of [1.75, 2.15, 2.55]) k.box([0.07, 0.12, 1.5], [x, -0.68, z], { paint: 'dark', cut: 0 });
    }
    k.box([0.5, 0.42, 4.6], [1.15, 0.0, 0.5], { paint: 'dark' });
    k.box([0.24, 0.5, 4.2], [3.22, 0.0, 0.5], { paint: 'dark' });
    // Twin long guns in a turret on its foredeck, laid over the plough; a rack of tubes over each inner engine.
    k.drum([0, 0], [[0.6, 0.9, 0.9, 'dark'], [0.95, 0.9, 0.9, 'body'], [0.95, 0.01, 0.01, 'dark']], { both: false, seg: 18, stand: [0, -1.9] });
    k.box([1.7, 0.7, 2.0], [0, 1.25, -1.8], { paint: 'body', both: false, nose: [0.66, 0.6], tail: [0.85, 0.8], cut: 0.1 });
    k.box([1.74, 0.18, 0.7], [0, 1.4, -1.4], { paint: 'accent', both: false, cut: 0.03 });
    k.box([0.5, 0.08, 0.06], [0, 1.42, -2.72], { paint: 'lamp', both: false, cut: 0 });
    k.rod([0.36, 1.3, -2.6], [0.36, 1.36, -4.0], 0.2, { seg: 12, paint: 'dark', both: true }); k.rod([0.36, 1.36, -3.8], [0.36, 1.46, -6.6], 0.12, { seg: 12, paint: 'metal', both: true }); k.rod([0.36, 1.45, -6.3], [0.36, 1.47, -6.85], 0.19, { seg: 12, paint: 'dark', both: true });
    k.box([0.9, 0.36, 1.1], [1.9, 0.72, 0.5], { paint: 'patch', cut: 0.04, rot: [0.12, 0, 0] });
    for (const x of [1.62, 1.9, 2.18]) k.box([0.17, 0.2, 0.05], [x, 0.78, -0.07], { paint: 'soot', cut: 0 });
    // Its drive: two square bells, a low fin over each.
    k.box([0.8, 0.6, 1.5], [1.5, 0.05, 3.8], { paint: 'body', nose: [0.7, 0.8], tail: [0.84, 0.84], cut: 0.06 });
    k.bell([1.5, 0.05, 4.75], 0.34, 0.24, { ring: 'square' });
    k.fin([[0, 0], [1.0, 0.7], [1.0, 1.2], [0, 1.3]], 0.12, [1.6, 0.35, 3.1], 0.12, { paint: 'accent' });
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
export const SIZE = { grazer: 2.0, warden: 4.6, fighter: 2.1 };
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
  return out;
}

/** An airfield, ten to the unit: a raised strip with a launch ramp, three sheds, a tower; over the sheds' mouths a lamp for each of its `full` fighters, lit for the `left`. */
export function airfield({ side = 'hegemony', full = 12, left = full } = {}) {
  const paint = machinePaint(side, { fill: 0.24, lamp: 1.5 }), g = new THREE.Group();
  g.add(made((k) => {
    // The strip: a slab on a skirt, its line and edge lamps; the ramp at its end.
    k.box([4.0, 4.0, 17], [0, -1.75, 1.0], { paint: 'dark', both: false, cut: 0.12 });
    k.box([3.6, 0.06, 16.6], [0, 0.27, 1.0], { paint: 'body', both: false, cut: 0 });
    k.hull([[-12.2, 1.5, 0.12, 0.2, 0, 1.75], [-10.4, 1.6, 0.12, 0.3, 0, 0.95], [-8.8, 1.7, 0.12, 0.4, 0, 0.42], [-7.2, 1.8, 0.1, 0.4, 0, 0.22]], { section: 'block', paint: (z, s) => (s < 1.2 ? 'body' : 'dark') });
    for (const z of [-11.6, -10.2, -8.8]) k.rod([1.1, z < -11 ? 1.4 : z < -10 ? 0.7 : 0.2, z], [1.1, -3.4, z + 0.4], 0.14, { seg: 8, paint: 'metal', both: true });
    for (let i = 0; i < 9; i++) k.box([0.14, 0.03, 1.0], [0, 0.31, -5.5 + i * 1.75], { paint: 'patch', cut: 0, both: false });
    k.box([0.08, 0.06, 14], [0.62, 0.32, 0.6], { paint: 'metal', cut: 0 });
    for (let i = 0; i < 13; i++) k.box([0.12, 0.12, 0.12], [1.72, 0.36, -7 + i * 1.32], { paint: 'lamp', cut: 0 });
    for (const z of [8.2, 8.5, 8.8]) k.box([3.0, 0.03, 0.12], [0, 0.31, z], { paint: 'accent', cut: 0, both: false });
    // The apron and the shed: a long vaulted roof, three mouths to the strip, lit within.
    k.box([6.4, 3.8, 11.5], [-5.0, -1.72, 2.4], { paint: 'dark', both: false, cut: 0.1 });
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
      k.box([0.24, 1.5, 0.5], [1.3, 0.75, -2.0], { paint: 'dark' });
    }, paint);
    shed.position.set(-5.6, 0.2, z); shed.rotation.y = -Math.PI / 2;
    g.add(shed);
  }
  // The rail over their mouths: a lamp a fighter, the spent ones dark.
  g.add(made((k) => {
    const z = (i) => -3 + (10.8 * (i + 0.5)) / full;
    k.box([0.24, 0.24, 11.2], [-3.3, 2.5, 2.4], { paint: 'dark', both: false, cut: 0.03 });
    for (const p of [-3, 0.6, 4.2, 7.8]) k.rod([-3.3, 0.2, p], [-3.3, 2.5, p], 0.08, { seg: 8, paint: 'metal' });
    for (let i = 0; i < full; i++) { k.box([0.3, 0.5, 0.5], [-3.2, 2.86, z(i)], { paint: 'dark', both: false, cut: 0.06 }); k.box([0.05, 0.28, 0.28], [-3.03, 2.86, z(i)], { paint: i < left ? 'lamp' : 'soot', both: false, cut: 0 }); }
  }, paint));
  // The tower, and the tanks behind it.
  g.add(made((k) => {
    const [x, z] = [-4.6, 9.6];
    k.drum([x, 0], [[-3.4, 0.95, 0.95, 'dark'], [0.4, 0.95, 0.95, 'body'], [0.4, 0.62, 0.62, 'body'], [3.6, 0.5, 0.5, 'dark'], [3.9, 1.05, 1.05, 'dark'], [4.15, 1.12, 1.12, 'lamp'], [4.5, 1.2, 1.2, 'dark'], [4.62, 1.25, 1.25, 'accent'], [4.85, 0.9, 0.9, 'dark'], [4.85, 0.01, 0.01, 'dark']], { both: false, seg: 10, stand: [0, z] });
    k.rod([x, 4.8, z], [x, 6.6, z], 0.05, { seg: 6, paint: 'metal' }); k.box([0.14, 0.14, 0.14], [x, 6.65, z], { paint: 'lamp', cut: 0, both: false });
    k.box([1.5, 0.7, 0.08], [x, 5.5, z], { paint: 'metal', both: false, rot: [0.3, 0.6, 0] });
    for (const [tx, tz] of [[-7.4, 9.4], [-7.4, 11.4]]) { k.drum([tx, 0], [[-3.4, 0.85, 0.85, 'dark'], [0.1, 0.85, 0.85, 'body'], [1.3, 0.85, 0.85, 'accent'], [1.5, 0.85, 0.85, 'body'], [1.75, 0.6, 0.6, 'dark'], [1.75, 0.01, 0.01, 'dark']], { both: false, seg: 18, stand: [0, tz] }); }
    k.rod([-7.4, 1.0, 9.6], [-7.4, 1.0, 11.2], 0.1, { seg: 8, paint: 'metal' });
  }, paint));
  for (const [x, z, yaw] of [[-2.6, -1.0, 0.3], [-2.6, 2.6, 0.25], [0, 6.2, 0], [0, -4.2, 0]]) { const f = flyer('fighter', { side, flame: z === -4.2 ? 4 : 0.02 }); f.scale.setScalar(0.4); f.position.set(x, 0.52, z); f.rotation.y = yaw; g.add(f); }
  g.scale.setScalar(10);
  return g;
}
