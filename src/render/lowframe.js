// A frame at Low quality: the scene drawn as if straight to the canvas, tone mapped and in the screen's colours, but
// into a multisampled buffer that smooths its edges, then copied to the canvas. The canvas could smooth them itself, but
// only for good, from the moment it is made, and High would pay for it on every whole screen it draws there.
// Where it has more pixels to draw than the window has points, but fewer than the display, the copy sharpens them too.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { SHARPENED, sharpness } from './sharpen.js';

/** The copy to the canvas. The buffer holds what the screen shows already, so it is set off as it is (sharpen.js). */
const copying = (texture) => new THREE.ShaderMaterial({
  uniforms: { tFrame: { value: texture }, uSharp: { value: new THREE.Vector3() } }, // a pixel, and how much it is set off
  vertexShader: 'varying vec2 vUv;\nvoid main() {\n  vUv = uv;\n  gl_Position = vec4( position.xy, 1.0, 1.0 );\n}',
  fragmentShader: `uniform sampler2D tFrame;
uniform vec3 uSharp;
varying vec2 vUv;
${SHARPENED}
vec3 read(vec2 uv) { return texture2D( tFrame, uv ).rgb; }
void main() {
  vec3 c = read(vUv);
  if (uSharp.z > 0.0) c = sharpened(c, read(vUv + vec2(0.0, uSharp.y)), read(vUv - vec2(0.0, uSharp.y)), read(vUv + vec2(uSharp.x, 0.0)), read(vUv - vec2(uSharp.x, 0.0)), uSharp.z);
  gl_FragColor = vec4( c, 1.0 );
}`,
  blending: THREE.NoBlending,
  depthTest: false,
  depthWrite: false,
});

/**
 * The Low frame: `target` is the buffer the scene is drawn into. `setSize(width, height, ratio, shown)` as High's: the canvas's
 * size and how many of its pixels, and of the display's, go to a point each way. At one pixel a point nothing is set off.
 */
export function createLowFrame() {
  // The canvas's own format, named or three would take the colour space for a texture's and convert twice.
  const target = new THREE.WebGLRenderTarget(1, 1, { samples: 4, resolveDepthBuffer: false, colorSpace: THREE.SRGBColorSpace, internalFormat: 'RGBA8' });
  target.isXRRenderTarget = true; // what tells three 0.170 to shade for a screen: tone mapped, in the texture's colour space
  const material = copying(target.texture), copy = new FullScreenQuad(material);
  return {
    target,
    setSize(width, height, ratio = 1, shown = ratio) {
      target.setSize(width, height);
      material.uniforms.uSharp.value.set(1 / width, 1 / height, ratio > 1 ? sharpness(shown / ratio) : 0);
    },
    render(renderer, scene, camera) {
      renderer.setRenderTarget(target);
      renderer.render(scene, camera); // resolved as it ends
      renderer.setRenderTarget(null);
      copy.render(renderer);
    },
  };
}
