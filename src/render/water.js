// The sea's surface: rippled by a few layers of scrolling noise, deep blue looking down and the sky's colour at a
// grazing angle, a glint of the sun on it, and the radial fog, measured per pixel as the ground's is (see fog.js).
import * as THREE from 'three';
import { radialFog } from './fog.js';
import { slowNoise } from './planetlife/living.js';

const DEEP = 0x0e3a63; // the colour looking straight down…
const CLEAR = 0.72;    // …through water this opaque, so the shallows show; at a grazing angle it is opaque

const BED = { wide: 4400, side: 300, deep: 45, span: 60 }; // the ground under the sea as a picture: how wide, how fine, how deep it is told and over how much

/** The depth of the sea over `terrain`, for its shore: drawn once. */
function bedOf(terrain) {
  const n = BED.side, data = new Uint8Array(n * n), level = terrain.plan.liquid.level;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) data[j * n + i] = 255 * Math.min(1, Math.max(0, (terrain.heightAt(((i + 0.5) / n - 0.5) * BED.wide, ((j + 0.5) / n - 0.5) * BED.wide) - level + BED.deep) / BED.span));
  const t = new THREE.DataTexture(data, n, n, THREE.RedFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true;
  return t;
}

const VERTEX = /* glsl */ `
  #include <fog_pars_vertex>
  varying vec3 vWorld;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vec4 mvPosition = viewMatrix * world;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;

const FRAGMENT = /* glsl */ `
  uniform float uTime, uFine;
  uniform vec3 uSunDir, uSunColor, uHorizon, uDeep;
  uniform sampler2D uBed, uSlow; uniform float uShore;
  varying vec3 vWorld;
  #include <fog_pars_fragment>

  float whash(vec2 p) {
    p = fract(p * vec2(0.3183099, 0.3678794) + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * (p.x + p.y));
  }
  float wnoise(vec2 x) {
    vec2 i = floor(x), f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(whash(i), whash(i + vec2(1.0, 0.0)), f.x), mix(whash(i + vec2(0.0, 1.0)), whash(i + vec2(1.0, 1.0)), f.x), f.y);
  }

  float footprint; // the sea one pixel covers here, in units
  // A layer of ripples repeating every period units, gone before a pixel covers half of it (finer, it would sparkle).
  float layer(vec2 p, float period, vec2 drift, float height) {
    return wnoise(p / period + drift * uTime) * height * (1.0 - smoothstep(0.25, 0.5, footprint / period));
  }
  float waves(vec2 p) {
    float h = layer(p, 28.0, vec2(0.05, 0.03), 1.0) + layer(p, 11.0, vec2(-0.06, 0.08), 0.45);
    if (uFine > 0.5) h += layer(p, 3.5, vec2(0.15, -0.11), 0.16) + layer(p, 1.3, vec2(-0.2, -0.17), 0.06);
    return h;
  }

  void main() {
    footprint = length(fwidth(vWorld)); // taken before any branch: derivatives inside one are undefined
    vec2 p = vWorld.xz;
    const float e = 0.4;
    float h = waves(p);
    vec3 n = normalize(vec3((h - waves(p + vec2(e, 0.0))) / e, 1.0, (h - waves(p + vec2(0.0, e))) / e));
    vec3 view = normalize(cameraPosition - vWorld);
    float fresnel = 0.02 + 0.98 * pow(1.0 - clamp(dot(n, view), 0.0, 1.0), 5.0);
    vec3 col = mix(uDeep, uHorizon, fresnel);
    float sun = max(dot(reflect(-view, n), uSunDir), 0.0);
    col += uSunColor * (pow(sun, 600.0) * 3.0 + pow(sun, 40.0) * 0.12);
    float clear = ${CLEAR.toFixed(2)}, foam = 0.0;
    if (uShore > 0.0) {
      vec2 at = p / ${BED.wide.toFixed(1)} + 0.5;
      float deep = max(abs(at.x - 0.5), abs(at.y - 0.5)) < 0.5 ? ${BED.deep.toFixed(1)} - texture2D(uBed, at).r * ${BED.span.toFixed(1)} : 60.0;
      vec4 wide = texture2D(uSlow, p / 1150.0 + uTime * 0.004), fine = texture2D(uSlow, p.yx / 116.0 + vec2(uTime * 0.012, -uTime * 0.009));
      float shoal = exp(-max(deep, 0.0) / 11.0), near = 1.0 - smoothstep(3.0, 21.0, deep), grain = 0.4 + 0.8 * texture2D(uSlow, p / 27.0).g;
      col = mix(col, vec3(0.05, 0.42, 0.42) * (0.55 + 0.6 * uSunDir.y), shoal * 0.85 * (1.0 - fresnel)); clear = mix(clear, 0.42, shoal);
      // Surf: lines of it come in over the shallows, one after another, and break up as they run out on the sand.
      float f = fract(deep / 6.5 + uTime * 0.26 + 2.5 * wide.r);
      foam = near * smoothstep(0.0, 0.1, f) * (1.0 - smoothstep(0.1, 0.5, f)) * smoothstep(0.25, 0.6, fine.g + 0.35 * near) + (1.0 - smoothstep(0.4, 2.6, deep)) * smoothstep(0.2, 0.6, fine.g + 0.2);
      // White horses, out where it is deep: they run down the wind in gusts.
      vec2 w = p + vec2(uTime * 7.0, uTime * 4.0);
      foam += (1.0 - near) * smoothstep(0.45, 0.75, wide.g) * smoothstep(0.7, 0.86, texture2D(uSlow, vec2((w.x * 0.8 + w.y * 0.6) / 62.0, (w.y * 0.8 - w.x * 0.6) / 230.0)).g) * smoothstep(0.35, 0.6, fine.g) * 0.8;
      foam = min(foam, 1.0) * grain;
      col = mix(col, uSunColor * 0.66 + uHorizon * 0.35, min(foam, 1.0));
    }
    gl_FragColor = vec4(col, max(min(foam, 1.0), mix(clear, 1.0, fresnel)));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }`;

/**
 * The sea's material under a sky of `horizon` colour and a sun along `sunDir` of `sunColor`: `setTime(seconds)`
 * moves the ripples, `setQuality(quality)` drops the finest, and the shore's surf, at 'low', by uniform.
 */
export function createWater({ horizon, sunDir, sunColor, terrain = null }) {
  const bed = terrain && !(globalThis.__lifeOff ?? '').match(/all|shore/) ? bedOf(terrain) : null;
  const material = radialFog(new THREE.ShaderMaterial({
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      uTime: { value: 0 }, uFine: { value: 1 },
      uSunDir: { value: sunDir }, uSunColor: { value: sunColor }, uHorizon: { value: horizon }, uDeep: { value: new THREE.Color(DEEP) },
      uBed: { value: bed }, uSlow: { value: bed && slowNoise() }, uShore: { value: bed ? 1 : 0 },
    },
    vertexShader: VERTEX, fragmentShader: FRAGMENT, fog: true, transparent: true,
  }));
  return {
    material,
    setTime(seconds) { material.uniforms.uTime.value = seconds; },
    setQuality(quality) { material.uniforms.uFine.value = quality === 'low' ? 0 : 1; material.uniforms.uShore.value = bed && quality !== 'low' ? 1 : 0; },
  };
}
