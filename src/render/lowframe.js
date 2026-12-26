// A frame at Low quality: the scene drawn as if straight to the canvas, tone mapped and in the screen's colours, but
// into a multisampled buffer that smooths its edges, then copied to the canvas. The canvas could smooth them itself, but
// only for good, from the moment it is made, and High would pay for it on every whole screen it draws there.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

/** The Low frame: `target` is the buffer the scene is drawn into, `setSize(width, height)` is in device pixels. */
export function createLowFrame() {
  // The canvas's own format, named or three would take the colour space for a texture's and convert twice.
  const target = new THREE.WebGLRenderTarget(1, 1, { samples: 4, resolveDepthBuffer: false, colorSpace: THREE.SRGBColorSpace, internalFormat: 'RGBA8' });
  target.isXRRenderTarget = true; // what tells three 0.170 to shade for a screen: tone mapped, in the texture's colour space
  const copy = new FullScreenQuad(new THREE.ShaderMaterial({
    uniforms: { tFrame: { value: target.texture } },
    vertexShader: 'varying vec2 vUv;\nvoid main() {\n  vUv = uv;\n  gl_Position = vec4( position.xy, 1.0, 1.0 );\n}',
    fragmentShader: 'uniform sampler2D tFrame;\nvarying vec2 vUv;\nvoid main() {\n  gl_FragColor = vec4( texture2D( tFrame, vUv ).rgb, 1.0 );\n}',
    blending: THREE.NoBlending,
    depthTest: false,
    depthWrite: false,
  }));
  return {
    target,
    setSize(width, height) { target.setSize(width, height); },
    render(renderer, scene, camera) {
      renderer.setRenderTarget(target);
      renderer.render(scene, camera); // resolved as it ends
      renderer.setRenderTarget(null);
      copy.render(renderer);
    },
  };
}
