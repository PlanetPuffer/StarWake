// What moves over the ground itself, laid on whatever material it wears: the clouds' shadows sliding over it, and each planet's own:
// gusts through the green, sand or snow blowing low over the level, heat or light running along the glowing cracks. Two reads a pixel.
import * as THREE from 'three';
import { slowNoise } from './living.js';

/** Per planet: how dark a cloud's shadow is and how much of the sky is cloud, and what the wind does. */
const KINDS = {
  rocky: { dark: 0.62, cover: 0.46, gust: 0.75 }, ocean: { dark: 0.55, cover: 0.4, gust: 0.7 }, desert: { dark: 0.3, cover: 0.36, blow: [0.95, 0.72, 0.44, 0.6] }, ice: { dark: 0.5, cover: 0.46, blow: [0.86, 0.93, 1.0, 0.75] },
  lava: { dark: 0.3, cover: 0.5, pulse: 1.5 }, alien: { dark: 0.5, cover: 0.46, pulse: 1.8 }, city: { dark: 0.5, cover: 0.46 },
};
export function groundLife(material, shared, { biome, wind }) {
  const k = KINDS[biome] ?? KINDS.city, before = material.onBeforeCompile, key = material.customProgramCacheKey();
  const uniforms = { uTime: shared.uTime, uSlow: { value: slowNoise() }, uAir: { value: new THREE.Vector2(Math.cos(wind), Math.sin(wind)) }, uShade: { value: new THREE.Vector2(k.dark, 1 - k.cover) }, uBlow: { value: new THREE.Vector4(...(k.blow ?? [0, 0, 0, 0])) }, uGust: { value: new THREE.Vector2(k.gust ?? 0, k.pulse ?? 0) } };
  material.customProgramCacheKey = () => `${key}\nground life`;
  material.onBeforeCompile = (shader, renderer) => {
    before?.call(material, shader, renderer);
    for (const [name, u] of Object.entries(uniforms)) shader.uniforms[name] ??= u;
    const own = /uniform float uTime;/.test(shader.fragmentShader) ? '' : 'uniform float uTime;';
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', `${own} uniform sampler2D uSlow; uniform vec2 uAir, uShade, uGust; uniform vec4 uBlow;\nvoid main() {`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      { vec3 lw = cameraPosition + vFogPosition * mat3(viewMatrix); vec2 w = vec2(dot(lw.xz, uAir), dot(lw.xz, vec2(-uAir.y, uAir.x)));
        float cloud = smoothstep(uShade.y - 0.09, uShade.y + 0.09, texture2D(uSlow, vec2(w.x - uTime * 42.0, w.y) / 2900.0).r);
        reflectedLight.directDiffuse *= 1.0 - uShade.x * cloud;
        float level = smoothstep(0.72, 0.9, (normal * mat3(viewMatrix)).y);
        if (uGust.x > 0.0) { // gusts through what grows: bands that run down the wind
          float g = texture2D(uSlow, vec2((w.x - uTime * 55.0) / 620.0, w.y / 1100.0)).g, green = smoothstep(0.02, 0.09, diffuseColor.g - max(diffuseColor.r, diffuseColor.b) + 0.05);
          float k = 1.0 + uGust.x * level * green * (smoothstep(0.45, 0.8, g) * 1.5 - 0.3); reflectedLight.directDiffuse *= k; reflectedLight.indirectDiffuse *= k; }
        if (uBlow.a > 0.0) { // sand or snow low over the level, in long streams
          float s = texture2D(uSlow, vec2((w.x - uTime * 95.0) / 1500.0, w.y / 210.0 + 0.02 * sin(w.x / 90.0))).g, wide = texture2D(uSlow, vec2(w.x - uTime * 60.0, w.y) / 1500.0).r;
          float b = uBlow.a * level * smoothstep(0.52, 0.8, s) * smoothstep(0.35, 0.6, wide); vec3 sun = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
          reflectedLight.directDiffuse = mix(reflectedLight.directDiffuse, uBlow.rgb * (0.25 + 0.75 * (1.0 - uShade.x * cloud)), b); }
        if (uGust.y > 0.0) { float r = fract(texture2D(uSlow, w / 1400.0).r * 5.0 - uTime * 0.16); totalEmissiveRadiance *= 0.75 + uGust.y * smoothstep(0.0, 0.12, r) * (1.0 - smoothstep(0.12, 0.5, r)); }
      }`);
  };
  return material;
}
