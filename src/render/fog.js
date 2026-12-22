// The surface's fog, by distance from the camera, worn by the ground and its props, the sea and lava, the city's
// buildings, the sites, the landmark and the waterspouts. Enemies, ground targets, ships, the clouds and the other
// hazards still wear three's depth fog; a desert's storms haze by distance themselves (storm.js).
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
