// The lamps the rogues work by in their space (gen/roguework.js `lamps`), worked out once into one small volume of light: at
// each place how much there is and which way it comes from, so a surface pays one read however many there are.
import * as THREE from 'three';

const CELL = 28, SIDES = Object.freeze([112, 56, 112]); // a cell, and the most of them each way: past those the cells are larger
const TONE = Object.freeze([1, 0.76, 0.5]); // warm

/** `lamps`' light (`[{ at, reach, power }]`): `uniforms` for LAMPS_GLSL, `dispose()`. */
export function lampLight(lamps) {
  const low = new THREE.Vector3(Infinity, Infinity, Infinity), high = low.clone().negate(), at = new THREE.Vector3(), half = THREE.DataUtils.toHalfFloat;
  for (const { at: p, reach } of lamps) { low.min(at.fromArray(p).subScalar(reach + CELL)); high.max(at.fromArray(p).addScalar(reach + CELL)); }
  const size = high.sub(low), n = SIDES.map((most, i) => Math.min(most, Math.ceil(size.getComponent(i) / CELL))), cell = n.map((c, i) => size.getComponent(i) / c), sum = new Float32Array(n[0] * n[1] * n[2] * 4);
  for (const { at: p, reach, power } of lamps) {
    const [from, to] = [-1, 1].map((s) => p.map((v, i) => Math.min(n[i] - 1, Math.max(0, Math.floor((v + s * reach - low.getComponent(i)) / cell[i])))));
    for (let z = from[2]; z <= to[2]; z++) for (let y = from[1]; y <= to[1]; y++) for (let x = from[0]; x <= to[0]; x++) {
      at.set(low.x + (x + 0.5) * cell[0], low.y + (y + 0.5) * cell[1], low.z + (z + 0.5) * cell[2]).sub(_p.fromArray(p)).negate();
      const d = at.length(), fades = Math.max(0, 1 - (d / reach) ** 2), light = (power * fades * fades) / (1 + (d / 60) ** 2), i = 4 * (x + n[0] * (y + n[1] * z));
      at.multiplyScalar(light / Math.max(d, CELL / 2));
      sum[i] += at.x; sum[i + 1] += at.y; sum[i + 2] += at.z; sum[i + 3] += light;
    }
  }
  const map = new THREE.Data3DTexture(Uint16Array.from(sum, half), ...n);
  Object.assign(map, { format: THREE.RGBAFormat, type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, needsUpdate: true }); // (past its edge nothing: its outer cells are dark)
  return { uniforms: { uLamps: { value: map }, uLampLow: { value: low }, uLampSize: { value: size } }, dispose: () => map.dispose() };
}
const _p = new THREE.Vector3();

/** `lamplight(at, face)`: their light on a surface at `at` that faces `face`. */
export const LAMPS_GLSL = /* glsl */ `
uniform sampler3D uLamps;
uniform vec3 uLampLow, uLampSize;
vec3 lamplight(vec3 at, vec3 face) { vec4 l = textureLod(uLamps, (at - uLampLow) / uLampSize, 0.0); return vec3(${TONE.map((v) => v.toFixed(2)).join(', ')}) * max(0.0, 0.2 * l.a + 0.8 * dot(l.xyz, face)); }`;
