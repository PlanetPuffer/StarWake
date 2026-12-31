// The ground laid under a site's targets, as it is after years outdoors: plates each of its own tone with dark joints, a
// painted ring and ticks round the edge, scuffs, and the sand, snow or soil of the place blown in over it, so that it ends
// raggedly and not as a disc. A nest's has no plates: a stain, darker toward its middle. Read from the ground's own picture.
import * as THREE from 'three';
import { radialFog } from './fog.js';
import { RELIEF_MAPS } from './relief.js';

/** How much of its paving each ground has taken back, and how light its plates are: dark on ice, or a pale gun is lost there. */
const WORN = Object.freeze({ rocky: [0.4, 1.3], forest: [0.4, 1.3], ice: [0.3, 1.06], desert: [0.5, 1.3], lava: [0.35, 1.2], ocean: [0.4, 1.3], alien: [0.45, 1.2], city: [0.12, 1.3], shore: [0.5, 1.3] });

/** `geometry` (a pad's disc round (x, z), out to `radius`) told where on its pad each corner is, and whether a `nest` lies on it: what pavingMaterial reads. */
export function onPad(geometry, x, z, radius, nest) {
  const p = geometry.attributes.position, pad = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) pad.set([p.getX(i) - x, p.getZ(i) - z, radius, nest ? 1 : 0], i * 4);
  return geometry.setAttribute('pad', new THREE.BufferAttribute(pad, 4));
}

/** The paving of every site on a ground of `biome`. Drawn before all else that is see-through. */
export function pavingMaterial(biome) {
  const material = radialFog(new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }));
  const fogged = material.onBeforeCompile;
  material.onBeforeCompile = (shader) => {
    fogged(shader);
    Object.assign(shader.uniforms, { uSoftMap: { value: RELIEF_MAPS.soft }, uWorn: { value: new THREE.Vector2(...WORN[biome]) } });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 pad;\nvarying vec4 vPad;\nvarying vec2 vOn;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvPad = pad;\n\tvOn = position.xz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uSoftMap;\nuniform vec2 uWorn;\nvarying vec4 vPad;\nvarying vec2 vOn;')
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
	{
		float out_ = vPad.z - length(vPad.xy), pixel = max(length(fwidth(vPad.xy)), 0.02), seen = 1.0 - smoothstep(0.6, 3.0, pixel);
		float dirt = texture2D(uSoftMap, vOn / 47.0).b, grit = texture2D(uSoftMap, vOn / 11.0).b, drift = 0.7 * dirt + 0.3 * grit;
		if (vPad.w > 0.5) {
			diffuseColor.rgb *= 0.55 + 1.7 * dirt * grit + 0.35 * (1.0 - out_ / vPad.z);
		} else {
			vec2 q = vPad.xy / 9.0, f = abs(fract(q) - 0.5);
			float tone = fract(sin(dot(floor(q), vec2(127.1, 311.7))) * 43758.5453);
			diffuseColor.rgb *= uWorn.y * (0.84 + 0.3 * tone * seen) * (0.62 + 0.76 * dirt);
			diffuseColor.rgb *= 1.0 - 0.55 * seen * smoothstep(0.5 - (0.24 + pixel) / 9.0, 0.5 - 0.1 / 9.0, max(f.x, f.y));
			float ring = 1.0 - smoothstep(0.55, 0.55 + pixel, abs(out_ - vPad.z * 0.17)), way = atan(vPad.y, vPad.x) * 3.8197; // 24 ticks round it
			float tick = step(abs(fract(way) - 0.5), 0.07) * step(vPad.z * 0.17, out_) * step(out_, vPad.z * 0.17 + 3.0) * seen;
			diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.52, 0.3), 0.7 * max(ring, tick) * smoothstep(0.36, 0.46, grit));
		}
		// Taken back from its edge inward, and in drifts across it.
		float edge = smoothstep(0.0, 0.9, out_ - vPad.z * 0.2 * smoothstep(0.34, 0.7, drift) - 0.3);
		diffuseColor.a *= edge * (1.0 - 0.85 * uWorn.x * smoothstep(0.66 - 0.28 * uWorn.x, 0.8 - 0.28 * uWorn.x, drift));
	}`);
  };
  material.customProgramCacheKey = () => 'paving';
  return material;
}
