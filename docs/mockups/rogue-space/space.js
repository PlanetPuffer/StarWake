// The rogues' space: what is left of ships once everything was cut up, adrift. Wide open room with a few big pieces in
// it, two thick drifts to weave through and hide in, and the rogues at work all over it: cutting, hauling, welding, and a
// crane on a ship half stripped. No crumbs, and no town.
import * as THREE from 'three';
import { createRng } from '../../../src/core/rng.js';
import { shapes } from './shapes.js';
import { createField, createPlace, scrapMaterial } from './look.js';
import { flare, rogue, torch } from './ships.js';
import { inSpace } from './way.js';

const LARGE = ['slice', 'bow', 'vigil', 'flank', 'tanker', 'cage', 'bombard', 'slice', 'train', 'flank'], MIDDLE = ['plate', 'engines', 'tank', 'plate', 'cargo', 'girder', 'cable', 'pipes', 'plate', 'tank'];
/** Old paints: white, navy, red, sea green, sky blue, pale grey, teal, a dull rose. */
export const PAINT = [0xe6e6e0, 0x234a86, 0xb8332e, 0x2f8f7c, 0x6fa6cc, 0xc3cacf, 0x17707e, 0xb86a6e, 0xe6e6e0, 0x2c5590];
/** The two thick drifts: where, how wide. The film weaves through the first. */
export const DRIFTS = [[[110, 15, -1270], 215], [[-560, 90, -300], 210]];
const V = (a) => new THREE.Vector3(...a), look = (from, to, up = [0.1, 1, 0]) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(from, to, V(up)));

