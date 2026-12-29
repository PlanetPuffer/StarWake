// The broken Gate far off, once the story is won: its shape, near black, with one white light at its way in. Drawn only into
// the sky's own picture as that is made (backdrop.js), so it costs nothing a frame.
import * as THREE from 'three';
import { SKY_GATE } from '../gen/skygate.js';
import { SKY_GATE_MASK } from '../gen/skygateshape.js';

const AT = 500;          // how far off it stands in the bake, inside the sky's sphere: only its angle shows
const LIGHT = 0.026;     // half the width of its light's glow, in the same tangents as SKY_GATE.wide

const vertexShader = /* glsl */ `
varying vec2 vAt;
void main() {
  vAt = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
// Multiplies the sky behind it down to nearly nothing, less so toward its lower side; and in alpha says it is solid.
const shapeShader = /* glsl */ `
uniform sampler2D uMask;
varying vec2 vAt;
void main() {
  float solid = texture2D(uMask, vec2(vAt.x, 1.0 - vAt.y)).r;
  float tone = mix(0.012, 0.035, clamp(vAt.y * 1.2 - vAt.x * 0.4, 0.0, 1.0));
  gl_FragColor = vec4(vec3(mix(1.0, tone, solid)), 2.0 * solid);
}`;
const lightShader = /* glsl */ `
varying vec2 vAt;
void main() {
  float r = length(vAt - 0.5) * 2.0;
  float core = 1.0 - smoothstep(0.1, 0.24, r);
  float glow = pow(max(0.0, 1.0 - r), 3.0);
  gl_FragColor = vec4(vec3(0.95, 0.98, 1.0) * (core * 1.8 + glow * 0.18), 1.0);
}`;

/** The mask as a texture: the runs filled out, a byte a pixel. */
function maskTexture({ wide, high, runs }) {
  const bytes = new Uint8Array(wide * high);
  let at = 0;
  runs.split('.').forEach((run, i) => {
    const n = parseInt(run, 36);
    if (i % 2) bytes.fill(255, at, at + n);
    at += n;
  });
  const texture = new THREE.DataTexture(bytes, wide, high, THREE.RedFormat);
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

let made = null; // its two planes, made once and kept: their programs stay compiled for the next sector's bake
function planes() {
  const plane = (wide, high, order, params) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(wide * AT, high * AT), new THREE.ShaderMaterial({ vertexShader, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, ...params }));
    mesh.renderOrder = order;
    mesh.frustumCulled = false;
    return mesh;
  };
  return (made ??= [
    plane(SKY_GATE.wide, SKY_GATE.wide * (SKY_GATE_MASK.high / SKY_GATE_MASK.wide), 1,
      { fragmentShader: shapeShader, uniforms: { uMask: { value: maskTexture(SKY_GATE_MASK) } }, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor }),
    plane(2 * LIGHT, 2 * LIGHT, 2,
      { fragmentShader: lightShader, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }),
  ]);
}

/** It in the direction `way`, to be drawn into a sky's bake after the sky: nothing of it is the sector's own to free. */
export function createSkyGate(way) {
  const object = new THREE.Group();
  object.position.fromArray(way).multiplyScalar(AT);
  object.lookAt(0, 0, 0);
  object.rotateZ(SKY_GATE.turn);
  object.add(...planes().map((mesh) => mesh.clone()));
  return object;
}
