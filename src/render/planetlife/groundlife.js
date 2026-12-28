// What moves over the ground itself, laid on whatever material it wears: the clouds' shadows sliding over it, and each planet's own: gusts
// through the green, sand or snow blowing low over the level, heat or light running along the glowing cracks. All of it in the scene's own
// light. On Low none of it is worked out.
import * as THREE from 'three';
import { slowNoise } from './living.js';

/** Per planet: how dark a cloud's shadow is and how much of the sky is cloud; how strong its gusts, or the light along its cracks; what blows over the level (its colour, how solid). */
export const GROUND_LIFE = Object.freeze({
  rocky: { dark: 0.62, cover: 0.46, gust: 0.75 }, forest: { dark: 0.55, cover: 0.42, gust: 0.7 }, ocean: { dark: 0.55, cover: 0.4, gust: 0.7 },
  desert: { dark: 0.3, cover: 0.36, blow: [0.86, 0.64, 0.38, 0.5] }, ice: { dark: 0.5, cover: 0.46, blow: [0.6, 0.68, 0.78, 0.6] },
  lava: { dark: 0.3, cover: 0.5, pulse: 1.5 }, alien: { dark: 0.5, cover: 0.46, pulse: 1.8 }, city: { dark: 0.5, cover: 0.46 },
});
const PARS = 'uniform float uLifeTime, uLifeOn; uniform sampler2D uSlow; uniform vec2 uAir, uShade, uGust; uniform vec4 uBlow;\n';
const LAID = /* glsl */ `#include <lights_fragment_end>
	if (uLifeOn > 0.5) {
		vec3 lifeAt = cameraPosition + vFogPosition * mat3(viewMatrix); vec2 w = vec2(dot(lifeAt.xz, uAir), dot(lifeAt.xz, vec2(-uAir.y, uAir.x))); // down the wind, across it
		float cloud = uShade.x * smoothstep(uShade.y - 0.09, uShade.y + 0.09, texture2D(uSlow, vec2(w.x - uLifeTime * 42.0, w.y) / 2900.0).r);
		reflectedLight.directDiffuse *= 1.0 - cloud;
		float level = smoothstep(0.72, 0.9, (normal * mat3(viewMatrix)).y);
		if (uGust.x > 0.0) { // gusts through what grows: bands that run down the wind
			float g = texture2D(uSlow, vec2((w.x - uLifeTime * 55.0) / 620.0, w.y / 1100.0)).g, green = smoothstep(0.02, 0.09, diffuseColor.g - max(diffuseColor.r, diffuseColor.b) + 0.05);
			float k = 1.0 + uGust.x * level * green * (smoothstep(0.45, 0.8, g) * 1.5 - 0.3); reflectedLight.directDiffuse *= k; reflectedLight.indirectDiffuse *= k;
		}
		#if NUM_DIR_LIGHTS > 0 && NUM_HEMI_LIGHTS > 0
		if (uBlow.a > 0.0) { // sand or snow low over the level, in long streams
			float s = texture2D(uSlow, vec2((w.x - uLifeTime * 95.0) / 1500.0, w.y / 210.0 + 0.02 * sin(w.x / 90.0))).g, wide = texture2D(uSlow, vec2(w.x - uLifeTime * 60.0, w.y) / 1500.0).r;
			float b = uBlow.a * level * smoothstep(0.52, 0.8, s) * smoothstep(0.35, 0.6, wide);
			#ifdef USE_COLOR_ALPHA
			b *= 0.15 + 0.85 * vColor.a; // little of it over what a battle has torn up (surface.js tear)
			#endif
			reflectedLight.directDiffuse = mix(reflectedLight.directDiffuse, uBlow.rgb * (0.44 * directionalLights[0].color * (1.0 - cloud) + 0.33 * hemisphereLights[0].skyColor), b);
		}
		#endif
		#ifdef HAS_CRACKS
		if (uGust.y > 0.0) { float r = fract(texture2D(uSlow, w / 1400.0).r * 5.0 - uLifeTime * 0.16); totalEmissiveRadiance += crackGlow * (uGust.y * smoothstep(0.0, 0.12, r) * (1.0 - smoothstep(0.12, 0.5, r)) - 0.25); }
		#endif
	}`;

/** `material` (fogged by distance, see fog.js), before its first use, with what moves over a planet's ground; `shared`: the uniforms all life reads. */
export function groundLife(material, shared, { biome, wind }) {
  const k = GROUND_LIFE[biome], before = material.onBeforeCompile, key = material.customProgramCacheKey();
  const uniforms = {
    uLifeTime: shared.uLifeTime, uLifeOn: shared.uLifeOn, uSlow: { value: slowNoise() }, uAir: { value: new THREE.Vector2(Math.cos(wind), Math.sin(wind)) },
    uShade: { value: new THREE.Vector2(k.dark, 1 - k.cover) }, uBlow: { value: new THREE.Vector4(...(k.blow ?? [0, 0, 0, 0])) }, uGust: { value: new THREE.Vector2(k.gust ?? 0, k.pulse ?? 0) },
  };
  material.customProgramCacheKey = () => `${key}\nground life`;
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    const laid = shader.fragmentShader.replace('void main() {', `${/vec3 crackGlow/.test(shader.fragmentShader) ? '#define HAS_CRACKS\n' : ''}${PARS}void main() {`).replace('#include <lights_fragment_end>', LAID);
    if (!laid.includes('lifeAt') || !laid.includes(PARS)) throw new Error('ground life has nowhere to go in this shader');
    shader.fragmentShader = laid;
  };
}