export function buildSpace() {
  const place = createPlace(), r = createRng(52), all = shapes(), kept = [], way = Array.from({ length: 160 }, (_, i) => inSpace(i * 0.1)), wide = (n) => { const g = all[n].geometry; if (!g.boundingSphere) g.computeBoundingSphere(); return g.boundingSphere.radius; };
  const drift = (name, size, room, [c, R]) => {
    for (let i = 0; i < 80; i++) {
      const d = R * Math.sqrt(r.next()), a = r.range(0, 6.28), at = V([c[0] + Math.cos(a) * d * 1.15, c[1] + r.range(-0.62, 0.62) * R, c[2] + Math.sin(a) * d]), rad = wide(name) * size * 0.8;
      if (kept.some((o) => o.at.distanceTo(at) < o.rad + rad + room) || way.some((p) => p.distanceTo(at) < rad + 17)) continue;
      kept.push({ at, rad }); place.add(name, at.toArray(), { turn: [r.range(0, 6.28), r.range(0, 6.28), r.range(0, 6.28)], size, tint: r.pick(PAINT) }); return;
    }
  };
  const torches = [], ships = [], movers = [], lights = [], root = new THREE.Group(), material = scrapMaterial();
  const keep = (at, rad) => kept.push({ at: V(at), rad });
  const lamp = (at, power = 3, colour = 0xe8f0ff, reach = 110) => { place.lamp(at, colour, power, reach); const f = flare(9, colour, 2.4); f.position.set(...at); lights.push(f); };
  const work = (at, from, seed, role = 'reaver', scale = 2.7) => { const p = V(at), s = rogue(role, seed, scale); s.position.set(...from); s.quaternion.copy(look(s.position, p)); ships.push(s); torches.push(torch(p, s.position.clone().sub(p).normalize().multiplyScalar(0.6), seed, 1.5)); place.lamp(at, 0x9fd0ff, 4, 130); };
  // Cutting a flank, two of them, a lamp hung by it.
  place.add('flank', [165, 10, -150], { turn: [0.15, -0.5, 0.25], size: 1.2, tint: 0xe6e6e0 }); keep([200, 10, -150], 150); work([226, 8, -84], [186, 28, -40], 3); work([203, -46, -128], [160, -52, -96], 8); lamp([150, 70, -150]);
  // Welding plates on to a bow.
  place.add('bow', [-205, 6, 250], { turn: [0.2, 2.3, -0.15], size: 1.05, tint: 0x234a86 }); keep([-205, 6, 250], 130); place.add('plate', [-120, 28, 268], { turn: [0.15, 1.25, 0.1], size: 1.25, tint: 0xb8332e }); work([-128, 44, 288], [-92, 60, 322], 5); lamp([-150, 84, 230]);
  // The one half stripped, a crane arm on its back, plates on the hook, lamps along it.
  const hulk = V([-262, -64, -790]), H = 0.44, on = (x, y, z) => V([x, y, z]).multiplyScalar(H).applyEuler(new THREE.Euler(0.06, 0.32, 0.16, 'YXZ')).add(hulk);
  place.add('half', hulk.toArray(), { turn: [0.06, 0.32, 0.16], size: H, tint: 0x2f8f7c }); keep(hulk.toArray(), 215);
  const beam = (a, b, size = 1) => { const q = look(b, a), n = Math.round(a.distanceTo(b) / (40 * size)); for (let i = 0; i < n; i++) place.add('truss', a.clone().lerp(b, i / n).toArray(), { quat: q, size, tint: 0xe0b428 }); };
  const foot = on(0, 120, 150), head = foot.clone().add(V([10, 150, 0])), tip = head.clone().add(V([128, 14, 42])); beam(foot, head, 0.9); beam(head.clone().lerp(tip, -0.25), tip, 0.9); place.add('cargo', head.clone().lerp(tip, -0.28).toArray(), { size: 1.1, tint: 0x234a86 });
  place.add('winch', head.toArray(), { size: 1, tint: 0xe0b428 }); place.add('magnet', [tip.x, tip.y - 62, tip.z], { size: 1 }); place.add('plate', [tip.x, tip.y - 78, tip.z], { turn: [1.5, 0.4, 0.15], size: 1.5, tint: 0xe6e6e0 });
  const rope = (a, b, r_ = 0.45) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r_, r_, 1, 6), new THREE.MeshStandardMaterial({ color: 0xaab4bc, roughness: 0.6 })); m.position.copy(a).lerp(b, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); m.scale.y = a.distanceTo(b); return m; };
  root.add(rope(tip, V([tip.x, tip.y - 58, tip.z]))); keep(tip.toArray(), 60);
  for (const [x, y, z] of [[-60, 200, -260], [70, 150, -120], [80, 150, 60], [0, 150, 240]]) lamp(on(x, y, z).toArray(), 3.4); lamp([tip.x, tip.y + 8, tip.z], 3.4);
  work(on(104, 150, -200).toArray(), on(210, 200, -230).toArray(), 11); work(on(96, 120, 90).toArray(), on(215, 120, 120).toArray(), 13, 'strafer', 2.4);
  // A few pieces near the way in, set where a pilot sees what they are, and the open room's own.
  for (const [name, at, turn, size, tint] of [['engines', [215, 84, 300], [0.3, 2.5, 0.5], 1.6, 0x6fa6cc], ['tank', [-74, -58, 420], [0.5, 0.8, 0.9], 1.5, 0xb8332e], ['slice', [330, -70, -560], [0.25, 0.95, 0.35], 1.1, 0x6fa6cc], ['tanker', [420, 190, -60], [0.4, 0.8, 0.3], 1.1, 0xc3cacf], ['cage', [-420, -150, 160], [0.8, 0.3, 0.5], 1.1, 0xe6e6e0], ['vigil', [560, -60, -900], [0.2, 2.2, 0.4], 1.2, 0xc3cacf], ['train', [-420, 240, -1050], [0.3, 1.2, -0.3], 1.2, 0xc3cacf], ['tank', [-640, -120, -900], [0.7, 0.1, 0.4], 2.2, 0xe6e6e0], ['bombard', [260, -190, 60], [0.3, 1.9, 0.6], 1, 0xc3cacf], ['bow', [720, 120, -420], [0.5, 0.4, 0.9], 1.1, 0xb8332e], ['girder', [390, 40, 260], [0.3, 0.6, 0.8], 1.9, 0xb8332e], ['slice', [-760, -40, -1300], [0.2, 0.4, 0.8], 1.3, 0xe6e6e0]]) { place.add(name, at, { turn, size, tint }); keep(at, wide(name) * size); }
  for (const d of DRIFTS) { for (let i = 0; i < 13; i++) drift(LARGE[i % LARGE.length], r.range(0.72, 1.05), 6, d); for (let i = 0; i < 30; i++) drift(MIDDLE[i % MIDDLE.length], r.range(1.2, 2.1), 5, d); }
  work([DRIFTS[1][0][0] + 130, 60, -160], [DRIFTS[1][0][0] + 170, 84, -120], 17);
  const field = createField(place, [-1000, -480, -1800], [1000, 520, 760], 16), built = place.build(material);
  // Two of them hauling a ring of hull on lines, all three under way.
  const haul = createPlace(); haul.add('slice', [0, 0, 0], { turn: [0.2, 1.3, 0.12], size: 0.78, tint: 0xb8332e });
  const towed = haul.build(material), train = new THREE.Group(); train.add(towed.group);
  for (const [k, z] of [-34, 38].entries()) { const s = rogue('gunboat', 20 + k, 2.3); s.position.set(158 + k * 14, 14 - k * 18, z * 0.8); s.quaternion.copy(look(s.position, s.position.clone().add(V([100, 0, -z * 0.1])))); train.add(s, rope(V([52, 26 - k * 46, z]), s.position.clone().add(V([-11, 0, 0])))); const f = flare(12, 0xffb060, 1.6); f.position.copy(s.position).add(V([-14, 0, 0])); train.add(f); }
  train.quaternion.setFromEuler(new THREE.Euler(0, 0.3, 0.05)); movers.push((t) => { train.position.set(-250 + t * 15, 118 + t * 0.6, -480 - t * 4); });
  root.add(built.group, train, ...ships, ...lights, ...torches.map((t) => t.group));
  return { root, built, also: [towed], field, torches, movers };
}
