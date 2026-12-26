// What lies on the ground close round you: loose rock in drifts and at the foot of slopes, ice, tufts and low bushes, to
// read speed and height by. Only looked at, never met. Each kind is one draw of one shape; the ground is kept in square
// cells that wrap round the camera, and a cell is strewn anew as it comes into reach, by where it is alone.
import * as THREE from 'three';
import { createRng } from '../core/rng.js';
import { createNoise3D } from '../core/noise.js';
import { radialFog } from './fog.js';

const noise = createNoise3D(createRng(0x117e).fork('litter'));
const hash = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };

/** A rock: a lump cut by flat faces, wide at the foot; `tall`, `sharp` (0 to 1) and how white its top is. */
function rock(tall, sharp, cap = 0) {
  const g = new THREE.IcosahedronGeometry(1, 1).toNonIndexed(), p = g.attributes.position, r = createRng(tall * 1000 + sharp * 77).fork('rock'), v = new THREE.Vector3();
  const cuts = Array.from({ length: 9 }, () => [new THREE.Vector3(r.range(-1, 1), r.range(-0.3, 1), r.range(-1, 1)).normalize(), r.range(0.5, 0.85)]);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    for (const [n, d] of cuts) { const over = v.dot(n) - d; if (over > 0) v.addScaledVector(n, -over); }
    v.x *= 1 - sharp * 0.5 * Math.max(0, v.y); v.z *= 1 - sharp * 0.5 * Math.max(0, v.y);
    p.setXYZ(i, v.x * 1.15, v.y * tall, v.z);
  }
  g.computeVertexNormals();
  const col = new Float32Array(p.count * 3), n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) { const k = 0.72 + 0.4 * hash(Math.floor(i / 3), 3) + (n.getY(i) > 0.55 ? cap : 0); col.fill(k, i * 3, i * 3 + 3); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.deleteAttribute('uv');
  return g;
}
/** Leaning blades round a middle, dark at the foot; `wide` for leaves. */
function tuft(blades, wide, lean) {
  const pos = [], col = [], nor = [];
  for (let k = 0; k < blades; k++) {
    const a = k * 2.4, d = 0.14 * (k % 3), x = Math.cos(a) * d, z = Math.sin(a) * d, h = 0.55 + 0.45 * hash(k, 5), sx = -Math.sin(a) * wide, sz = Math.cos(a) * wide, l = lean * (0.6 + 0.8 * hash(k, 9));
    pos.push(x - sx, 0, z - sz, x + sx, 0, z + sz, x + Math.cos(a) * l, h, z + Math.sin(a) * l);
    col.push(0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1.25, 1.2, 1.0);
    for (let q = 0; q < 3; q++) nor.push(0, 1, 0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

/**
 * Per biome, its kinds: the shape, how many a cell tries, how far they are drawn, their sizes (most near the least), their
 * colours, `drift` (how much of the ground they gather on), `up` (the steepest and most level ground they lie on), `cast`.
 */
const stone = (over) => ({ shape: () => rock(0.75, 0.2), tries: 22, reach: 460, size: [0.9, 7.6], drift: 0.55, up: [0.62, 1], cast: true, ...over });
const grass = (over) => ({ shape: () => tuft(9, 0.07, 0.35), tries: 130, reach: 210, size: [1.5, 3.8], drift: 0.65, up: [0.84, 1], cast: false, ...over });
const KINDS = {
  rocky: [stone({ hues: [0x7d7a6c, 0x8d8876, 0x696a60], tries: 26 }), grass({ hues: [0x66702f, 0x7f8440, 0x8f8a50, 0x55652c] }), grass({ shape: () => tuft(14, 0.16, 0.5), hues: [0x46561f, 0x5a5f26, 0x6a4a2c], tries: 20, reach: 380, size: [2.2, 6.2], drift: 0.55 })],
  ice: [stone({ shape: () => rock(1.15, 0.7, 0.3), hues: [0x9cc4dc, 0xb8d8ea, 0x7fb0d0], tries: 34, size: [0.8, 7.9], drift: 0.36 }), stone({ shape: () => rock(0.42, 0.1, 0.5), hues: [0xc9d8e6, 0xb4c8da], tries: 22, size: [1.2, 7.9], drift: 0.36 })],
  desert: [stone({ hues: [0xa06a42, 0xb87e50, 0x8a5636], drift: 0.45 }), grass({ hues: [0xa08c4c, 0x8c8248, 0xb49a5c], tries: 26, reach: 240, size: [1.2, 3.2], drift: 0.35 })],
  lava: [stone({ shape: () => rock(1.0, 0.5), hues: [0x3a3234, 0x2c2628, 0x4c4042], drift: 0.6 })],
  ocean: [stone({ hues: [0x8c8a7a, 0x77766c, 0xa09a84], drift: 0.35 }), grass({ hues: [0x6d8a34, 0x86a040, 0x587a2c, 0xa8a050], tries: 140 }), grass({ shape: () => tuft(16, 0.2, 0.62), hues: [0x3f6a26, 0x4f7c2c, 0x2f5a28], tries: 24, reach: 420, size: [2, 6.5], drift: 0.5, cast: true })],
  alien: [stone({ shape: () => rock(0.8, 0.1), hues: [0x5a3a66, 0x3c5a48, 0x6a4478], drift: 0.45 }), grass({ shape: () => tuft(9, 0.12, 0.7), hues: [0x3aa088, 0x5a4a9a, 0x2f7a5c], tries: 40, reach: 260, size: [1.4, 4.2], drift: 0.45 })],
};
const CELL = 48;

/** `fill`: the light thrown into the shade (relief.js). */
export function createLitter(terrain, seed, fill) {
  const group = new THREE.Group(), n = new THREE.Vector3(), o = new THREE.Object3D(), c = new THREE.Color(), up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion();
  const { liquid } = terrain.plan, eye = { value: new THREE.Vector3() };
  const clear = (x, z) => terrain.pads.every((p) => Math.hypot(x - p.x, z - p.z) > p.radius + 2);
  const kinds = (KINDS[terrain.plan.biome] ?? []).map((k, id) => {
    const side = Math.ceil((2 * k.reach) / CELL) + 1, held = new Array(side * side).fill(null), material = radialFog(new THREE.MeshLambertMaterial({ vertexColors: true, side: k.cast ? THREE.FrontSide : THREE.DoubleSide })), fogged = material.onBeforeCompile;
    material.onBeforeCompile = (shader) => {
      fogged(shader);
      Object.assign(shader.uniforms, { uEye: eye, uFill: { value: fill } });
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 uEye;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed *= 1.0 - smoothstep(${(k.reach * 0.72).toFixed(1)}, ${k.reach.toFixed(1)}, distance(instanceMatrix[3].xz, uEye.xz));`);
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uFill;')
        .replace('#include <normal_fragment_begin>', k.cast ? '#include <normal_fragment_begin>' : 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uFill;');
    };
    material.customProgramCacheKey = () => `litter ${k.reach} ${k.cast}`;
    const mesh = new THREE.InstancedMesh(k.shape(), material, side * side * k.tries);
    mesh.setColorAt(0, c.setHex(0xffffff));
    mesh.instanceMatrix.array.fill(0);
    mesh.frustumCulled = false;
    mesh.castShadow = k.cast;
    mesh.receiveShadow = true;
    group.add(mesh);
    return { ...k, id, side, held, mesh };
  });

  function strew(k, i, j, slot) {
    const r = createRng(seed ^ (i * 73856093) ^ (j * 19349663)).fork(`litter ${k.id}`), at = slot * k.tries;
    for (let t = 0; t < k.tries; t++) {
      const x = (i + r.range(0, 1)) * CELL, z = (j + r.range(0, 1)) * CELL, big = r.range(0, 1) ** 2.4, hue = k.hues[Math.floor(r.range(0, k.hues.length))], turn = r.range(0, 7), shade = r.range(0.8, 1.2), luck = r.range(0, 1);
      const thick = 0.5 + 0.5 * noise(x / 85, k.id * 9.7, z / 85) + 0.22 * noise(x / 23, k.id * 5.1 + 3, z / 23);
      o.scale.setScalar(0);
      const heap = (thick - 1 + k.drift) * 3; // how deep in a drift it lies
      if (heap > luck && clear(x, z)) {
        const y = terrain.heightAt(x, z);
        terrain.normalAt(x, z, n);
        const s = k.size[0] + (k.size[1] - k.size[0]) * big * Math.min(1, heap * 0.7 + 0.2);
        if (n.y > k.up[0] && n.y <= k.up[1] && !(liquid && y < liquid.level + 0.6)) { o.scale.setScalar(s); o.position.set(x, y - (k.cast ? 0.2 : 0.02) * s, z); o.quaternion.setFromUnitVectors(up, n).multiply(q.setFromAxisAngle(up, turn)); }
      }
      o.updateMatrix();
      o.matrix.toArray(k.mesh.instanceMatrix.array, (at + t) * 16);
      c.setHex(hue).multiplyScalar(shade).toArray(k.mesh.instanceColor.array, (at + t) * 3);
    }
  }
  return {
    group,
    update({ x, y, z }, limit = 14) {
      eye.value.set(x, y, z);
      for (const k of kinds) {
        const half = (k.side - 1) / 2, ci = Math.round(x / CELL - 0.5), cj = Math.round(z / CELL - 0.5);
        let done = 0;
        for (let ring = 0; ring <= half && done < limit; ring++) for (let b = -ring; b <= ring; b++) for (let a = -ring; a <= ring; a += Math.abs(b) === ring ? 1 : 2 * ring || 1) {
          const i = Math.round(ci + a), j = Math.round(cj + b), slot = (((j % k.side) + k.side) % k.side) * k.side + (((i % k.side) + k.side) % k.side), key = `${i},${j}`;
          if (k.held[slot] === key || done >= limit) continue;
          k.held[slot] = key;
          strew(k, i, j, slot);
          k.mesh.instanceMatrix.needsUpdate = k.mesh.instanceColor.needsUpdate = true;
          done++;
        }
      }
    },
    dispose() { for (const k of kinds) { k.mesh.geometry.dispose(); k.mesh.material.dispose(); k.mesh.dispose(); } },
  };
}
