// The Breaking Shore: ships run aground in rows on a flat shore, taken apart where they lie, and lived in meanwhile.
// Along the shore is z; the sea is to +x. A ship lies with its bow inland, but for the nave, which has swung round.
import * as THREE from 'three';
import { createRng } from '../../../src/core/rng.js';
import { AMBER, COLD, SHIP, TORCH, WARM, wallAt } from './shapes.js';
import { createField, createPlace, ground, scrapMaterial, smoke } from './look.js';
import { torch } from './ships.js';

const SHEET = [0x7c776c, 0x59646e, 0x8a5f3c, 0x9a8f78, 0x4d5860, 0x7b4632, 0x67705a, 0x86796a], CLOTH = [0x9c4a22, 0x2f5f66, 0xb08a4a, 0x7a7468, 0x8c3226, 0xa49a84];
/** Each ship: which it is, [x, z], how it is turned from bow inland, its size and lean. */
export const HULLS = [
  { of: 'half', at: [-40, 1500], yaw: 0.12, size: 0.86, lean: 0.05 }, { of: 'whole', at: [-90, 1130], yaw: -0.1, size: 0.95, lean: -0.05 }, { of: 'half', at: [-115, 700], yaw: 0.06, size: 0.9, lean: -0.03 },
  { of: 'nave', at: [40, -40], yaw: -Math.PI / 2, size: 1, lean: 0 },
  { of: 'whole', at: [-150, -720], yaw: 0.16, size: 0.82, lean: 0.06 }, { of: 'ribs', at: [-20, -1130], yaw: -0.08, size: 1.02, lean: 0.03 }, { of: 'half', at: [-80, -1560], yaw: 0.1, size: 0.88, lean: 0.04 }, { of: 'whole', at: [-60, -2010], yaw: -0.14, size: 0.95, lean: -0.05 }, { of: 'ribs', at: [-160, -2420], yaw: 0.05, size: 0.9, lean: 0 },
  { of: 'whole', at: [-930, 500], yaw: 0.9, size: 0.8, lean: 0.04 }, { of: 'ribs', at: [-1010, -420], yaw: 1.2, size: 0.85, lean: -0.04 }, { of: 'half', at: [-980, -1500], yaw: 0.7, size: 0.8, lean: 0 },
];
const n2 = (x, z) => { const h = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); }, i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; };
const SLAG = [[-470, 60, 120, 1], [-520, -930, 130, 1], [-430, 930, 110, 1], [210, 330, 34, 0.7], [-560, 1330, 120, 0.9], [-540, -1780, 130, 1], [-250, -480, 60, 0.9], [-660, -330, 100, 0.8], [-250, 440, 55, 0.9], [-1250, 40, 150, 0.8], [120, -930, 40, 0.8], [-270, -1340, 60, 0.9]];
export function heightAt(x, z) {
  const inland = Math.max(0, -x - 520), base = x > 250 ? -(x - 250) * 0.05 : (250 - x) * 0.022;
  let h = base + (n2(x * 0.006, z * 0.006) - 0.45) * 7 + (n2(x * 0.03, z * 0.03) - 0.5) * 2.2 + Math.min(1, inland / 500) * (n2(x * 0.0035 + 9, z * 0.0035) * 130 + n2(x * 0.012, z * 0.012) * 26);
  for (const [a, b, r, k] of SLAG) { const d = Math.hypot(x - a, z - b) / r; if (d < 1.15 && r > 90) h += k * 34 * Math.max(0, 1 - d * d) ** 1.3 * (0.8 + 0.4 * n2(x * 0.05, z * 0.05)); }
  return h;
}

