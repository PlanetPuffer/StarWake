/**
 * Keeps added light from touching the alpha of what `renderer` draws on. Three adds the source's alpha along with its light, and a
 * flame or a glow is alpha 1 where it adds none: on a see-through canvas (preview.js) that shows the pane black there, and in the
 * game a front of sound could not mark by its alpha what is to be bent (highframe.js BEND). Set on the context, as every additive
 * layer of any ship or show goes through it.
 */
export function addLightOnly(renderer) {
  const gl = renderer.getContext(), blendFunc = gl.blendFunc.bind(gl);
  gl.blendFunc = (from, to) => (to === gl.ONE ? gl.blendFuncSeparate(from, to, gl.ZERO, gl.ONE) : blendFunc(from, to));
}
