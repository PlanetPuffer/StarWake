// Broken pieces of a stuff, from crumbs to boulders none of which is wider than a ship's wing: one instanced mesh, each
// piece placed in its vertex shader. It shrinks to nothing as your ship comes near it, so none is flown through or crosses close by, and so far off
// that it would be a speck.
import * as THREE from 'three';
import { grain } from './stones.js';

/** A piece's two colours in each stuff: crust, and heart; none so pale that it glows under a near star, as a pickup does. */
export const PIECE_TONES = {
  rock: [[0.34, 0.30, 0.26], [0.50, 0.33, 0.20]], ice: [[0.42, 0.50, 0.55], [0.17, 0.34, 0.46]],
  metal: [[0.30, 0.26, 0.24], [0.40, 0.40, 0.42]], carbon: [[0.15, 0.145, 0.15], [0.28, 0.25, 0.22]],
};

/** A piece's shape: a shard, a ball of twenty faces with its corners pulled out of true and one side of it sheared off. */
function chip() {
  const g = new THREE.IcosahedronGeometry(1, 0), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), out = 0.62 + 0.46 * Math.abs(Math.sin(x * 12.9 + y * 78.2 + z * 37.7) * 43758.5 % 1);
    const cut = Math.min(1, 0.34 / Math.max(0.6 * x + 0.8 * y, 0.05)); // (the same for each corner wherever it is met)
    p.setXYZ(i, x * out * cut * 1.15, y * out * cut * 0.8, z * out * cut);
  }
  g.deleteAttribute('uv');
  return g;
}

const TURN = 'mat3 turnBy(vec3 a, float t) { float s = sin(t), c = cos(t), k = 1.0 - c; return mat3(c + a.x * a.x * k, a.y * a.x * k + a.z * s, a.z * a.x * k - a.y * s, a.x * a.y * k - a.z * s, c + a.y * a.y * k, a.z * a.y * k + a.x * s, a.x * a.z * k + a.y * s, a.y * a.z * k - a.x * s, c + a.z * a.z * k); }';

/**
 * `count` pieces of `stuff`, seen up to `far` off. `place` (GLSL, after `pars`) sets each one's place in the world `p` and its
 * `size`, and may add to its `spin`; it has `aOwn`, four numbers of a piece's own from `rng`, `uTime`, `attributes` ({ name:
 * [its numbers, how many each] }) and `uniforms`. `update(time, ship)` each frame, `ship` where yours is.
 */
export function createPieces(count, stuff, rng, { attributes = {}, uniforms = {}, pars = '', place, far }) {
  const geometry = new THREE.InstancedBufferGeometry().copy(chip());
  geometry.setAttribute('aOwn', new THREE.InstancedBufferAttribute(Float32Array.from({ length: count * 4 }, () => rng.range(0, 1)), 4));
  for (const [name, [values, size]] of Object.entries(attributes)) geometry.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(values), size));
  geometry.instanceCount = count;
  const u = { ...uniforms, uTime: { value: 0 }, uShip: { value: new THREE.Vector3() }, uGrain: { value: grain.texture } };
  const cold = stuff === 'ice', [crust, heart] = PIECE_TONES[stuff].map((c) => `vec3(${c.join()})`);
  const material = new THREE.MeshStandardMaterial({ flatShading: true, roughness: cold ? 0.62 : stuff === 'metal' ? 0.5 : 0.9, metalness: stuff === 'metal' ? 0.6 : 0 });
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aOwn; uniform float uTime; uniform vec3 uShip; varying vec4 vPiece; varying float vHeart, vShade;\n${TURN}\n${pars}`)
      .replace('#include <begin_vertex>', /* glsl */ `
        vec3 p; float size, spin = aOwn.w * 40.0 + uTime * (aOwn.x - 0.5) * 1.6;
        ${place}
        float off = distance(p, cameraPosition);
        size *= smoothstep(off * 0.0015, off * 0.0035, size) // none so far off that it is only a speck
          * smoothstep(${far.toFixed(1)}, ${(far * 0.6).toFixed(1)}, off) * smoothstep(10.0 + size * 3.0, 30.0 + size * 5.0, distance(p, uShip)) * smoothstep(8.0 + size * 3.0, 24.0 + size * 6.0, off);
        vec3 transformed = p + turnBy(normalize(aOwn.xyz - 0.5), spin) * (position * vec3(1.0, 0.6 + 0.7 * aOwn.y, 0.7 + 0.5 * aOwn.z) * size);
        vPiece = vec4(position, size); vHeart = aOwn.z; vShade = 0.65 + 0.7 * aOwn.y;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uGrain; varying vec4 vPiece; varying float vHeart, vShade;')
      .replace('#include <color_fragment>', /* glsl */ `
        vec3 face = normalize(cross(dFdx(vPiece.xyz), dFdy(vPiece.xyz))), along = normalize(cross(face, vec3(0.31, 0.83, 0.47))); // broken on some of its faces, on most of them or none
        float bare = step(1.0 - 1.7 * vHeart, dot(face, normalize(vec3(0.6, 0.5, 0.62)))), rough_ = texture2D(uGrain, vec2(dot(vPiece.xyz, along), dot(vPiece.xyz, cross(face, along))) * vPiece.w * 0.14 + vHeart).z;
        diffuseColor.rgb = mix(${crust}, ${heart}, bare) * vShade * (0.45 + 1.1 * rough_);`)
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += diffuseColor.rgb * ${cold ? 'vec3(0.07, 0.10, 0.13)' : 'vec3(0.03)'};`)
      .replace('vec3 totalSpecular = reflectedLight.directSpecular', 'vec3 totalSpecular = min(reflectedLight.directSpecular, vec3(0.16))') // (a face turned to the star would glint as bright as a lamp, or a pickup)
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color = mix(directLight.color, vec3(dot(directLight.color, vec3(0.3, 0.5, 0.2))), 0.6);'));
  };
  material.customProgramCacheKey = () => `pieces ${stuff} ${place}`;
  const object = new THREE.Mesh(geometry, material);
  object.frustumCulled = false;
  return {
    object,
    update(time, ship) { u.uTime.value = time; u.uShip.value.copy(ship); },
    dispose() { geometry.dispose(); material.dispose(); },
  };
}
