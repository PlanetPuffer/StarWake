// The surface's fog, by distance from the camera, worn by the ground and its props, the sea and lava, the city's
// buildings, the sites, the landmark and the waterspouts. Enemies, ground targets, ships and the other hazards still wear
// three's depth fog; a desert's storms (storm.js), the clouds (skyclouds.js) and the far war (farwar.js) haze themselves.
import * as THREE from 'three';

// The radial fog's distance is taken per pixel from the view position: a distance is not linear across a triangle,
// so one interpolated from a big triangle's far corners would fog its near pixels as deep as its far ones.
const FOG_PARS_VERTEX = '#ifdef USE_FOG\n\tvarying vec3 vFogPosition;\n#endif';
const FOG_VERTEX = '#ifdef USE_FOG\n\tvFogPosition = mvPosition.xyz;\n#endif';
const FOG_PARS_FRAGMENT = THREE.ShaderChunk.fog_pars_fragment.replace('varying float vFogDepth;', 'varying vec3 vFogPosition;');
const FOG_FRAGMENT = '#ifdef USE_FOG\n\tfloat vFogDepth = length( vFogPosition );\n#endif\n#include <fog_fragment>';
if (!FOG_PARS_FRAGMENT.includes('vFogPosition')) throw new Error("three's fog chunk no longer declares vFogDepth");

/**
 * `material`, fogged by distance from the camera rather than by depth along the view, so the ground's far edge is
 * as deep in the fog at the sides of the screen as straight ahead. Returns it.
 */
export function radialFog(material) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <fog_pars_vertex>', FOG_PARS_VERTEX).replace('#include <fog_vertex>', FOG_VERTEX);
    shader.fragmentShader = shader.fragmentShader.replace('#include <fog_pars_fragment>', FOG_PARS_FRAGMENT).replace('#include <fog_fragment>', FOG_FRAGMENT);
  };
  return material;
}

/**
 * `color` as the film curve shows it (three's ACES, at an exposure of 1). On High the whole picture goes through the curve;
 * on Low each material does and three then lays its fog over the result, so there the fog must be given its colour as seen
 * to meet a sky that is not.
 */
export function filmed({ r, g, b }) {
  const k = 1 / 0.6, curve = (v) => (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.4329510) + 0.238081);
  const x = curve(k * (0.59719 * r + 0.35458 * g + 0.04823 * b)), y = curve(k * (0.07600 * r + 0.90834 * g + 0.01566 * b)), z = curve(k * (0.02840 * r + 0.13383 * g + 0.83777 * b));
  return new THREE.Color(1.60475 * x - 0.53108 * y - 0.07367 * z, -0.10208 * x + 1.10813 * y - 0.00605 * z, -0.00327 * x - 0.07276 * y + 1.07602 * z);
}
