// The paint of a wreck that burns: a broken capital's sections (capitalfight.js) and the ships a fleet battle leaves
// burning (fallen.js). One shader for both.
import * as THREE from 'three';
import { FILL_FACING, addFill } from './fill.js';

const FILL = 0.2; // what a wreck gives off of its own, so its shape reads away from the star

/** A wreck's paint (its vertices' own colours), filled so it reads in the dark, with torn rents in its plate still glowing, one to a few cells `rent` wide. */
export function burntMaterial(rent) {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0.3 });
  material.userData.fill = { value: FILL };
  material.userData.time = { value: 0 };
  material.userData.rent = { value: rent };
  material.onBeforeCompile = patch;
  return material;
}
function patch(shader) {
  addFill(shader, this.userData.fill, `0.4 + 0.6 * ${FILL_FACING}`);
  shader.uniforms.uTime = this.userData.time;
  shader.uniforms.uRent = this.userData.rent;
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vAt;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position;');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vAt;\nuniform float uTime, uRent;')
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
  }`);
}
