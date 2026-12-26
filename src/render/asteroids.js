// Asteroids: six noise-displaced rock shapes, each drawn as one InstancedMesh
// in the field's material. Instances follow the sim's asteroid list, including
// fragments added later or reusing a broken rock's slot (never a derelict
// satellite's: those draw apart, see satellites.js). A rock darkens toward
// charcoal as it loses hp.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRng } from '../core/rng.js';
import { inOneGo } from '../core/steps.js';
import { createNoise3D, fbm3 } from '../core/noise.js';

const VARIANTS = 6;
const HEADROOM = 200;
/** How each rock material is drawn: six tints spread over the rocks, and the surface. */
export const ROCK_LOOKS = {
  rock: { tints: [0x8d8378, 0x6f655c, 0x9a8a76, 0x7b6f69, 0x5f5a55, 0xa38f7a], roughness: 0.95, metalness: 0.05 },
  ice: { tints: [0xcfe3ee, 0xb6d2e2, 0xe4eef4, 0x9fbfd4, 0xd8e6ec, 0xaac8d8], roughness: 0.4, metalness: 0.05 },
  metal: { tints: [0x8a8f96, 0x6d7279, 0x9c9a92, 0x7a7f86, 0x5d6168, 0xa39f94], roughness: 0.5, metalness: 0.6 },
  carbon: { tints: [0x3b3632, 0x2e2a27, 0x45403a, 0x332e2b, 0x29251f, 0x4a433c], roughness: 0.9, metalness: 0.1 },
};
const CHAR = new THREE.Color(0x2a1d17);
const CHAR_AT_ZERO = 0.65; // how far a rock's colour moves toward charcoal at zero hp

/**
 * A rock shape scaled so the sim's collision sphere (radius 1 before instance
 * scaling) sits on its outer surface: proportions stay close to round, and the
 * sphere passes through the 90th-percentile vertex, so only a few bumps poke
 * past it and no flank sits far inside it (which would be an invisible wall).
 */
export function rockGeometry(seed) {
  const rng = createRng(seed);
  const noise = createNoise3D(rng);
  const stretch = new THREE.Vector3(rng.range(0.9, 1.1), rng.range(0.85, 1.0), rng.range(0.92, 1.12));
  const geo = mergeVertices(new THREE.IcosahedronGeometry(1, 3));
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const lengths = new Float32Array(pos.count);
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const big = fbm3(noise, v.x * 1.2, v.y * 1.2, v.z * 1.2, { octaves: 3 });
    const fine = fbm3(noise, v.x * 4 + 9, v.y * 4, v.z * 4, { octaves: 4 });
    const crater = Math.max(0, fbm3(noise, v.x * 2.5 + 3, v.y * 2.5, v.z * 2.5, { octaves: 2 }) - 0.35);
    const r = 1 + big * 0.2 + fine * 0.06 - crater * 0.35;
    v.multiplyScalar(r).multiply(stretch);
    pos.setXYZ(i, v.x, v.y, v.z);
    lengths[i] = v.length();
    const shade = 0.75 + fine * 0.35 - crater * 0.5;
    colors[i * 3] = colors[i * 3 + 1] = colors[i * 3 + 2] = shade;
  }
  const outer = lengths.slice().sort()[Math.floor(pos.count * 0.9)];
  geo.scale(1 / outer, 1 / outer, 1 / outer);
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/** The rocks of `sim`, made in steps, for they are shaped one kind at a time: `object` for the scene, `update(time)` each frame. */
export function* buildAsteroids(sim) {
  const group = new THREE.Group();
  const counts = new Array(VARIANTS).fill(0);
  for (const a of sim.asteroids) if (a.satellite === null) counts[a.variant]++; // derelicts draw apart (see satellites.js)
  const look = ROCK_LOOKS[sim.plan.material];
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: look.roughness, metalness: look.metalness });
  const meshes = [];
  for (const [variant, n] of counts.entries()) {
    const mesh = new THREE.InstancedMesh(rockGeometry(sim.seed * 31 + variant), material, n + HEADROOM);
    mesh.count = 0;
    mesh.setColorAt(0, CHAR); // the colour buffer exists from the start, so the view compiles the shader the rocks draw with
    mesh.frustumCulled = false;
    group.add(mesh);
    meshes.push(mesh);
    yield;
  }
  const slots = []; // asteroid index → { mesh, slot, tint }
  const shade = new THREE.Color();
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const axis = new THREE.Vector3();
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);

  function claimSlots() {
    for (let i = slots.length; i < sim.asteroids.length; i++) {
      const a = sim.asteroids[i];
      if (a.satellite !== null) { slots.push(null); continue; } // a derelict's slot is never a rock's
      const mesh = meshes[a.variant];
      if (mesh.count >= mesh.instanceMatrix.count) { slots.push(null); continue; }
      const slot = mesh.count++;
      slots.push({ mesh, slot, tint: new THREE.Color(look.tints[(i * 7 + a.variant) % look.tints.length]) });
    }
  }

  return {
    object: group,
    update(time) {
      claimSlots();
      for (let i = 0; i < sim.asteroids.length; i++) {
        const entry = slots[i];
        if (!entry) continue;
        const a = sim.asteroids[i];
        if (!a.alive) {
          entry.mesh.setMatrixAt(entry.slot, hidden);
          continue;
        }
        axis.fromArray(a.axis);
        q.setFromAxisAngle(axis, a.spin * time + i);
        s.setScalar(a.radius);
        m.compose(a.pos, q, s);
        entry.mesh.setMatrixAt(entry.slot, m);
        const worn = 1 - Math.max(0, Math.min(1, a.hp / a.hpMax));
        entry.mesh.setColorAt(entry.slot, shade.copy(entry.tint).lerp(CHAR, CHAR_AT_ZERO * worn));
      }
      for (const mesh of meshes) {
        mesh.instanceMatrix.needsUpdate = true;
        mesh.instanceColor.needsUpdate = true;
      }
    },
    dispose() {
      for (const mesh of meshes) {
        mesh.geometry.dispose();
        mesh.dispose(); // frees the instance buffers on the GPU
      }
      material.dispose();
    },
  };
}

export const createAsteroids = (sim) => inOneGo(buildAsteroids(sim));
