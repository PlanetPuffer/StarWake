// The rogues' space: big ships come apart, adrift, and the gangs at work on them. What keeps it from being a mess is
// that nothing lies alone: each great piece stands in line with the others of its own ship, in that ship's one paint, a
// little turned and out of true; small scrap is only at a fresh cut; between the ships is open room to fly fast.
// `full`: 1 a little fuller than the round before, 2 clearly fuller.
import * as THREE from 'three';
import { createRng } from '../../../src/core/rng.js';
import { shapes } from './shapes.js';
import { createField, createPlace, scrapMaterial } from './look.js';
import { cutter, flare, rogue } from './ships.js';

/** Old paints, for the shore's boats: white, navy, red, sea green, sky blue, pale grey, teal, a dull rose. */
export const PAINT = [0xe6e6e0, 0x234a86, 0xb8332e, 0x2f8f7c, 0x6fa6cc, 0xc3cacf, 0x17707e, 0xb86a6e, 0xe6e6e0, 0x2c5590];
const NAVY = 0x234a86, WHITE = 0xe6e6e0, RED = 0xb8332e, GREEN = 0x2f8f7c, SKY = 0x6fa6cc, GREY = 0xc3cacf, YELLOW = 0xe0b428;
const V = (a) => (a.isVector3 ? a.clone() : new THREE.Vector3(...a)), look = (from, to, up = [0.1, 1, 0]) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(from, to, V(up)));
const ease = (u) => u * u * (3 - 2 * u);

/**
 * The ships come apart: from where to where each lies, bow first, its paint, from which fullness it is there, and its
 * pieces: [shape, how far along, out of line x and y, turned x, y and z, size, from which fullness].
 */
const SHIPS = [
  // On your left as you come in: a navy one, sawn through seven times.
  { from: [-440, 84, 270], to: [-262, -16, -800], tint: NAVY, full: 1, parts: [
    ['bow', 0, 0, 0, 0.1, 0.12, -0.12, 1.15, 1], ['slice', 0.2, 16, -14, -0.12, -0.16, 0.2, 1.12, 1], ['cage', 0.36, -22, 6, 0.1, 0.1, 0.12, 1.12, 2], ['slice', 0.54, 10, 22, 0.16, 0.2, -0.2, 1.12, 1], ['flank', 0.74, -26, -16, 0.1, -0.2, 0.3, 1.15, 2], ['engines', 0.98, 0, 0, 0.2, 0.3, 0.2, 3.1, 1]] },
  // Across your way farther on, the thick place: a red one whose rings you can fly through.
  { from: [250, 66, -1640], to: [40, 6, -1010], tint: RED, full: 1, parts: [
    ['bow', 0, 60, 40, 0.2, 0.3, 0.2, 1.2, 1], ['slice', 0.3, 4, 0, -0.05, 0.08, 0.1, 1.3, 1], ['cage', 0.52, -4, -4, 0.06, -0.06, -0.12, 1.3, 1], ['slice', 0.74, 0, 4, 0.05, 0.1, 0.16, 1.26, 2], ['cage', 0.95, 4, -4, -0.06, -0.08, -0.05, 1.3, 2]] },
  // Far left, the second thick place: a white one, lying athwart.
  { from: [-1080, 210, -1250], to: [-480, 40, -1690], tint: WHITE, full: 2, parts: [
    ['bow', 0, 0, 0, 0.2, 0.2, 0.4, 1.25, 2], ['slice', 0.28, 0, 30, 0.2, -0.2, 0.2, 1.2, 2], ['cage', 0.5, 0, -20, -0.1, 0.2, -0.3, 1.2, 2], ['slice', 0.72, 10, 10, 0.1, -0.1, 0.5, 1.2, 2], ['engines', 1, 0, 0, -0.2, 0.2, 0.2, 3.2, 2]] },
  // High on your right, going away from you: a sky blue one.
  { from: [560, 250, -60], to: [1130, 330, -1060], tint: SKY, full: 2, parts: [
    ['engines', 0, 0, -20, 0.3, 2.9, 0.4, 2.9, 2], ['slice', 0.3, 0, 10, 0.12, 0.2, 0.3, 1.15, 2], ['slice', 0.56, 20, -20, -0.2, -0.15, 0.1, 1.15, 2], ['bow', 0.95, 0, 20, 0.1, 3.3, 0.2, 1.2, 2]] },
];
/** One great wreck by itself here and there, middle distance: [shape, where, turned, size, paint, from which fullness]. */
const LONE = [
  ['vigil', [880, -60, -330], [0.2, 2.2, 0.3], 1.35, GREY, 1], ['train', [-900, -120, -420], [0.2, 0.7, -0.3], 1.4, GREY, 2], ['bombard', [860, -190, -1360], [0.3, 1.9, 0.5], 1.3, GREY, 2],
];
/** Whole hulks far off, over the planet's edge: pale with the distance, drawn cheap. */
const FAR = [
  ['whole', [-1500, 330, -3500], [0.14, 1.05, 0.22], 1.1, GREY, 1], ['ribs', [1650, 420, -3300], [-0.2, -0.8, 0.2], 1.25, WHITE, 1], ['half', [640, -330, -3900], [0.16, 1.35, -0.16], 1.2, GREEN, 1],
  ['nave', [-2600, -60, -2500], [0.1, 0.4, 0.3], 1.2, WHITE, 2], ['whole', [2900, 40, -2300], [0.12, -0.5, -0.2], 1.15, RED, 2], ['half', [-330, 760, -4700], [-0.2, 1.7, 0.3], 1.2, SKY, 2],
];

