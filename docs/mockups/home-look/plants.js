// The wild green of the mountain: low trees leaning from one wind, their crowns in flat layers, a cheap one for far off, and
// tall grass. Each kind is one draw.
import * as THREE from 'three';
import { radialFog } from '../../../src/render/fog.js';
import { LOWER, STRIP, brink, f, inWall, lowerBrink, offStrip, terrain } from './places.js';
import { hash } from './parts.js';
import { TAU, createSoup } from './shapes.js';

const WIND = 0.5, HUES = [0x7d9150, 0x64803f, 0x8fa060, 0x5a7a4c, 0x9aa552, 0x76904a, 0xc78a9b];

/** One crown layer: a flat, ragged pad, thick to the wind and thin to the lee. */
function pad(s, [x, y, z], w, thick, seg, salt) {
  const ring = Array.from({ length: seg + 1 }, (_, i) => { const a = ((i % seg) / seg) * TAU, k = w * (0.78 + 0.4 * hash(i % seg, salt)); return [x + Math.cos(a) * k * 1.25, y + 0.1 * Math.cos(a) * w, z + Math.sin(a) * k * 0.9]; });
  const top = [x - w * 0.12, y + thick, z], mid = ring.map(([a, b, c]) => [x + (a - x) * 0.62 - w * 0.06, b + thick * 0.72, z + (c - z) * 0.62]), lit = (v) => [v, v, v * 0.92, 0];
  for (let i = 0; i < seg; i++) { const q = 0.86 + 0.2 * hash(i, salt + 5); s.tri(top, mid[i], mid[i + 1], lit(1.12 * q)); s.quad(mid[i], ring[i], ring[i + 1], mid[i + 1], lit(0.86 * q)); s.tri([x, y + thick * 0.12, z], ring[i], ring[i + 1], lit(0.34)); }
}
function treeShape(near) {
  const s = createSoup(), bark = [0.42, 0.3, 0.26, 0];
  if (near) {
    s.rod([0, -0.1, 0], [0.12, 0.42, 0.03], 0.07, bark, 0.05, 5); s.rod([0.12, 0.42, 0.03], [0.5, 0.86, 0], 0.05, bark, 0.03, 4); s.rod([0.12, 0.42, 0.03], [-0.16, 0.8, 0.14], 0.035, bark, 0.02, 4);
    pad(s, [0.5, 0.82, 0], 0.52, 0.22, 8, 1); pad(s, [-0.16, 0.76, 0.16], 0.34, 0.16, 7, 2); pad(s, [0.24, 1.06, -0.12], 0.42, 0.2, 8, 3); pad(s, [0.78, 0.6, 0.22], 0.27, 0.13, 6, 4);
  } else { // far off: two bent crowns on a stick, seventeen triangles
    s.tri([-0.05, -0.1, 0], [0.07, -0.1, 0], [0.4, 0.84, 0], bark);
    for (const [x, y, w, h] of [[0.36, 0.72, 0.74, 0.3], [0.16, 1, 0.5, 0.26]]) { const ring = [0, 1, 2, 3].map((k) => { const a = (k / 4) * TAU + 0.5; return [x + Math.cos(a) * w * 1.2, y, Math.sin(a) * w * 0.9]; }); ring.forEach((p, k) => { s.tri([x - 0.08, y + h, 0], p, ring[(k + 1) % 4], [1.02, 1.02, 0.94, 0]); s.tri([x, y + 0.03, 0], ring[(k + 1) % 4], p, [0.36, 0.36, 0.34, 0]); }); }
  }
  return s.finish(0.9);
}
function instanced(geometry, list, { cast = true, grass = false } = {}) {
  const material = radialFog(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })), fogged = material.onBeforeCompile;
  if (grass) material.onBeforeCompile = (shader) => { fogged(shader); shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); }; // a blade is lit as the ground is, from either side
  if (grass) material.customProgramCacheKey = () => 'grass';
  const mesh = new THREE.InstancedMesh(geometry, material, list.length), o = new THREE.Object3D(), c = new THREE.Color();
  /** Only those `keep(t)` says are drawn. */
  mesh.userData.only = (keep) => { let i = 0; for (const t of list) { if (!keep(t)) continue; o.position.set(t.x, t.y, t.z); o.rotation.set(0, -WIND + t.turn, 0); o.scale.set(t.size, t.size * t.tall, t.size); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); mesh.setColorAt(i, c.setHex(t.hue).multiplyScalar(t.shade)); i++; } mesh.count = i; mesh.visible = i > 0; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; };
  mesh.userData.only(() => true);
  mesh.frustumCulled = false; mesh.castShadow = cast; mesh.receiveShadow = true;
  return mesh;
}

