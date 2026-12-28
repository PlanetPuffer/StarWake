// The mist that lies low in a forest world's valleys: thick on their floors, gone a little over the crowns, in banks that drift, and lit through
// by the sun where you look towards it. It is worked out in the shader of what stands in it, along the whole way from your eye, so it has no edge
// and no layer to draw. What fights you never wears it: a gun down there shows as clear as anywhere.
import * as THREE from 'three';
import { slowNoise } from '../planetlife/living.js';

/** Over the lowest ground, in units: where it is thickest, and how far up it falls to a third; how thick it is, and the most of anything it hides. */
export const MIST = Object.freeze({ foot: 4, falls: 17, thick: 0.0012, most: 0.72 });
const DRIFT = 9; // how fast its banks go down the wind

const PARS = /* glsl */ `uniform vec4 uMist; // its foot's height, one over how far up it falls to a third, how thick, the most
uniform vec3 uMistLit, uMistDim, uMistSun; uniform vec2 uMistAt; uniform sampler2D uMistBanks;
vec3 misted(vec3 col, vec3 way) { // way: from the eye to here, in the world
	float far = length(way), a = exp(-clamp((cameraPosition.y - uMist.x) * uMist.y, -1.5, 30.0)), b = exp(-clamp((cameraPosition.y + way.y - uMist.x) * uMist.y, -1.5, 30.0));
	float over = way.y * uMist.y, mean = abs(over) < 0.02 ? 0.5 * (a + b) : (a - b) / over; // its mean thickness along the way
	float bank = 0.12 + 2.0 * smoothstep(0.4, 0.68, texture2D(uMistBanks, (cameraPosition.xz + way.xz - uMistAt) / 1500.0).r);
	float hid = uMist.w * (1.0 - exp(-uMist.z * bank * max(0.0, far - 40.0) * mean / uMist.w));
	float to = max(0.0, dot(way / far, uMistSun));
	return mix(col, mix(uMistDim, uMistLit, 0.35 + 0.65 * pow(to, 5.0)), hid);
}
`;

/** The mist over `terrain` under a sun along `sunDir`, of `sun`'s colour, in the air's `horizon` (both read as they stand). `wear(material)`, one fogged by distance, before its first use; `update(time)`. */
export function createMist(terrain, sunDir, sun, horizon) {
  const { wind } = terrain.plan, low = Math.max(terrain.plan.liquid?.level ?? -Infinity, terrain.mean - 50);
  const uniforms = {
    uMist: { value: new THREE.Vector4(low + MIST.foot, 1 / MIST.falls, MIST.thick, MIST.most) }, uMistLit: { value: horizon.clone().lerp(sun, 0.4).multiplyScalar(1.25) },
    uMistDim: { value: horizon.clone().multiplyScalar(0.95) }, uMistSun: { value: sunDir }, uMistAt: { value: new THREE.Vector2() }, uMistBanks: { value: slowNoise() },
  };
  return {
    wear(material) {
      const before = material.onBeforeCompile, key = material.customProgramCacheKey();
      material.customProgramCacheKey = () => `${key}\nmist`;
      material.onBeforeCompile = (shader, renderer) => {
        before.call(material, shader, renderer);
        Object.assign(shader.uniforms, uniforms);
        const f = shader.fragmentShader.replace('void main() {', `${PARS}void main() {`).replace('#include <opaque_fragment>', 'outgoingLight = misted(outgoingLight, vFogPosition * mat3(viewMatrix));\n#include <opaque_fragment>');
        if (!f.includes('= misted(') || !f.includes(PARS)) throw new Error('the mist has nowhere to go in this shader');
        shader.fragmentShader = f;
      };
      return material;
    },
    update(time) { uniforms.uMistAt.value.set(Math.cos(wind), Math.sin(wind)).multiplyScalar(time * DRIFT); },
  };
}
