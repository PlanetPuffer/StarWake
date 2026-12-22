// A fill: a share of a material's own paint given off as light, so a face turned from the sun still shows. One piece of
// shader for every hull that wants one (a capital's, a ground target's): each patch names how the light falls over it.

/** `normal` against the view (0 to 1) and against the sky, as GLSL, for a fill's `shape`. */
export const FILL_FACING = 'saturate( dot( normal, normalize( vViewPosition ) ) )';
export const FILL_SKYWARD = 'saturate( dot( normal, ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ) )';

/**
 * Add to a standard material's `shader` (in onBeforeCompile) the fill `fill` (a `{ value }` uniform): the paint,
 * times it, times `shape` (a GLSL float expression).
 */
export function addFill(shader, fill, shape) {
  shader.uniforms.uFill = fill;
  shader.fragmentShader = shader.fragmentShader
    .replace('uniform vec3 emissive;', 'uniform vec3 emissive;\nuniform float uFill;')
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += diffuseColor.rgb * uFill * ( ${shape} );`);
}