export function plants(c, sky) {
  const { r } = c, near = [], far = [], tufts = [], up = new THREE.Vector3();
  const free = (x, z, w) => c.taken.every(([p, q, k]) => Math.hypot(x - p, z - q) > k + w);
  const one = (x, y, z, size) => ({ x, y: y - 0.2, z, size, turn: r.range(-0.5, 0.5), tall: r.range(0.75, 1.1), hue: HUES[Math.min(6, Math.floor((f(x, z, 80, 2) + 0.55) * 5.4 + r.range(0, 1.2)))] ?? HUES[0], shade: r.range(0.8, 1.15) });
  for (let i = 0; i < 14000 && near.length < 700; i++) { // on the mountain's top, in drifts, thickest near the brink
    const a = r.range(0, TAU), d = 40 + (brink(a) - 48) * Math.sqrt(r.range(0, 1)), x = Math.cos(a) * d, z = Math.sin(a) * d, yard = inWall(x, z, 14), size = yard ? r.range(5, 8) : r.range(6, 13);
    if (!yard && inWall(x, z, -26)) continue;
    if (!yard && f(x + 200, z, 70, 3) < 0.02) continue;
    if (Math.hypot(x, z) < 140) { // on a terrace's green, where it is flat and nothing stands
      const y = sky.top(x, z); if (![[2.5, 0], [-2.5, 0], [0, 2.5], [0, -2.5]].every(([p, q]) => Math.abs(sky.top(x + p, z + q) - y) < 0.12) || y > 235) continue;
      near.push(one(x, y, z, r.range(3.4, 6))); continue;
    }
    if (offStrip(x, z) < STRIP.half + 25 + size * 0.5 || !free(x, z, size * 0.7) || (c.slot && z > STRIP.z - STRIP.half - 38 && z < STRIP.z + STRIP.half + 24 && x > STRIP.from - 60)) continue;
    near.push(one(x, c.ground(x, z), z, size));
  }
  for (let i = 0; i < 40000 && far.length < 2600; i++) { // the lower table and the valley
    const a = r.range(0, TAU), low = i % 4 === 0, e = lowerBrink(a), d = low ? r.range(brink(a) + 52, e - 6) : e + 60 + 1100 * r.range(0, 1) ** 1.3, x = Math.cos(a) * d, z = Math.sin(a) * d, y = terrain.heightAt(x, z);
    if (y < 4 || terrain.normalAt(x, z, up).y < 0.88 || (!low && f(x, z + 300, 110, 3) < 0.08)) continue;
    far.push(one(x, low ? Math.max(y, LOWER - 6) : y, z, r.range(8, 16)));
  }
  for (let i = 0; i < 60000 && tufts.length < 11000; i++) { // tall grass, most of it by the strip and the brink
    const a = r.range(0, TAU), d = 145 + (brink(a) - 150) * Math.sqrt(r.range(0, 1)), x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (f(x, z + 700, 26, 3) > 0.25 || f(x, z, 34, 2) < -0.12 || !free(x, z, 0.5) || offStrip(x, z) < STRIP.half + 13 || sky.top(x, z) > c.ground(x, z) + 1) continue;
    tufts.push({ ...one(x, c.ground(x, z), z, r.range(1.1, 2.7)), hue: [0xa7a75c, 0x8b9a4e, 0xc7b878, 0x74883f][i % 4] });
  }
  const g = createSoup();
  for (let k = 0; k < 6; k++) { const a = k * 2.4, d = 0.12 + 0.1 * (k % 3), x = Math.cos(a) * d * 2, z = Math.sin(a) * d * 2, h = 0.5 + 0.5 * hash(k, 3), w = 0.075; g.tri([x - Math.sin(a) * w, 0, z + Math.cos(a) * w], [x + Math.sin(a) * w, 0, z - Math.cos(a) * w], [x + 0.42 * h, h, z + 0.05], [0.72, 0.72, 0.62, 0], [[0, 0], [0, 0], [0, 0]]); }
  const blades = g.finish(0.1), n = blades.attributes.normal, col = blades.attributes.color;
  for (let i = 0; i < n.count; i++) { n.setXYZ(i, 0, 1, 0); if (i % 3 === 2) col.setXYZ(i, 1.15, 1.1, 0.95); }
  const full = instanced(treeShape(true), near), plain = instanced(treeShape(false), near), grass = instanced(blades, tufts, { cast: false, grass: true }), within = (p, R) => (t) => Math.hypot(t.x - p.x, t.y - p.y, t.z - p.z) < R;
  /** For an eye at `p`: whole trees and grass only where they can be made out. */
  const update = (p) => { const close = within(p, 330); full.userData.only(close); plain.userData.only((t) => !close(t)); grass.userData.only(within(p, 170)); };
  return { group: new THREE.Group().add(full, plain, instanced(treeShape(false), far, { cast: false }), grass), update, count: { near: near.length, far: far.length, grass: tufts.length } };
}
