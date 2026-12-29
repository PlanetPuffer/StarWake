// The Breaking Shore: ships run aground in rows on a flat shore, taken apart where they lie, and lived in meanwhile.
// Along the shore is z; the sea is to +x. A ship lies with its bow inland, but for the nave, which has swung round.
import * as THREE from 'three';
import { createRng } from '../../../src/core/rng.js';
import { AMBER, COLD, SHIP, TORCH, WARM, wallAt } from './shapes.js';
import { createField, createPlace, ground, scrapMaterial, smoke } from './look.js';
import { cutter, torch } from './ships.js';
import { PAINT } from './space.js';

const SHEET = [0xe0e2de, 0x2f7fb0, 0xc0483a, 0xe8e6e0, 0x2f9a88, 0xa4b8c4, 0x2c5fa8, 0xcc7a86];
/** Each ship: which it is, [x, z], how it is turned from bow inland, its size and lean. */
export const HULLS = [
  { of: 'half', at: [-40, 1500], yaw: 0.12, size: 0.86, lean: 0.05 }, { of: 'whole', at: [-90, 1130], yaw: -0.1, size: 0.95, lean: -0.05 }, { of: 'half', at: [-115, 700], yaw: 0.06, size: 0.9, lean: -0.03 },
  { of: 'nave', at: [40, -40], yaw: -Math.PI / 2, size: 1, lean: 0 },
  { of: 'whole', at: [-150, -720], yaw: 0.16, size: 0.82, lean: 0.06 }, { of: 'ribs', at: [-20, -1130], yaw: -0.08, size: 1.02, lean: 0.03 }, { of: 'half', at: [-80, -1560], yaw: 0.1, size: 0.88, lean: 0.04 }, { of: 'whole', at: [-60, -2010], yaw: -0.14, size: 0.95, lean: -0.05 }, { of: 'ribs', at: [-160, -2420], yaw: 0.05, size: 0.9, lean: 0 },
  { of: 'whole', at: [-70, -2860], yaw: 0.1, size: 0.95, lean: 0.03 }, { of: 'half', at: [40, -3330], yaw: -0.1, size: 0.9, lean: -0.05 }, { of: 'whole', at: [180, -3830], yaw: 0.06, size: 1, lean: 0.04 }, { of: 'ribs', at: [-130, 1960], yaw: -0.05, size: 0.92, lean: 0.03 }, { of: 'whole', at: [-60, 2430], yaw: 0.08, size: 0.95, lean: 0.05 },
  { of: 'whole', at: [-930, 500], yaw: 0.9, size: 0.8, lean: 0.04 }, { of: 'ribs', at: [-1010, -420], yaw: 1.2, size: 0.85, lean: -0.04 }, { of: 'half', at: [-980, -1500], yaw: 0.7, size: 0.8, lean: 0 },
];
const n2 = (x, z) => { const h = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); }, i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; };
/** Each hull's old paint, in their order. */
const HULL = [0x234a86, 0xe8e8e4, 0xb02f2a, 0xccd0ce, 0x2f8f7c, 0xe8e8e4, 0x6fa6cc, 0xb02f2a, 0x234a86, 0xe8e8e4, 0x2f8f7c, 0x234a86, 0xe8e8e4, 0xb02f2a, 0x6fa6cc, 0xc3cacf, 0xb86a6e];
const SLAG = [[-470, 60, 74, 1], [-520, -930, 81, 1], [-430, 930, 68, 1], [210, 330, 34, 0.7], [-560, 1330, 74, 0.9], [-540, -1780, 81, 1], [-250, -480, 60, 0.9], [-660, -330, 62, 0.8], [-250, 440, 55, 0.9], [-1250, 40, 93, 0.8], [120, -930, 40, 0.8], [-270, -1340, 60, 0.9]];
export function heightAt(x_, z) {
  const far = Math.max(0, Math.abs(z + 200) - 2500), x = x_ - 1500 * Math.min(1.6, far / 4200) ** 1.5, inland = Math.max(0, -x - 520), base = x > 250 ? -(x - 250) * 0.05 : (250 - x) * 0.022; // the shore a wide bay, its ends coming round
  let h = base + (n2(x * 0.006, z * 0.006) - 0.45) * 7 + (n2(x * 0.03, z * 0.03) - 0.5) * 2.2 + Math.min(1, inland / 500) * (n2(x * 0.0035 + 9, z * 0.0035) * 130 + n2(x * 0.012, z * 0.012) * 26) + Math.min(1, Math.max(0, inland - 900) / 4200) ** 1.4 * (n2(x * 0.0009 + 3, z * 0.0009) * 1500 + n2(x * 0.0031, z * 0.0031 + 7) * 420);
  for (const [a, b, r, k] of SLAG) { const d = Math.hypot(x - a, z - b) / r; if (d < 1.15 && r > 50) h += k * 24 * Math.max(0, 1 - d * d) ** 1.3 * (0.8 + 0.4 * n2(x * 0.05, z * 0.05)); }
  return h;
}

