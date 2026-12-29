// Chips: broken pieces of a sector's own stuff, from a stone's crumbs to boulders, none with an edge longer than a ship's
// wing. One mesh, placed in its vertex shader; a chip shrinks to nothing as your ship comes to it, so none is flown through.
import * as THREE from 'three';

export const CHIP_COLORS = {
  rock: [[0.34, 0.30, 0.26], [0.50, 0.33, 0.20]], ice: [[0.75, 0.86, 0.92], [0.30, 0.52, 0.66]], metal: [[0.30, 0.26, 0.24], [0.62, 0.62, 0.64]], carbon: [[0.15, 0.145, 0.15], [0.28, 0.25, 0.22]],
};
/** A chip's shape: a small ball knocked flat on a few sides (20 faces, or 80 for blocks). */
function chip(detail) {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, v = new THREE.Vector3(), cuts = [];
  for (let i = 0; i < 7; i++) { const z = 1 - (2 * (i + 0.5)) / 7, a = i * 2.4, s = Math.sqrt(1 - z * z); cuts.push([new THREE.Vector3(s * Math.cos(a), z, s * Math.sin(a)), 0.55 + 0.3 * ((i * 0.618) % 1)]); }
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); let k = 1; for (const [n, far] of cuts) k = Math.min(k, far / Math.max(v.dot(n), 0.05)); v.multiplyScalar(k); p.setXYZ(i, v.x, v.y * 0.72, v.z * 0.9); }
  g.deleteAttribute('uv'); g.computeVertexNormals();
  return g;
}
const TURN = 'mat3 turnBy(vec3 a, float t) { float s = sin(t), c = cos(t), k = 1.0 - c; return mat3(c + a.x * a.x * k, a.y * a.x * k + a.z * s, a.z * a.x * k - a.y * s, a.x * a.y * k - a.z * s, c + a.y * a.y * k, a.z * a.y * k + a.x * s, a.x * a.z * k + a.y * s, a.y * a.z * k - a.x * s, c + a.z * a.z * k); }';

/**
 * `n` chips of `stuff`: `at` ([x, y, z, size]) for each, its place, or its place in a box that goes with the camera (`wrap`
 * as wide), which `where` (GLSL: `p` its place, `size`; the uniforms of `more`) may bend. Placed about `gfx`'s camera and clear of `ship()`.
 */
export function createChips(n, stuff, at, { gfx, ship, far = 260, wrap = 0, where = '', more = {}, detail = 0 }) {
  const g = new THREE.InstancedBufferGeometry().copy(chip(detail)), place = new Float32Array(n * 4), own = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { place.set(at(i), i * 4); own.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4); }
  g.setAttribute('aAt', new THREE.InstancedBufferAttribute(place, 4)); g.setAttribute('aOwn', new THREE.InstancedBufferAttribute(own, 4));
  g.instanceCount = n;
  const [a, b] = CHIP_COLORS[stuff], cold = stuff === 'ice';
  const u = { uTime: { value: 0 }, uShip: { value: new THREE.Vector3() }, uFar: { value: far }, uWrap: { value: wrap }, ...more };
  const material = new THREE.MeshStandardMaterial({ flatShading: true, roughness: cold ? 0.62 : stuff === 'metal' ? 0.5 : 0.9, metalness: stuff === 'metal' ? 0.6 : 0 });
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aAt, aOwn; uniform float uTime, uFar, uWrap; uniform vec3 uShip; varying vec3 vTone; ${Object.keys(more).map((k) => `uniform ${more[k].value.isVector4 ? 'vec4' : more[k].value.isVector3 ? 'vec3' : 'float'} ${k};`).join(' ')} ${TURN}`)
      .replace('#include <begin_vertex>', `
        vec3 p = aAt.xyz; float size = aAt.w;
        if (uWrap > 0.0) p = cameraPosition + mod(p - cameraPosition + uWrap * 0.5, uWrap) - uWrap * 0.5;
        ${where}
        float off = distance(p, cameraPosition);
        size *= smoothstep(uFar, uFar * 0.6, off) * smoothstep(5.0 + size * 2.0, 15.0 + size * 3.0, distance(p, uShip)) * smoothstep(4.0, 12.0, off);
        vec3 transformed = p + turnBy(normalize(aOwn.xyz - 0.5), aOwn.w * 40.0 + uTime * (aOwn.x - 0.5) * 1.6) * (position * vec3(1.0, 0.6 + 0.7 * aOwn.y, 0.7 + 0.5 * aOwn.z) * size);
        vTone = mix(vec3(${a}), vec3(${b}), step(0.62, aOwn.z)) * (0.65 + 0.7 * aOwn.y);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTone;').replace('#include <color_fragment>', 'diffuseColor.rgb = vTone;')
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += vTone * ${cold ? 'vec3(0.07, 0.10, 0.13)' : 'vec3(0.03)'};`)
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color = mix(directLight.color, vec3(dot(directLight.color, vec3(0.3, 0.5, 0.2))), 0.6);'));
  };
  material.customProgramCacheKey = () => `chips ${stuff} ${where}`;
  const mesh = new THREE.Mesh(g, material);
  mesh.frustumCulled = false;
  mesh.onBeforeRender = () => { u.uShip.value.copy(ship()); };
  return { object: mesh, u, update(time) { u.uTime.value = time; }, dispose() { g.dispose(); material.dispose(); } };
}
