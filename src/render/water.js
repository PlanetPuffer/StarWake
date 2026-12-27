// The sea's surface: rippled by a few layers of scrolling noise, deep blue looking down and the sky's colour at a
// grazing angle, a glint of the sun on it, and the radial fog, measured per pixel as the ground's is (see fog.js).
import * as THREE from 'three';
import { radialFog } from './fog.js';
import { SHADE_GLSL } from './groundshade.js';

const DEEP = 0x0e3a63; // the colour looking straight down…
const DIM = 0.42;      // how much of its colour a shadow takes
const CLEAR = 0.72;    // …through water this opaque, so the shallows show; at a grazing angle it is opaque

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

const FRAGMENT = (shaded) => /* glsl */ `
  uniform float uTime, uFine;
  uniform vec3 uSunDir, uSunColor, uHorizon, uDeep;
  varying vec3 vWorld;
  #include <fog_pars_fragment>

  ${shaded ? SHADE_GLSL : ''}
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
    float lit = 1.0;
    ${shaded ? `if (shadeShows(vWorld)) lit -= shadeAt(vWorld + vec3(3.0 * n.x, 0.0, 3.0 * n.z), vec3(0.0));` : ''}
    col *= 1.0 - ${DIM} * (1.0 - lit);
    col += lit * uSunColor * (pow(sun, 600.0) * 3.0 + pow(sun, 40.0) * 0.12);
    gl_FragColor = vec4(col, mix(${CLEAR.toFixed(2)}, 1.0, fresnel));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }`;

/**
 * The sea's material under a sky of `horizon` colour and a sun along `sunDir` of `sunColor`: `setTime(seconds)`
 * moves the ripples, `setQuality(quality)` drops the finest at 'low', by uniform. `shade`: the land's shadows, laid on it too (groundshade.js), or null.
 */
export function createWater({ horizon, sunDir, sunColor, shade = null }) {
  const material = radialFog(new THREE.ShaderMaterial({
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      uTime: { value: 0 }, uFine: { value: 1 },
      uSunDir: { value: sunDir }, uSunColor: { value: sunColor }, uHorizon: { value: horizon }, uDeep: { value: new THREE.Color(DEEP) }, ...shade?.uniforms,
    },
    vertexShader: VERTEX, fragmentShader: FRAGMENT(shade !== null), fog: true, transparent: true,
  }));
  return {
    material,
    setTime(seconds) { material.uniforms.uTime.value = seconds; },
    setQuality(quality) { material.uniforms.uFine.value = quality === 'low' ? 0 : 1; },
  };
}