export function buildShore() {
  const place = createPlace(), r = createRng(77), torches = [], stacks = [], v = new THREE.Vector3();
  const mount = ({ at: [x, z], yaw, size, lean }) => new THREE.Matrix4().compose(new THREE.Vector3(x, heightAt(x, z) - 7, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2 + yaw, lean, 'YXZ')), new THREE.Vector3(size, size, size));
  const HOMES = ['stack', 'fuselage', 'tower', 'terrace', 'spire', 'stack', 'terrace', 'forge'], home = (name, at, face, size, dark = false) => place.add(name, at, { turn: [0, face, 0], size, tint: r.pick(SHEET), dark });
  for (const [no, hull] of HULLS.entries()) {
    const m = mount(hull), yaw = Math.PI / 2 + hull.yaw, near = hull.at[0] > -500 && Math.abs(hull.at[1] + 400) < 2100;
    place.add(hull.of, [hull.at[0], heightAt(...hull.at) - 7, hull.at[1]], { turn: [0, yaw, hull.lean], size: hull.size, tint: HULL[no] });
    // On its ledges, their backs to its walls.
    if (hull.of === 'nave' || hull.of === 'half') for (const [share, odds] of hull.of === 'nave' ? [[0.012, 0.8], [0.3, 0.95], [0.52, 0.72]] : [[0.2, 0.55], [0.44, 0.6], [0.66, 0.35]]) for (const side of [1, -1]) for (let z = -0.36; z < 0.38; z += 0.052) {
      if (!r.chance(odds) || (hull.of === 'nave' && side > 0 && Math.abs(z + 0.13) < 0.15)) continue;
      const [x, y, zz] = wallAt(Math.max(0.05, share), z + r.range(-0.008, 0.008), side), size = r.range(0.92, 1.16);
      v.set(x - side * (share < 0.1 ? 4 : 7), share < 0.1 ? 11 : y + 2, zz).applyMatrix4(m);
      home(r.pick(share < 0.1 ? HOMES : HOMES.slice(0, 5)), v.toArray(), yaw - side * Math.PI / 2 + r.range(-0.12, 0.12), size * hull.size);
    }
    // Flags slung across it from wall to wall, and washing along its ledges.
    if (hull.of === 'nave') for (let z = -0.33; z < 0.37; z += 0.062) { if (Math.abs(z + 0.13) < 0.12) continue; const y = r.range(134, 166), a = r.range(-0.25, 0.25); v.set(0, y, z * SHIP.long).applyMatrix4(m); place.add('bunting', v.toArray(), { turn: [0, yaw + a, r.range(-0.08, 0.08)], size: [1.12, 1.5, 1.5] }); }
    if (hull.of === 'nave') for (const side of [1, -1]) for (const share of [0.05, 0.3, 0.52]) for (let z = -0.34; z < 0.36; z += 0.075) { if ((side > 0 && Math.abs(z + 0.13) < 0.15) || !r.chance(0.72)) continue; const [x, y, zz] = wallAt(share, z + 0.03, side); v.set(x - side * (share < 0.1 ? 62 : 34), share < 0.1 ? 12 : y + 3, zz).applyMatrix4(m); place.add(share < 0.1 && r.chance(0.5) ? 'canopy' : 'washing', v.toArray(), { turn: [0, yaw + Math.PI / 2 + r.range(-0.15, 0.15), 0], size: r.range(0.8, 1.1) }); }
    // And along its foot, outside.
    if (near) for (const side of [1, -1]) for (let z = -0.44; z < 0.1; z += 0.058) {
      if (!r.chance(hull.of === 'nave' ? 0.62 : 0.5)) continue;
      v.set(side * (SHIP.wide / 2 + r.range(3, 16)), 0, z * SHIP.long).applyMatrix4(m); const y = heightAt(v.x, v.z); if (y < 1.5) continue;
      home(r.pick(HOMES), [v.x, y - 1, v.z], yaw + side * Math.PI / 2 + r.range(-0.25, 0.25), r.range(0.85, 1.3));
      if (r.chance(0.8)) { v.set(side * (SHIP.wide / 2 + r.range(58, 82)), 0, (z + 0.02) * SHIP.long).applyMatrix4(m); const h = heightAt(v.x, v.z); if (h > 1.5) place.add(r.pick(['washing', 'canopy', 'canopy']), [v.x, h, v.z], { turn: [0, r.range(0, 6.2), 0], size: r.range(0.9, 1.4) }); }
    }
    // Torches at its cut edges.
    if (near) for (let i = 0; i < 3; i++) { const side = r.pick([1, -1]), [x, y, z] = wallAt(r.range(0.35, 0.8), r.range(-0.3, 0.3), side); v.set(x, y, z).applyMatrix4(m); torches.push(torch(v.clone(), new THREE.Vector3(side * 0.4, 0.3, 0.2), torches.length + 1, 1.5)); place.lamp(v.toArray(), TORCH, 3, 80); }
  }
  // The gangs' own ships at the great cuts: which hull, how high up its side, how far along, which side, from where.
  const gangs = [], cuts = [[3, 0.72, 0.4, 1, [46, 26, 34]], [3, 0.5, -0.02, 1, [58, 16, -18]], [3, 0.8, -0.44, -1, [-44, 30, -30]], [2, 0.6, 0.34, 1, [30, 34, 44]], [2, 0.7, 0.05, -1, [-26, 40, -34]], [1, 0.72, 0.2, 1, [20, 36, 50]], [0, 0.66, 0.36, -1, [40, 38, -30]], [4, 0.74, 0.12, 1, [46, 30, 30]], [5, 0.6, 0.3, 1, [40, 20, 40]]];
  for (const [i, [no, share, z, side, off]] of cuts.entries()) { const [x, y, zz] = wallAt(share, z, side); v.set(x, y, zz).applyMatrix4(mount(HULLS[no])); const c = cutter(v.clone(), new THREE.Vector3(...off), 40 + i, i % 3 === 1 ? 'strafer' : 'reaver', 2.7); gangs.push(c); place.lamp(v.toArray(), TORCH, 2.4, 100); }
  // Between them: huts in huddles, heaps of what was cut off, lamps on posts.
  for (const [cx, cz, n] of [[-330, 930, 12], [-340, 440, 14], [-420, -440, 14], [-360, -930, 14], [-390, -1340, 12], [-420, 1330, 10], [-640, 120, 9], [-650, -760, 9], [-640, 700, 8]]) for (let i = 0; i < n; i++) { const a = i * 2.4 + r.range(-0.3, 0.3), d = 26 * Math.sqrt(i + 0.6), x = cx + Math.cos(a) * d * 1.25, z = cz + Math.sin(a) * d * 0.72; home(r.pick(HOMES), [x, heightAt(x, z) - 1, z], r.pick([0, 1.57, 3.14, 4.71]) + r.range(-0.3, 0.3), r.range(0.85, 1.35), i % 3 === 2); for (let k = 0; k < 2; k++) { const u = x + r.range(18, 34) * (k ? -1 : 1), w = z + r.range(-26, 26); place.add(r.pick(['washing', 'canopy']), [u, heightAt(u, w), w], { turn: [0, r.range(0, 6.2), 0], size: r.range(0.9, 1.5) }); } }
  // Boats drawn up and out on the water.
  for (let i = 0; i < 46; i++) { const z = r.range(-1900, 1900), out = r.chance(0.6), x = out ? r.range(330, 760) : r.range(205, 262), y = heightAt(x, z); if (HULLS.some((h) => Math.abs(h.at[1] - z) < 135 && x < 430)) continue; place.add('boat', [x, out ? 0.4 : Math.max(0.4, y + 1), z], { turn: [0, out ? r.range(0, 6.2) : 1.57 + r.range(-0.4, 0.4), out ? 0 : 0.16], size: r.range(1, 1.9), tint: r.pick(PAINT) }); }
  for (const [cx, cz, kind] of [[120, 930, 'plate'], [60, 440, 'tank'], [190, -420, 'plate'], [150, -900, 'engines'], [110, -1350, 'girder'], [-240, 1330, 'cargo'], [230, 220, 'girder'], [-180, 470, 'pipes']]) for (let i = 0; i < 11; i++) { const a = i * 2.4, d = 15 * Math.sqrt(i), x = cx + Math.cos(a) * d * 1.3, z = cz + Math.sin(a) * d; place.add(i % 4 === 3 ? r.pick(['plate', 'girder', 'cable']) : kind, [x, heightAt(x, z) + r.range(1, 7) * (i < 5 ? 2 : 1), z], { turn: [r.range(-0.5, 0.5) + (kind === 'plate' ? 1.57 : 0), r.range(0, 6.2), r.range(-0.35, 0.35)], size: r.range(0.9, 1.5), tint: r.pick(SHEET) }); }
  for (let z = 1650; z > -1900; z -= 128) for (const x of [r.range(-190, -120), r.range(120, 200)]) { if (HULLS.some((h) => Math.abs(h.at[1] - z) < 130 && h.of !== 'nave')) continue; const y = heightAt(x, z); if (y < 0.5) continue; place.add('lamp', [x, y, z], { turn: [0, r.range(0, 6), 0] }); place.lamp([x, y + 42, z], r.chance(0.4) ? COLD : WARM, 3, 120); }
  // Chimneys behind, winches with a chain to a bow, and cranes over the ships being cut.
  for (const [x, z] of [[-560, 250], [-600, 190], [-530, -520], [-590, -590], [-560, 1010], [-620, 1080], [-570, -1190], [-640, -1240], [-760, -100], [-700, 520], [-540, -1650], [-800, 1500]]) { const y = heightAt(x, z) - 4, size = r.range(1.6, 2.6); place.add('chimney', [x, y, z], { size: [size, size, size], tint: r.pick([0xa8483c, 0xd8d8d2, 0x8e9aa2]) }); stacks.push([x, y + 78 * size, z, size]); place.lamp([x, y + 76 * size, z], AMBER, 2.4, 90); }
  const chain = (a, b, sag, size = 1.5) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), n = Math.round(A.distanceTo(B) / (8.4 * size)), at = (t) => A.clone().lerp(B, t).add(new THREE.Vector3(0, -sag * 4 * t * (1 - t), 0)); for (let i = 0; i < n; i++) { const p = at((i + 0.5) / n), d = at((i + 1) / n).sub(at(i / n)).normalize(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), (i % 2) * 1.57)); place.add('link', p.toArray(), { quat: q, size }); } };
  for (const hull of HULLS.slice(0, 9)) { if (hull.of === 'nave') continue; const m = mount(hull); v.set(0, 60, -430).applyMatrix4(m); const x = v.x - 190, z = v.z + r.range(-50, 50), y = heightAt(x, z); place.add('winch', [x, y, z], { turn: [0, Math.PI / 2, 0], size: 1.5, tint: 0xd8aa28 }); chain(v.toArray(), [x + 6, y + 26, z], 18); }
  const cranes = [];
  for (const [x, z, high, yaw, load] of [[-250, 505, 6, 2.6, 'plate'], [-140, -430, 6, 2.0, 'slice'], [240, -900, 5, -2.2, 'plate'], [-330, 1310, 6, 0.6, 'plate'], [-300, -1330, 6, 1.25, 'engines']]) {
    const y = heightAt(x, z) - 3, size = 1.5, top = y + 40 * size * high * 0.7, tint = 0xe0b428;
    for (let i = 0; i < high * 0.7; i++) place.add('truss', [x, y + i * 40 * size, z], { turn: [-Math.PI / 2, 0, 0], size, tint });
    const out = new THREE.Vector3(Math.sin(yaw), 0.14, Math.cos(yaw)).normalize(), q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(out, new THREE.Vector3(), new THREE.Vector3(0, 1, 0)));
    for (let i = -1; i < 4; i++) place.add('truss', new THREE.Vector3(x, top + 40 * size * 0.3, z).addScaledVector(out, i * 40 * size).toArray(), { quat: q, size, tint });
    place.add('cargo', [x - out.x * 58, top + 4, z - out.z * 58], { turn: [0, yaw, 0], size: 1.6, tint: 0x35608c });
    const tip = new THREE.Vector3(x, top + 18, z).addScaledVector(out, 214), hang = Math.min(150, tip.y - 90); chain(tip.toArray(), [tip.x, tip.y - hang, tip.z], 0, 1); place.add('magnet', [tip.x, tip.y - hang - 14, tip.z], { size: 1.3 });
    place.add(load, [tip.x, tip.y - hang - (load === 'plate' ? 30 : 42), tip.z], { turn: [load === 'plate' ? 1.5 : 0.2, yaw, 0.2], size: load === 'slice' ? 0.34 : 1.4, tint: 0xe6e6e0 }); place.lamp([tip.x, tip.y - hang + 12, tip.z], COLD, 3, 110); cranes.push(tip);
  }
  for (const [x, z, s, k] of SLAG) for (let i = 0; i < 3; i++) place.lamp([x + (i - 1) * s * 0.45, heightAt(x, z) + 12, z + ((i * 7) % 3 - 1) * s * 0.3], 0xff8030, 2.8 * k, s * 1.5 + 40);
  const field = createField(place, [-1150, -10, -1900], [520, 330, 1750], 13);
  // A thin column off each chimney, leaning with the wind.
  const puffs = [];
  for (const [x, y, z, size] of stacks) for (let i = 0; i < 15; i++) puffs.push({ at: [x, y, z], size: 10, spin: r.range(0, 6), thin: 0.5, pale: 0.5, seed: r.next(), move: (s, t) => { const u = (i / 15 + t * 0.013 + (Math.abs(x) % 7) / 9) % 1; s.at = [x - 30 * u - 130 * u * u, y + 290 * u ** 0.85, z + 170 * u * u + 7 * Math.sin(u * 9 + i)]; s.size = 9 * size + 62 * u; s.thin = 0.62 * Math.min(1, u * 14) * (1 - u) ** 1.2; s.pale = 0.25 + 0.75 * u; } });
  const root = new THREE.Group(), material = scrapMaterial(), built = place.build(material, scrapMaterial(THREE.DoubleSide)), { land, sea } = ground(heightAt, [-250, -200], 2700, SLAG), haze = smoke(puffs);
  torches.push(...gangs.map((c) => c.torch)); root.add(built.group, land, sea, haze, ...gangs.map((c) => c.ship), ...torches.map((t) => t.group));
  return { root, built, field, haze, torches, movers: gangs.map((c) => c.move) };
}
