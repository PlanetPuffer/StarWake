// The wild green of the base's mountain: low trees leaning from one wind, their crowns in flat layers, a cheap shape for far
// off, and tall grass. Each kind is one draw. They stand where nothing ever will, so what is bought moves none of them.
import * as THREE from 'three';
import { createRng } from '../../core/rng.js';
import { CARTWAYS, LOWER, OUTPOSTS, WAYS_BY_GARAGE, bare, baseNoise as f, brink, inWall, lowerBrink, offWay, topAt } from '../../gen/baseplan.js';
import { radialFog } from '../fog.js';
import { CLEAR } from './cliff.js';
import { inWay } from './outpost.js';
import { offGarage } from '../../gen/garageplan.js';
import { offRoads } from '../../sim/garageways.js';
import { hash } from './parts.js';
import { TAU, createSoup } from './soup.js';
import { BAY, offPlates } from './traffic.js';
/** The way their vehicles take round the Garage, inside the wall: there and back, since offWay goes round. */
const ROUND_IT = WAYS_BY_GARAGE.filter((w) => w.from === 'north-west').flatMap(({ points, breach }) => { const inside = points.slice(breach); return [...inside, ...inside.slice(1, -1).toReversed()]; });

/** The open rock by the strip where a tug tows a plane round (life.js), kept free of trees: [x, z, how far]. */
const TOWED = [-60, 341, 26];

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
  return s.coloured(0.9);
}
/** One draw of `list` ({ x, y, z, size, turn, tall, hue, shade }); `only(keep)` draws those `keep(t)` says. */
function instanced(geometry, list, { cast = true, grass = false } = {}) {
  const material = radialFog(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })), fogged = material.onBeforeCompile;
  if (grass) {
    material.onBeforeCompile = (shader) => { fogged(shader); shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); }; // a blade is lit as the ground is, from either side
    material.customProgramCacheKey = () => 'base grass';
  }
  const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, list.length)), o = new THREE.Object3D(), c = new THREE.Color();
  mesh.setColorAt(0, c.setHex(0xffffff));
  const at = new Float32Array(list.length * 16), hue = new Float32Array(list.length * 3);
  list.forEach((t, i) => { o.position.set(t.x, t.y, t.z); o.rotation.set(0, -WIND + t.turn, 0); o.scale.set(t.size, t.size * t.tall, t.size); o.updateMatrix(); o.matrix.toArray(at, i * 16); c.setHex(t.hue).multiplyScalar(t.shade).toArray(hue, i * 3); });
  mesh.userData.only = (keep) => {
    let n = 0;
    for (let i = 0; i < list.length; i++) {
      if (!keep(list[i])) continue;
      for (let k = 0; k < 16; k++) mesh.instanceMatrix.array[n * 16 + k] = at[i * 16 + k];
      for (let k = 0; k < 3; k++) mesh.instanceColor.array[n * 3 + k] = hue[i * 3 + k];
      n++;
    }
    mesh.count = n;
    mesh.visible = n > 0;
    mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
  };
  mesh.userData.only(() => true);
  mesh.frustumCulled = false;
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  return mesh;
}
/** A blade of grass's tuft, lit as level ground is. */
function tuftShape() {
  const g = createSoup();
  for (let k = 0; k < 6; k++) { const a = k * 2.4, d = 0.12 + 0.1 * (k % 3), x = Math.cos(a) * d * 2, z = Math.sin(a) * d * 2, h = 0.5 + 0.5 * hash(k, 3), w = 0.075; g.tri([x - Math.sin(a) * w, 0, z + Math.cos(a) * w], [x + Math.sin(a) * w, 0, z - Math.cos(a) * w], [x + 0.42 * h, h, z + 0.05], [0.72, 0.72, 0.62, 0], [[0, 0], [0, 0], [0, 0]]); }
  const blades = g.coloured(0.1), n = blades.attributes.normal, col = blades.attributes.color;
  for (let i = 0; i < n.count; i++) { n.setXYZ(i, 0, 1, 0); if (i % 3 === 2) col.setXYZ(i, 1.15, 1.1, 0.95); }
  return blades;
}

const one = (r, x, y, z, size) => ({ x, y: y - 0.2, z, size, turn: r.range(-0.5, 0.5), tall: r.range(0.75, 1.1), hue: HUES[Math.min(6, Math.floor((f(x, z, 80, 2) + 0.55) * 5.4 + r.range(0, 1.2)))] ?? HUES[0], shade: r.range(0.8, 1.15) });
const NEAR = 330, GRASS = 170, STEP = 12; // whole trees and grass are drawn this near the eye; chosen anew once it has moved this far

