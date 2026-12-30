// What lies on the ground close round you: loose rock in drifts, broken ice, tufts and low bushes in clumps, to read speed
// and height by. Only looked at, never met, and none of it on Low. Each kind is one draw of one shape; the ground is kept in
// square cells that wrap round the camera, and a cell is strewn anew as it comes into reach, by where it is alone.
import * as THREE from 'three';
import { createRng, hashSeed } from '../core/rng.js';
import { createNoise3D } from '../core/noise.js';
import { radialFog } from './fog.js';
import { FILL_GLSL, RELIEF } from './relief.js';
import { WAR_LANDS } from './warland.js';

const CELL = 48;    // a cell's side, in units
const A_FRAME = 8;  // the cells of a kind strewn in a frame at most: a ship at full Boost crosses fewer…
export const AT_FIRST = 40; // …and before the first: those nearest, the rest being strewn before you are down among them
const TRODDEN = 0.72; // no flower stands within this share of the ground a home keeps the wood off
const LEAF = 0.02, STONE = 0.2; // how deep a plant and a stone sit, by their size
export const TALLEST = 8; // nothing of it stands higher than this, in units: it hides nothing that shoots

const drifts = createNoise3D(createRng(0x117e).fork('litter'));

/** A rock: a lump cut by flat faces, wide at the foot; `tall`, `sharp` (0 to 1) and how much paler its top is. */
function rock(tall, sharp, cap = 0) {
  const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position, r = createRng(hashSeed('rock', tall, sharp)), v = new THREE.Vector3();
  const cuts = Array.from({ length: 9 }, () => [new THREE.Vector3(r.range(-1, 1), r.range(-0.3, 1), r.range(-1, 1)).normalize(), r.range(0.5, 0.85)]);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    for (const [n, d] of cuts) { const over = v.dot(n) - d; if (over > 0) v.addScaledVector(n, -over); }
    const thin = 1 - sharp * 0.5 * Math.max(0, v.y);
    p.setXYZ(i, v.x * thin * 1.15, v.y * tall, v.z * thin);
  }
  g.computeVertexNormals();
  const col = new Float32Array(p.count * 3), n = g.attributes.normal;
  for (let i = 0; i < p.count; i += 3) { // each face of its own tone, and all of it dark at the foot, where it meets the ground
    const tone = r.range(0.72, 1.12) + (n.getY(i) > 0.55 ? cap : 0);
    for (let k = i; k < i + 3; k++) col.fill(tone * (0.45 + 0.55 * THREE.MathUtils.smoothstep(p.getY(k) / tall, -0.35, 0.35)), k * 3, k * 3 + 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.deleteAttribute('uv');
  return g;
}
/** Leaning blades round a middle, dark at the foot; `wide` for leaves. */
function tuft(blades, wide, lean) {
  const pos = [], col = [], nor = [], r = createRng(hashSeed('tuft', blades, wide));
  for (let k = 0; k < blades; k++) {
    const a = k * 2.4, d = 0.14 * (k % 3), c = Math.cos(a), s = Math.sin(a), x = c * d, z = s * d, far = lean * r.range(0.6, 1.4);
    pos.push(x + s * wide, 0, z - c * wide, x - s * wide, 0, z + c * wide, x + c * far, r.range(0.55, 1), z + s * far);
    col.push(0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1.25, 1.2, 1);
    nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
  }
  const g = new THREE.BufferGeometry();
  for (const [name, of] of [['position', pos], ['normal', nor], ['color', col]]) g.setAttribute(name, new THREE.Float32BufferAttribute(of, 3));
  return g;
}
/** Flowers on their stems, a few together: the stems green whatever hue the flowers are given. */
function flowers(count) {
  const pos = [], col = [], r = createRng(hashSeed('flowers', count));
  for (let k = 0; k < count; k++) {
    const a = k * 2.4, d = 0.28 * Math.sqrt(k), x = Math.cos(a) * d, z = Math.sin(a) * d, y = r.range(0.45, 0.9), w = r.range(0.1, 0.17), c = Math.cos(a), s = Math.sin(a);
    pos.push(x - s * 0.03, 0, z + c * 0.03, x + s * 0.03, 0, z - c * 0.03, x, y, z);
    col.push(0.1, 0.26, 0.05, 0.1, 0.26, 0.05, 0.16, 0.4, 0.08);
    for (const [p, q] of [[0, 1], [1, 2], [2, 0]]) { const at = (i) => [x + Math.cos(a + i * 2.1) * w, y + 0.06, z + Math.sin(a + i * 2.1) * w]; pos.push(...at(p), ...at(q), x, y - 0.05, z); col.push(1.25, 1.25, 1.25, 1.25, 1.25, 1.25, 0.8, 0.7, 0.4); }
  }
  const g = new THREE.BufferGeometry();
  for (const [name, of] of [['position', pos], ['normal', pos.map((_, i) => (i % 3 === 1 ? 1 : 0))], ['color', col]]) g.setAttribute(name, new THREE.Float32BufferAttribute(of, 3));
  return g;
}

/**
 * Per wild ground its kinds: the shape, how many a cell tries, how far off they are drawn, their sizes (most near the
 * least), their colours, `drift` (how much of the ground they gather on) and `up` (the steepest ground they lie on); `glade`: they
 * stand in a wood's glades and nowhere else (gen/woods.js).
 */
const stone = (over) => Object.freeze({ shape: () => rock(0.75, 0.2), plant: false, tries: 22, reach: 460, size: [0.9, 7.6], drift: 0.55, up: 0.62, ...over });
const grass = (over) => Object.freeze({ shape: () => tuft(9, 0.07, 0.35), plant: true, tries: 130, reach: 210, size: [1.5, 3.8], drift: 0.65, up: 0.84, ...over });
export const LITTER = Object.freeze({
  rocky: [stone({ hues: [0x7d7a6c, 0x8d8876, 0x696a60], tries: 26 }), grass({ hues: [0x66702f, 0x7f8440, 0x8f8a50, 0x55652c] }), grass({ shape: () => tuft(14, 0.16, 0.5), hues: [0x46561f, 0x5a5f26, 0x6a4a2c], tries: 20, reach: 380, size: [2.2, 6.2], drift: 0.55 })],
  forest: [stone({ hues: [0x7a7768, 0x6a6c5c, 0x8a8674], tries: 12, drift: 0.45 }), grass({ hues: [0x5f7a30, 0x7a8f3c, 0x9a9a4c, 0x4c6a2c], tries: 80 }), grass({ shape: () => tuft(16, 0.2, 0.62), hues: [0x3a5a24, 0x4a6c28, 0x7a6a30], tries: 18, reach: 340, size: [2, 5.6], drift: 0.55 }),
    grass({ shape: () => flowers(7), hues: [0xf2d24a, 0xf6f0dc, 0xb26ad0, 0xe87aa0], tries: 80, reach: 260, size: [1.3, 3], drift: 0.9, glade: true })],
  ice: [stone({ shape: () => rock(1.0, 0.7, 0.3), hues: [0x9cc4dc, 0xb8d8ea, 0x7fb0d0], tries: 34, size: [0.8, 7.9], drift: 0.36 }), stone({ shape: () => rock(0.42, 0.1, 0.5), hues: [0xc9d8e6, 0xb4c8da], size: [1.2, 7.9], drift: 0.36 })],
  desert: [stone({ hues: [0xa06a42, 0xb87e50, 0x8a5636], drift: 0.45 }), grass({ hues: [0xa08c4c, 0x8c8248, 0xb49a5c], tries: 26, reach: 240, size: [1.2, 3.2], drift: 0.35 })],
  lava: [stone({ shape: () => rock(1.0, 0.5), hues: [0x3a3234, 0x2c2628, 0x4c4042], drift: 0.6 })],
  ocean: [stone({ hues: [0x8c8a7a, 0x77766c, 0xa09a84], drift: 0.35 }), grass({ hues: [0x6d8a34, 0x86a040, 0x587a2c, 0xa8a050], tries: 140 }), grass({ shape: () => tuft(16, 0.2, 0.62), hues: [0x3f6a26, 0x4f7c2c, 0x2f5a28], tries: 24, reach: 420, size: [2, 6.5], drift: 0.5 })],
  alien: [stone({ shape: () => rock(0.8, 0.1), hues: [0x5a3a66, 0x3c5a48, 0x6a4478], drift: 0.45 }), grass({ shape: () => tuft(9, 0.12, 0.7), hues: [0x3aa088, 0x5a4a9a, 0x2f7a5c], tries: 40, reach: 260, size: [1.4, 4.2], drift: 0.45 })],
});

/** The ground's own light on a stone or a plant, which thins away toward its kind's `reach`. */
function litterMaterial({ plant, reach }, fill) {
  const material = radialFog(new THREE.MeshLambertMaterial({ vertexColors: true, side: plant ? THREE.DoubleSide : THREE.FrontSide })), fogged = material.onBeforeCompile;
  material.onBeforeCompile = (shader) => {
    fogged(shader);
    Object.assign(shader.uniforms, { uFill: { value: fill }, uReach: { value: reach } });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float uReach;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n\ttransformed *= 1.0 - smoothstep(0.72 * uReach, uReach, distance(instanceMatrix[3].xyz, cameraPosition));');
    let f = shader.fragmentShader.replace('void main() {', `uniform float uFill;\n${FILL_GLSL}\nvoid main() {`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += skyFill(diffuseColor.rgb, uFill);');
    if (plant) f = f.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal), nonPerturbedNormal = normal;'); // both sides of a leaf are lit as the ground is
    shader.fragmentShader = f;
  };
  material.customProgramCacheKey = () => `litter ${plant}`;
  return material;
}

const _soil = {};
/** The litter of `terrain` by `seed`: none in a city. Kept off its pads, the `clear` places ([{ x, z, r }]) and a road's cutting (`cut`, see convoy.js, or null); `glade(x, z)`: how thick a wood's flowers stand there. */
export function createLitter(terrain, seed, clear = [], cut = null, glade = () => 0) {
  const { plan, pads, field } = terrain, torn = field && WAR_LANDS[plan.biome]?.bare ? (x, z) => field.soil(x, z, _soil).own > 0.4 : () => false, group = new THREE.Group(), floor = (plan.liquid?.level ?? -Infinity) + 0.6;
  const n = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), size = new THREE.Vector3(), turn = new THREE.Quaternion(), spin = new THREE.Quaternion(), m = new THREE.Matrix4(), c = new THREE.Color();
  const bare = (x, z, y) => pads.some((p) => Math.hypot(x - p.x, z - p.z) < p.radius + 2) || clear.some((p) => Math.hypot(x - p.x, z - p.z) < p.r) || (cut !== null && cut(x, z, y) < y - 0.02);
  group.name = 'litter';
  const kinds = (LITTER[plan.biome] ?? []).map((k, id) => {
    const side = 2 * Math.ceil(k.reach / CELL) + 1, cells = side * side, mesh = new THREE.InstancedMesh(k.shape(), litterMaterial(k, RELIEF[plan.biome].fill), cells * k.tries);
    mesh.setColorAt(0, c.setHex(0xffffff)); // gives it its colours' buffer
    mesh.count = 1;
    mesh.frustumCulled = false; // it lies all round you
    for (const a of [mesh.instanceMatrix, mesh.instanceColor]) a.setUsage(THREE.DynamicDrawUsage);
    group.add(mesh);
    // How many lie in all; every cell's place in the ring, how many lie in it, and those; the mesh holds them close together.
    return { ...k, id, side, mesh, lie: 0, i: new Int32Array(cells).fill(1 << 30), j: new Int32Array(cells), held: new Uint16Array(cells), places: new Float32Array(cells * k.tries * 16), tones: new Float32Array(cells * k.tries * 3) };
  });

  const homes = [], slotOf = (k, i, j) => (((j % k.side) + k.side) % k.side) * k.side + (((i % k.side) + k.side) % k.side);
  let known = 0;
  function strew(k, i, j, slot) {
    const r = createRng(hashSeed(seed, k.id, i, j));
    let held = 0;
    for (let t = 0; t < k.tries; t++) {
      const x = (i + r.next()) * CELL, z = (j + r.next()) * CELL, big = r.next() ** 2.4, hue = r.pick(k.hues), yaw = r.range(0, Math.PI * 2), shade = r.range(0.8, 1.2), luck = r.next();
      const deep = (drifts(x / 85, k.id * 9.7, z / 85) * 0.5 + drifts(x / 23, k.id * 5.1 + 3, z / 23) * 0.22 - 0.5 + k.drift) * 3 * (k.glade ? glade(x, z) : 1); // how deep in a drift it lies
      if (deep <= luck) continue;
      const y = terrain.heightAt(x, z);
      if (y < floor || bare(x, z, y) || (k.plant && torn(x, z)) || (k.glade && homes.some((h) => Math.hypot(x - h.x, z - h.z) < TRODDEN * h.r))) continue;
      terrain.normalAt(x, z, n);
      if (n.y < k.up) continue;
      const s = k.size[0] + (k.size[1] - k.size[0]) * big * Math.min(1, deep * 0.7 + 0.2);
      m.compose(at.set(x, y - (k.plant ? LEAF : STONE) * s, z), turn.setFromUnitVectors(up, n).multiply(spin.setFromAxisAngle(up, yaw)), size.setScalar(s));
      m.toArray(k.places, (slot * k.tries + held) * 16);
      c.setHex(hue).multiplyScalar(shade).toArray(k.tones, (slot * k.tries + held) * 3);
      held++;
    }
    k.i[slot] = i;
    k.j[slot] = j;
    k.held[slot] = held;
  }
  /** What every cell of `k` holds, one after another, for the GPU. */
  function gather(k) {
    const { mesh, tries, held, places, tones } = k;
    let count = 0;
    for (let slot = 0; slot < held.length; slot++) {
      const from = slot * tries, to = from + held[slot];
      if (to === from) continue;
      mesh.instanceMatrix.array.set(places.subarray(from * 16, to * 16), count * 16);
      mesh.instanceColor.array.set(tones.subarray(from * 3, to * 3), count * 3);
      count += held[slot];
    }
    if (count === 0) mesh.instanceMatrix.array.fill(0, 0, 16); // nothing lies here: the one drawn is of no size
    k.lie = count;
    for (const a of [mesh.instanceMatrix, mesh.instanceColor]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, Math.max(1, count) * a.itemSize);
      a.needsUpdate = true;
    }
  }
  return {
    group,
    /**
     * The ground round the camera at `eye` strewn, nearest first, at most `limit` cells of a kind; from higher than a kind is seen, but
     * one of it is drawn (too far off to show): always one, so that the view's warm-up (warmup.js) draws every kind and none is first drawn in flight.
     * `settled`: where people have made their homes ([{ x, z, r, glade? }], which grows: see planetlife/index.js): a wood's flowers are cut there.
     */
    update(eye, limit = A_FRAME, settled = []) {
      for (; known < settled.length; known++) {
        const { x, z, r, glade: grazed } = settled[known];
        if (grazed !== undefined) continue; // (they grow where a herd grazes)
        homes.push(settled[known]);
        for (const k of kinds) if (k.glade) for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) { const slot = slotOf(k, i, j); if (k.i[slot] === i && k.j[slot] === j) k.i[slot] = 1 << 30; }
      }
      const over = eye.y - terrain.heightAt(eye.x, eye.z);
      for (const k of kinds) {
        if (over >= k.reach) { k.mesh.count = 1; continue; }
        const half = (k.side - 1) / 2, ci = Math.floor(eye.x / CELL), cj = Math.floor(eye.z / CELL);
        let done = 0;
        for (let ring = 0; ring <= half && done < limit; ring++) for (let b = -ring; b <= ring && done < limit; b++) for (let a = -ring; a <= ring && done < limit; a += Math.abs(b) === ring ? 1 : 2 * ring) {
          const i = ci + a, j = cj + b, slot = slotOf(k, i, j);
          if (k.i[slot] === i && k.j[slot] === j) continue;
          strew(k, i, j, slot);
          done++;
        }
        if (done > 0) gather(k);
        k.mesh.count = Math.max(1, k.lie);
      }
    },
    dispose() {
      for (const { mesh } of kinds) {
        mesh.geometry.dispose();
        mesh.material.dispose();
        mesh.dispose();
      }
    },
  };
}
