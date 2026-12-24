// The paint of a wreck that burns: a broken capital's sections (capitalfight.js) and the ships a fleet battle leaves
// burning (fallen.js). One shader for both.
import * as THREE from 'three';
import { FILL_FACING, addFill } from './fill.js';


/**
 * A wreck's paint (its vertices' own colours), giving off `fill` of its own so its shape reads away from the star, with
 * torn rents in its plate still glowing, one to a few cells `rent` wide; with `heat` its geometry's `heat` (0 to 1 a
 * corner) is how far the fire on it lights the plate there.
 */
export function burntMaterial(rent, { fill = 0.2, heat = false } = {}) {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0.3 });
  material.userData.fill = { value: fill };
  material.userData.time = { value: 0 };
  material.userData.rent = { value: rent };
  if (heat) material.defines.HEAT = '';
  material.onBeforeCompile = patch;
  return material;
}
function patch(shader) {
  addFill(shader, this.userData.fill, `0.4 + 0.6 * ${FILL_FACING}`);
  shader.uniforms.uTime = this.userData.time;
  shader.uniforms.uRent = this.userData.rent;
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>
varying vec3 vAt;
#ifdef HEAT
attribute float heat;
varying float vHeat;
#endif`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>
vAt = position;
#ifdef HEAT
vHeat = heat;
#endif`);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>
varying vec3 vAt;
uniform float uTime, uRent;
#ifdef HEAT
varying float vHeat;
#endif`)
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  {
    // A few jagged rents still glowing: in each of a few cells, where a wavering plane cuts the plate.
    vec3 q = vAt / uRent, cell = floor( q ), f = fract( q ) - 0.5;
    float h = fract( sin( dot( cell, vec3( 12.9898, 78.233, 37.719 ) ) ) * 43758.5453 );
    if ( h > 0.82 ) {
      vec3 cut = normalize( fract( h * vec3( 13.0, 57.0, 91.0 ) ) - 0.5 );
      float d = abs( dot( f, cut ) + 0.05 * sin( f.x * 23.0 + h * 50.0 ) * sin( f.y * 19.0 + f.z * 29.0 ) );
      float glow = ( 1.0 - smoothstep( 0.012, 0.05, d ) ) * ( 1.0 - smoothstep( 0.25, 0.48, length( f ) ) );
      float beat = 0.7 + 0.3 * sin( uTime * ( 2.0 + 5.0 * h ) + h * 40.0 );
      totalEmissiveRadiance += vec3( 1.6, 0.46, 0.07 ) * glow * beat;
    }
#ifdef HEAT
    totalEmissiveRadiance += vec3( 0.62, 0.15, 0.025 ) * vHeat * vHeat * ( 0.8 + 0.2 * sin( uTime * 9.0 + vAt.x ) * sin( uTime * 5.3 + vAt.z ) ); // the fire's light on it
#endif
  }`);
}