/** The green over `terrain`, the base's land. `update(eye, quality)` each frame; `terraces(top, kept)` plants the town's, where `top(x, z)`, the highest thing there, is level. */
export function createPlants(terrain) {
  const r = createRng(12).fork('plants'), near = [], far = [], tufts = [], up = new THREE.Vector3();
  const angle = () => { for (;;) { const a = r.range(0, TAU); if (r.range(0, 700) < brink(a)) return a; } }; // a way out over the top, oftener where it reaches further: 700 is past all of it
  for (const [inside, most] of [[true, 84], [false, 620]]) for (let i = 0; i < 40000 && near.length < most; i++) { // on the mountain's top, some in the yard, then in drifts outside, thickest near the brink
    const a = angle(), d = 146 + (brink(a) - 154) * Math.sqrt(r.range(0, 1)), x = Math.cos(a) * d, z = Math.sin(a) * d, yard = inWall(x, z, 14), size = yard ? r.range(5, 8) : r.range(6, 13);
    if (yard !== inside || !bare(x, z, size * 0.6) || (!yard && f(x + 200, z, 70, 3) < 0.02)) continue;
    near.push(one(r, x, topAt(x, z), z, size));
  }
  for (let i = 0; i < 40000 && far.length < 2600; i++) { // the lower table and the valley
    const a = r.range(0, TAU), low = i % 4 === 0, e = lowerBrink(a), d = low ? r.range(brink(a) + 52, e - 6) : e + 60 + 1100 * r.range(0, 1) ** 1.3, x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (!low && f(x, z + 300, 110, 3) < 0.08) continue;
    const y = terrain.heightAt(x, z);
    if (y < 4 || terrain.normalAt(x, z, up).y < 0.88) continue;
    far.push(one(r, x, low ? Math.max(y, LOWER - 6) : y, z, r.range(8, 16)));
  }
  for (let i = 0; i < 120000 && tufts.length < 17000; i++) { // tall grass, most of it by the strip and the brink
    const a = angle(), d = 145 + (brink(a) - 150) * Math.sqrt(r.range(0, 1)), x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (!bare(x, z, 0.5) || f(x, z + 700, 26, 3) > 0.25 || f(x, z, 34, 2) < -0.12) continue;
    tufts.push({ ...one(r, x, topAt(x, z), z, r.range(1.1, 2.7)), hue: [0xa7a75c, 0x8b9a4e, 0xc7b878, 0x74883f][i % 4] });
  }
  // (left out once all have their places: the rest stay where they were)
  const free = ({ x, z, size }) => [...CLEAR, TOWED].every(([p, q, d]) => Math.hypot(x - p, z - q) > d + size * 0.4) && offPlates(x, z, size * 0.4) && CARTWAYS.every((way) => offWay(way, x, z) > BAY + 4 + size * 0.5), offRoad = ({ x, z }) => CARTWAYS.every((way) => offWay(way, x, z) > 2.4);
  const group = new THREE.Group(), shapes = [treeShape(true), treeShape(false), tuftShape()];
  const wide = far.filter(free), onHill = ({ x, z }) => OUTPOSTS.some((o) => Math.hypot(x - o.x, z - o.z) < 170); // (flown low over, those are drawn whole too)
  const top = near.filter(free).concat(wide.filter(onHill)), full = instanced(shapes[0], top), plain = instanced(shapes[1], top), wild = instanced(shapes[1], wide.filter((t) => !onHill(t)), { cast: false }), mown = tufts.filter(offRoad), grass = instanced(shapes[2], mown, { cast: false, grass: true });
  group.add(full, plain, wild, grass);
  let town = null, seen = null, posts = ' false';
  const within = (p, reach) => (t) => (t.x - p.x) ** 2 + (t.y - p.y) ** 2 + (t.z - p.z) ** 2 < reach * reach;
  return {
    group,
    /** `kept`: places [x, y, z] left clear of them. */
    terraces(top, kept) {
      const q = createRng(12).fork('terraces'), list = [];
      for (let i = 0; i < 1400 && list.length < 80; i++) {
        const a = q.range(0, TAU), d = 40 + 100 * Math.sqrt(q.range(0, 1)), x = Math.cos(a) * d, z = Math.sin(a) * d, y = top(x, z);
        if (y < 235 && kept.every((p) => Math.hypot(x - p[0], z - p[2]) > 12) && [[2.5, 0], [-2.5, 0], [0, 2.5], [0, -2.5]].every(([p, k]) => Math.abs(top(x + p, z + k) - y) < 0.12)) list.push(one(q, x, y, z, q.range(3.4, 6)));
      }
      if (town) { group.remove(town); town.material.dispose(); town.dispose(); }
      group.add((town = instanced(shapes[0], list)));
    },
    /** The outposts that stand (base.js `posts`) have their hilltops clear, and the `garage`, if it stands, the ground it is on. */
    round(theirs = {}, garage = false) {
      const now = `${Object.keys(theirs).join()} ${garage}`, cut = (t, w) => garage && (offGarage(t.x, t.z) < w || offWay(ROUND_IT, t.x, t.z) < 20 || offRoads(t.x, t.z) < 10 + t.size * 0.6); // (its ground, the way their vehicles take round it, and its own drive out)
      if (now === posts) return;
      posts = now;
      for (const t of top) t.felled = (onHill(t) && inWay(theirs, t.x, t.z, t.size * 0.6)) || cut(t, 16 + t.size * 0.5);
      for (const t of mown) t.felled = cut(t, 12);
      full.userData.only((t) => !t.felled); // (till `update` shares them out by how near they are)
      seen = null;
    },
    update(eye, quality) {
      wild.visible = quality !== 'low';
      if (seen && seen.distanceToSquared(eye) < STEP * STEP) return;
      seen = (seen ?? new THREE.Vector3()).copy(eye);
      const close = within(eye, NEAR);
      full.userData.only((t) => close(t) && !t.felled);
      plain.userData.only((t) => !close(t) && !t.felled);
      const tall = within(eye, GRASS);
      grass.userData.only((t) => tall(t) && !t.felled);
    },
  };
}
