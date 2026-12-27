// A frame at Low quality: the scene drawn as if straight to the canvas, tone mapped and in the screen's colours, but
// into a multisampled buffer that smooths its edges, then copied to the canvas. The canvas could smooth them itself, but
// only for good, from the moment it is made, and High would pay for it on every whole screen it draws there.
// Where it has more pixels to draw than the window has points, but fewer than the display, the copy sharpens them too.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const READ = 'texture2D( tFrame, vUv ).rgb';
// How much each pixel is set off from the four beside it: less the nearer any of the five is to black or white, so that no
// edge gets a rim and no star a ring (AMD's contrast adaptive sharpening, on its cross alone).
const SHARPEN = 0.16;
const SHARP = `vec2 t = 1.0 / vec2( textureSize( tFrame, 0 ) );
  vec3 c = ${READ};
  vec3 n = texture2D( tFrame, vUv + vec2( 0.0, t.y ) ).rgb, s = texture2D( tFrame, vUv - vec2( 0.0, t.y ) ).rgb;
  vec3 e = texture2D( tFrame, vUv + vec2( t.x, 0.0 ) ).rgb, w = texture2D( tFrame, vUv - vec2( t.x, 0.0 ) ).rgb;
  vec3 low = min( c, min( min( n, s ), min( e, w ) ) ), high = max( c, max( max( n, s ), max( e, w ) ) );
  vec3 k = -${SHARPEN} * sqrt( clamp( min( low, 1.0 - high ) / max( high, 1e-4 ), 0.0, 1.0 ) );`;

/** The copy to the canvas, of the buffer as it is or sharpened. */
const copying = (texture, sharp) => new THREE.ShaderMaterial({
  uniforms: { tFrame: { value: texture } },
  vertexShader: 'varying vec2 vUv;\nvoid main() {\n  vUv = uv;\n  gl_Position = vec4( position.xy, 1.0, 1.0 );\n}',
  fragmentShader: `uniform sampler2D tFrame;\nvarying vec2 vUv;\nvoid main() {\n  ${sharp ? SHARP : ''}\n  gl_FragColor = vec4( ${sharp ? '( c + k * ( n + s + e + w ) ) / ( 1.0 + 4.0 * k )' : READ}, 1.0 );\n}`,
  blending: THREE.NoBlending,
  depthTest: false,
  depthWrite: false,
});

/** The Low frame: `target` is the buffer the scene is drawn into, `setSize(width, height)` is in device pixels, `sharpen(on)` its copy. */
export function createLowFrame() {
  // The canvas's own format, named or three would take the colour space for a texture's and convert twice.
  const target = new THREE.WebGLRenderTarget(1, 1, { samples: 4, resolveDepthBuffer: false, colorSpace: THREE.SRGBColorSpace, internalFormat: 'RGBA8' });
  target.isXRRenderTarget = true; // what tells three 0.170 to shade for a screen: tone mapped, in the texture's colour space
  const plain = copying(target.texture, false), sharp = copying(target.texture, true), copy = new FullScreenQuad(plain);
  return {
    target,
    setSize(width, height) { target.setSize(width, height); },
    sharpen(on) { copy.material = on ? sharp : plain; },
    render(renderer, scene, camera) {
      renderer.setRenderTarget(target);
      renderer.render(scene, camera); // resolved as it ends
      renderer.setRenderTarget(null);
      copy.render(renderer);
    },
  };
}