export function buildShore() {
  const place = createPlace(), r = createRng(77), torches = [], stacks = [], v = new THREE.Vector3();
  const mount = ({ at: [x, z], yaw, size, lean }) => new THREE.Matrix4().compose(new THREE.Vector3(x, heightAt(x, z) - 7, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2 + yaw, lean, 'YXZ')), new THREE.Vector3(size, size, size));
  const HOMES = ['stack', 'fuselage', 'tower', 'terrace', 'spire', 'stack', 'terrace', 'forge'], home = (name, at, face, size, dark = false) => place.add(name, at, { turn: [0, face, 0], size, tint: r.pick(r.chance(0.22) ? CLOTH : SHEET), dark });
  for (const hull of HULLS) {
    const m = mount(hull), yaw = Math.PI / 2 + hull.yaw, near = hull.at[0] > -500;
    place.add(hull.of, [hull.at[0], heightAt(...hull.at) - 7, hull.at[1]], { turn: [0, yaw, hull.lean], size: hull.size, tint: r.pick([0x7d7a74, 0x5c6670, 0x8f8878, 0x6d5a4a]) });
    // On its ledges, their backs to its walls.
    if (hull.of === 'nave' || hull.of === 'half') for (const [share, odds] of hull.of === 'nave' ? [[0.012, 0.8], [0.3, 0.95], [0.52, 0.72]] : [[0.2, 0.55], [0.44, 0.6], [0.66, 0.35]]) for (const side of [1, -1]) for (let z = -0.36; z < 0.38; z += 0.052) {
      if (!r.chance(odds) || (hull.of === 'nave' && side > 0 && Math.abs(z + 0.13) < 0.15)) continue;
      const [x, y, zz] = wallAt(Math.max(0.05, share), z + r.range(-0.008, 0.008), side), size = r.range(0.92, 1.16);
      v.set(x - side * (share < 0.1 ? 4 : 7), share < 0.1 ? 11 : y + 2, zz).applyMatrix4(m);
      home(r.pick(share < 0.1 ? HOMES : HOMES.slice(0, 5)), v.toArray(), yaw - side * Math.PI / 2 + r.range(-0.12, 0.12), size * hull.size);
    }
    // And along its foot, outside.
    if (near) for (const side of [1, -1]) for (let z = -0.44; z < 0.1; z += 0.058) {
      if (!r.chance(hull.of === 'nave' ? 0.62 : 0.5)) continue;
      v.set(side * (SHIP.wide / 2 + r.range(3, 16)), 0, z * SHIP.long).applyMatrix4(m); const y = heightAt(v.x, v.z); if (y < 1.5) continue;
      home(r.pick(HOMES), [v.x, y - 1, v.z], yaw + side * Math.PI / 2 + r.range(-0.25, 0.25), r.range(0.85, 1.3));
    }
    // Torches at its cut edges.
    if (near) for (let i = 0; i < 3; i++) { const side = r.pick([1, -1]), [x, y, z] = wallAt(r.range(0.35, 0.8), r.range(-0.3, 0.3), side); v.set(x, y, z).applyMatrix4(m); torches.push(torch(v.clone(), new THREE.Vector3(side * 0.4, 0.3, 0.2), torches.length + 1, 1.5)); place.lamp(v.toArray(), TORCH, 3, 80); }
  }
  // Between them: huts in huddles, heaps of what was cut off, lamps on posts.
  for (const [cx, cz, n] of [[-330, 930, 12], [-340, 440, 14], [-420, -440, 14], [-360, -930, 14], [-390, -1340, 12], [-420, 1330, 10], [-640, 120, 9], [-650, -760, 9], [-640, 700, 8]]) for (let i = 0; i < n; i++) { const a = i * 2.4 + r.range(-0.3, 0.3), d = 26 * Math.sqrt(i + 0.6), x = cx + Math.cos(a) * d * 1.25, z = cz + Math.sin(a) * d * 0.72; home(r.pick(HOMES), [x, heightAt(x, z) - 1, z], r.pick([0, 1.57, 3.14, 4.71]) + r.range(-0.3, 0.3), r.range(0.85, 1.35), i % 3 === 2); }
  for (const [cx, cz, kind] of [[120, 930, 'plate'], [60, 440, 'tank'], [190, -420, 'plate'], [150, -900, 'engines'], [110, -1350, 'girder'], [-240, 1330, 'cargo'], [230, 220, 'girder'], [-180, 470, 'pipes']]) for (let i = 0; i < 11; i++) { const a = i * 2.4, d = 15 * Math.sqrt(i), x = cx + Math.cos(a) * d * 1.3, z = cz + Math.sin(a) * d; place.add(i % 4 === 3 ? r.pick(['plate', 'girder', 'cable']) : kind, [x, heightAt(x, z) + r.range(1, 7) * (i < 5 ? 2 : 1), z], { turn: [r.range(-0.5, 0.5) + (kind === 'plate' ? 1.57 : 0), r.range(0, 6.2), r.range(-0.35, 0.35)], size: r.range(0.9, 1.5), tint: r.pick(SHEET) }); }
  for (let z = 1650; z > -1900; z -= 128) for (const x of [r.range(-190, -120), r.range(120, 200)]) { if (HULLS.some((h) => Math.abs(h.at[1] - z) < 130 && h.of !== 'nave')) continue; const y = heightAt(x, z); if (y < 0.5) continue; place.add('lamp', [x, y, z], { turn: [0, r.range(0, 6), 0] }); place.lamp([x, y + 42, z], r.chance(0.4) ? COLD : WARM, 3, 120); }
  // Chimneys behind, winches with a chain to a bow, and cranes over the ships being cut.
  for (const [x, z] of [[-560, 250], [-600, 190], [-530, -520], [-590, -590], [-560, 1010], [-620, 1080], [-570, -1190], [-640, -1240], [-760, -100], [-700, 520], [-540, -1650], [-800, 1500]]) { const y = heightAt(x, z) - 4, size = r.range(1.6, 2.6); place.add('chimney', [x, y, z], { size: [size, size, size], tint: r.pick([0x8a3f28, 0x8f8878, 0x6a6f74]) }); stacks.push([x, y + 78 * size, z, size]); place.lamp([x, y + 76 * size, z], AMBER, 2.4, 90); }
  const chain = (a, b, sag, size = 1.5) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), n = Math.round(A.distanceTo(B) / (8.4 * size)), at = (t) => A.clone().lerp(B, t).add(new THREE.Vector3(0, -sag * 4 * t * (1 - t), 0)); for (let i = 0; i < n; i++) { const p = at((i + 0.5) / n), d = at((i + 1) / n).sub(at(i / n)).normalize(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), (i % 2) * 1.57)); place.add('link', p.toArray(), { quat: q, size }); } };
  for (const hull of HULLS.slice(0, 9)) { if (hull.of === 'nave') continue; const m = mount(hull); v.set(0, 60, -430).applyMatrix4(m); const x = v.x - 190, z = v.z + r.range(-50, 50), y = heightAt(x, z); place.add('winch', [x, y, z], { turn: [0, Math.PI / 2, 0], size: 1.5, tint: 0xa8842c }); chain(v.toArray(), [x + 6, y + 26, z], 18); }
  const cranes = [];
  for (const [x, z, high, yaw, load] of [[-250, 505, 6, 2.6, 'plate'], [-140, -430, 6, 2.0, 'slice'], [240, -900, 5, -2.2, 'plate'], [-330, 1310, 6, 0.6, 'plate'], [-300, -1330, 6, 1.25, 'engines']]) {
    const y = heightAt(x, z) - 3, size = 1.5, top = y + 40 * size * high * 0.7, tint = 0xb58c2a;
    for (let i = 0; i < high * 0.7; i++) place.add('truss', [x, y + i * 40 * size, z], { turn: [-Math.PI / 2, 0, 0], size, tint });
    const out = new THREE.Vector3(Math.sin(yaw), 0.14, Math.cos(yaw)).normalize(), q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(out, new THREE.Vector3(), new THREE.Vector3(0, 1, 0)));
    for (let i = -1; i < 4; i++) place.add('truss', new THREE.Vector3(x, top + 40 * size * 0.3, z).addScaledVector(out, i * 40 * size).toArray(), { quat: q, size, tint });
    place.add('cargo', [x - out.x * 58, top + 4, z - out.z * 58], { turn: [0, yaw, 0], size: 1.6, tint: 0x5a4a3c });
    const tip = new THREE.Vector3(x, top + 18, z).addScaledVector(out, 214), hang = Math.min(150, tip.y - 90); chain(tip.toArray(), [tip.x, tip.y - hang, tip.z], 0, 1); place.add('magnet', [tip.x, tip.y - hang - 14, tip.z], { size: 1.3 });
    place.add(load, [tip.x, tip.y - hang - (load === 'plate' ? 30 : 42), tip.z], { turn: [load === 'plate' ? 1.5 : 0.2, yaw, 0.2], size: load === 'slice' ? 0.34 : 1.4, tint: 0x7a6656 }); place.lamp([tip.x, tip.y - hang + 12, tip.z], COLD, 3, 110); cranes.push(tip);
  }
  for (const [x, z, s, k] of SLAG) for (let i = 0; i < 3; i++) place.lamp([x + (i - 1) * s * 0.45, heightAt(x, z) + 12, z + ((i * 7) % 3 - 1) * s * 0.3], 0xff8030, 2.8 * k, s * 1.5 + 40);
  const field = createField(place, [-1150, -10, -1900], [520, 330, 1750], 13);
  // Smoke off the chimneys and the slag, and banks of it to come down through.
  const puffs = [];
  for (const [x, y, z, size] of stacks) for (let i = 0; i < 17; i++) puffs.push({ at: [x, y, z], size: 40, spin: r.range(0, 6), thin: 0.6, pale: 0.12, seed: r.next(), move: (s, t) => { const u = (i / 17 + t * 0.011 + (x % 7) / 9) % 1; s.at = [x + 60 * u + 540 * u * u, y + 300 * u ** 0.8, z - 190 * u * u + 18 * Math.sin(u * 9 + i)]; s.size = 26 * size * 0.6 + 230 * u; s.thin = 0.72 * Math.min(1, u * 14) * (1 - u) ** 0.9; s.pale = 0.06 + 0.7 * u; } });
  for (const [x, z, s] of SLAG) for (let i = 0; i < 4; i++) { const y = heightAt(x, z); puffs.push({ at: [x, y, z], size: 40, spin: r.range(0, 6), thin: 0.4, pale: 0.3, seed: r.next(), move: (p, t) => { const u = (i / 4 + t * 0.03) % 1; p.at = [x + 40 * u + (i - 1.5) * s * 0.3, y + 8 + 90 * u, z]; p.size = s * (0.5 + 0.9 * u); p.thin = 0.4 * Math.min(1, u * 6) * (1 - u); } }); }
  for (let i = 0; i < 46; i++) { const at = [r.range(-200, 900), r.range(330, 560), r.range(900, 2700)]; puffs.push({ at, size: r.range(260, 460), spin: r.range(0, 6), thin: r.range(0.35, 0.7), pale: r.range(0.35, 0.85), seed: r.next(), move: (s, t) => { s.at = [at[0] + t * 5, at[1], at[2] - t * 3]; } }); }
  const root = new THREE.Group(), material = scrapMaterial(), built = place.build(material), { land, sea } = ground(heightAt, [-250, -200], 2700, SLAG), haze = smoke(puffs);
  root.add(built.group, land, sea, haze, ...torches.map((t) => t.group));
  return { root, built, field, haze, torches, lamps: place.lamps.length };
}
