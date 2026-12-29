// The light where a Ghost will come out of its phase jump (ghostview.js): a streak as it opens, a bright core as it is about to
// land, a ring round it closing all the while; it goes out over a moment once the ship is there. One quad turned to the eye.
import * as THREE from 'three';

const WIDE = 34;    // how far off its middle its ring opens
const GOES = 0.35;  // s: how long it takes to go out
const FAR = 0.085;   // it never looks smaller than this share of how far off it is, so it is found from afar

const vertex = /* glsl */`
uniform float uWide;
varying vec2 vAt;
void main() {
  vAt = position.xy;
  vec4 middle = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  middle.xy += position.xy * max(uWide, -middle.z * ${FAR.toFixed(2)});
  gl_Position = projectionMatrix * middle;
}`;
const fragment = /* glsl */`
uniform float uOpen, uLeft;
varying vec2 vAt;
void main() {
  float r = length(vAt), edge = max(0.0, 1.0 - r);
  float ring = exp(-abs(r - mix(0.85, 0.12, uOpen)) * 26.0) * edge * 2.0;
  float core = exp(-r * r * mix(60.0, 22.0, uOpen)) * mix(0.55, 1.1, uOpen * uOpen);
  float flare = exp(-abs(vAt.y) * 60.0) * edge * edge * mix(0.7, 1.4, uOpen); // a streak across it, there from the first: what the eye catches
  float haze = edge * edge * edge * mix(0.2, 0.42, uOpen);
  gl_FragColor = vec4((vec3(0.45, 0.68, 1.15) * (ring + haze) + vec3(0.9, 1.0, 1.2) * (core + flare)) * uLeft, 1.0);
}`;

/** `update(at, open, since)` each frame: it stands at `at`, `open` of the way (0: not yet), or went out `since` ago. */
export function createJumpLight(group) {
  const geometry = new THREE.PlaneGeometry(2, 2), material = new THREE.ShaderMaterial({
    uniforms: { uWide: { value: WIDE }, uOpen: { value: 0 }, uLeft: { value: 0 } },
    vertexShader: vertex, fragmentShader: fragment, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  });
  const mesh = new THREE.Mesh(geometry, material), { uOpen, uLeft } = material.uniforms;
  mesh.name = 'jump light';
  mesh.frustumCulled = false; // its corners are the eye's
  group.add(mesh); // drawn, though nothing of it shows, until the first `update`: its shader is compiled before it is needed
  return {
    mesh,
    update(at, open, since) {
      uOpen.value = open > 0 ? Math.min(1, open) : 1;
      uLeft.value = open > 0 ? Math.min(1, 6 * open) : Math.max(0, 1 - since / GOES);
      mesh.visible = uLeft.value > 0;
      if (mesh.visible) mesh.position.copy(at);
    },
    dispose() {
      mesh.removeFromParent();
      geometry.dispose();
      material.dispose();
    },
  };
}