export function buildSpace(full = 2) {
  const place = createPlace(), r = createRng(52), all = shapes(), root = new THREE.Group(), material = scrapMaterial(), thin = scrapMaterial(THREE.DoubleSide), torches = [], ships = [], lights = [], movers = [], pieces = {};
  const half = (n) => { const g = all[n].geometry; g.computeBoundingBox(); return g.boundingBox; };
  const put = (name, at, quat, size, tint) => { const p = { name, at: V(at), quat, size, tint, box: half(name) }; place.add(name, p.at.toArray(), { quat, size, tint }); return p; };
  /** A place on piece `p`: x, y, z each -1 to 1 across the box round it. */
  const on = (p, x, y, z) => { const { min, max } = p.box; return new THREE.Vector3((min.x + max.x) / 2 + (x * (max.x - min.x)) / 2, (min.y + max.y) / 2 + (y * (max.y - min.y)) / 2, (min.z + max.z) / 2 + (z * (max.z - min.z)) / 2).multiplyScalar(p.size).applyQuaternion(p.quat).add(p.at); };
  const lamp = (at, power = 1.6, colour = 0xffc890, reach = 120, seen = 5) => { place.lamp(V(at).toArray(), colour, power, reach); const f = flare(seen, colour, 1.8); f.position.copy(V(at)); lights.push(f); };
  const work = (at, off, seed, role, scale) => { const c = cutter(at, V(off), seed, role, scale); ships.push(c.ship); torches.push(c.torch); movers.push(c.move); place.lamp(at.toArray(), 0xa8d4ff, 2, 120); };
  const scrap = (p, end, n) => { for (let i = 0; i < n; i++) { const a = r.range(0, 6.28), at = on(p, Math.cos(a) * r.range(0.5, 1.15), Math.sin(a) * r.range(0.5, 1.15), end * r.range(1.06, 1.34)); place.add(r.pick(['plate', 'plate', 'girder', 'pipes', 'plate']), at.toArray(), { quat: p.quat.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(r.range(-0.7, 0.7), r.range(-0.7, 0.7), a))), size: r.range(0.5, 0.95), tint: p.tint }); } };

  for (const [no, s] of SHIPS.entries()) {
    if (s.full > full) continue; const a = V(s.from), b = V(s.to), lie = look(b, a), mine = (pieces[no] = {});
    for (const [name, t, x, y, rx, ry, rz, size, from] of s.parts) { if (from > full) continue; const at = a.clone().lerp(b, t).add(V([x, y, 0]).applyQuaternion(lie)), p = put(name, at, lie.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz))), size, s.tint); (mine[name] ??= []).push(p); if (/slice|bow/.test(name)) scrap(p, 1, full === 2 ? 5 : 3); }
  }
  for (const [name, at, turn, size, tint, from] of [...LONE, ...FAR]) if (from <= full) place.add(name, at, { turn, size, tint });
  const navy = pieces[0], red = pieces[1], white = pieces[2], blue = pieces[3];
  // The gangs: on the navy ship's bow and rings, on the red one's, and on the white one far off.
  work(on(navy.bow[0], -0.86, 0.62, 0.97), [58, 22, 30], 3); work(on(navy.bow[0], -0.94, -0.1, 0.97), [62, -14, 16], 4, 'strafer', 2.4); work(on(navy.slice[0], -0.9, 0.42, 0.97), [52, 18, 14], 8); lamp(on(navy.bow[0], -0.7, 0.95, 0.9)); lamp(on(navy.slice[0], -0.3, 1, 0.8));
  work(on(navy.slice[1], -0.9, 0.55, -0.96), [44, 30, 34], 5, 'strafer', 2.4); lamp(on(navy.slice[1], -0.5, -0.3, 0.4), 2, 0xffc890, 150);
  work(on(red.slice[0], -0.95, 0.2, -0.95), [-40, 16, 30], 12); work(on(red.cage[0], 0.86, 0.5, 0.2), [-46, -8, 14], 14, 'strafer', 2.4); lamp(on(red.slice[0], 0, 0.86, 0.6), 2.4, 0xffc890, 170); lamp(on(red.slice[0], 0.7, -0.6, -0.7), 2, 0xffc890, 130);
  if (full === 2) { work(on(red.slice[1], 0.8, 0.86, -0.9), [10, 46, -30], 17); lamp(on(red.slice[1], -0.8, 0.5, 0.6), 2.4, 0xffc890, 170); work(on(white.slice[1], 0.9, 0.3, 0.95), [50, 20, 40], 19); lamp(on(white.slice[0], 0.5, 0.9, 0.9), 2.4, 0xffc890, 160, 9); lamp(on(white.bow[0], 0.5, 0.9, 0.9), 2.4, 0xffc890, 160, 9); }

  if (full === 2) { work(on(blue.slice[0], 0.9, 0.5, -0.95), [-46, 24, 30], 23); lamp(on(blue.slice[0], -0.4, 0.95, 0.8), 2.4, 0xffc890, 160, 8); lamp(on(blue.slice[1], 0.8, -0.2, 0.9), 2.2, 0xffc890, 150, 8); }

  // The great one on your right, half stripped: a crane on its back lifts its plates off and lowers them to a hauler beside it.
  const H = 0.62, lie = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.06, -0.5, 0.1, 'YXZ')), hulk = put('half', [440, -110, -560], lie, H, GREEN), at = (x, y, z) => new THREE.Vector3(x, y, z).multiplyScalar(H).applyQuaternion(lie).add(hulk.at);
  const beam = (a, b, size = 1) => { const q = look(b, a), n = Math.round(a.distanceTo(b) / (40 * size)); for (let i = 0; i < n; i++) place.add('truss', a.clone().lerp(b, i / n).toArray(), { quat: q, size, tint: YELLOW }); };
  const foot = at(-40, 100, 130), head = foot.clone().add(V([0, 150, 0])), tip = head.clone().add(V([-170, 12, 60])); beam(foot, head); beam(head.clone().lerp(tip, -0.25), tip); place.add('cargo', head.clone().lerp(tip, -0.28).toArray(), { size: 1.3, tint: NAVY }); place.add('winch', head.toArray(), { size: 1.1, tint: YELLOW });
  const cord = new THREE.MeshStandardMaterial({ color: 0xaab4bc, roughness: 0.6 }), rope = (a, b, r_ = 0.45) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r_, r_, 1, 6), cord); m.position.copy(a).lerp(b, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); m.scale.y = a.distanceTo(b); return m; };
  lamp(tip.clone().add(V([0, 6, 0])), 2.4, 0xe8f0ff, 150, 8); lamp(at(-60, 150, -260), 2.2, 0xffc890, 150, 8); lamp(at(-80, 60, 40), 2.2, 0xffc890, 150); if (full === 2) lamp(at(-60, 150, 300), 2.2, 0xffc890, 150, 8);
  work(at(-100, 95, -170), [-44, 26, 24], 11); if (full === 2) work(at(-60, 150, -330), [-20, 40, 34], 13, 'strafer', 2.4);
  const hauler = rogue('freighter', 6, 17); hauler.position.set(tip.x + 6, tip.y - 205, tip.z + 10); hauler.quaternion.setFromEuler(new THREE.Euler(0.02, 2.75, 0.03)); ships.push(hauler); lamp(hauler.position.clone().add(V([0, 34, 0])), 2, 0xffc890, 110);

  const field = createField(place, [-1200, -480, -1900], [1340, 520, 760], 16), built = place.build(material, thin), also = [];
  // What moves, each a small place of its own: the plate on the crane's hook, the tug's ring of hull, the plates carried over.
  const loose = (list) => { const p = createPlace(); for (const [name, where, o] of list) p.add(name, where, o); const b = p.build(material, thin); also.push(b); return b.group; };
  const hook = loose([['magnet', [0, 0, 0], {}], ['plate', [0, -16, 0], { turn: [1.5, 0.4, 0.1], size: 1.5, tint: GREEN }]]), line = rope(tip, tip.clone().add(V([0, -1, 0]))); root.add(hook, line);
  movers.push((t) => { const down = 62 + 62 * (0.5 - 0.5 * Math.cos(t * 0.42)); hook.position.set(tip.x, tip.y - down, tip.z); line.position.set(tip.x, tip.y - down / 2 + 4, tip.z); line.scale.y = down - 8; });
  // Two of them hauling a ring of hull on lines across the way, all three under way.
  const train = new THREE.Group(); train.add(loose([['slice', [0, 0, 0], { turn: [0.2, 1.3, 0.12], size: 0.78, tint: WHITE }]]));
  for (const [k, z] of [-34, 38].entries()) { const s = rogue('gunboat', 20 + k, 2.7); s.position.set(158 + k * 14, 14 - k * 18, z * 0.8); s.quaternion.copy(look(s.position, s.position.clone().add(V([100, 0, -z * 0.1])))); train.add(s, rope(V([52, 26 - k * 46, z]), s.position.clone().add(V([-11, 0, 0])))); const f = flare(12, 0xffb060, 1.6); f.position.copy(s.position).add(V([-14, 0, 0])); train.add(f); }
  train.quaternion.setFromEuler(new THREE.Euler(0, 0.2, 0.05)); root.add(train); movers.push((t) => { train.position.set(-210 + t * 15, 150 + t * 0.6, -840 - t * 3); });
  // Carriers with a plate under them, from the navy ship over to the hauler and back for the next.
  const carry = (from, to, seed, off) => {
    const g = new THREE.Group(), s = rogue('reaver', seed, 2.7), plate = loose([['plate', [0, -11, 0], { turn: [1.45, 0, 0.1], size: 0.75, tint: NAVY }]]), A = V(from), B = V(to), last = new THREE.Quaternion(), p = new THREE.Vector3(), q = new THREE.Vector3(), mid = A.clone().lerp(B, 0.5).add(V([0, 70, 60])), f = flare(8, 0xffa050, 1.4); f.position.set(0, 0, 9); g.add(s, plate, f); root.add(g);
    const where = (u, out) => out.copy(A).multiplyScalar((1 - u) ** 2).addScaledVector(mid, 2 * u * (1 - u)).addScaledVector(B, u * u);
    movers.push((t) => { const c = (t / 26 + off) % 1, there = c < 0.5, u = ease(Math.min(1, (there ? c : c - 0.5) / 0.44)), k = there ? u : 1 - u; where(k, p); where(Math.max(0, Math.min(1, k + (there ? 0.03 : -0.03))), q); if (p.distanceTo(q) > 0.5) last.copy(look(p, q, [0, 1, 0])); g.position.copy(p); g.quaternion.copy(last); plate.visible = there; });
  };
  const hold = hauler.position.clone().add(V([-14, 30, 20])); carry(on(navy.slice[0], -1.25, 0.4, 0.4), hold, 31, 0.12); if (full === 2) { carry(on(navy.slice[1], -1.25, 0.5, 0.4), hold.clone().add(V([10, 8, -30])), 33, 0.55); carry(on(red.cage[0], -1.2, 0.4, 0), hold.clone().add(V([0, 16, -50])), 35, 0.8); }
  root.add(built.group, ...ships, ...lights, ...torches.map((t) => t.group));
  return { root, built, also, field, torches, movers };
}
