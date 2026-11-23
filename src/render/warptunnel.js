// The warp tunnel: the inside of the jump between sectors, round the camera while the route screen is up. Streaks of
// light in the speed streaks' cyan and a violet run past toward the camera down a tube along its line of sight.
import * as THREE from 'three';

const RADIUS = 30;
const LENGTH = 600;
const BEHIND = 20; // how far the tube reaches behind the camera
const COLUMNS = 72; // streak lanes round the tube

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = vec2(uv.x, 1.0 - uv.y); // the geometry's uv.y is 1 at the camera's end
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// vUv.x runs round the tube, vUv.y from the camera's end (0) to the far end (1). Each lane has its own speed, length
// and colour; a streak's bright head leads it toward the camera, and the far end fades into the dark.
const fragmentShader = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  float hash(float n) { return fract(sin(n) * 43758.5453); }
  void main() {
    float lane = floor(vUv.x * ${COLUMNS}.0);
    float h = hash(lane), k = hash(lane + 17.0);
    float t = fract(vUv.y * (2.0 + 4.0 * h) + uTime * (0.5 + 0.9 * k) + 10.0 * h);
    float streak = smoothstep(0.0, 0.03, t) * pow(1.0 - t, 6.0);
    float across = pow(1.0 - abs(fract(vUv.x * ${COLUMNS}.0) - 0.5) * 2.0, 2.0);
    float depth = smoothstep(0.0, 0.08, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
    vec3 cyan = vec3(0.75, 0.9, 1.0), violet = vec3(0.55, 0.3, 1.0);
    vec3 color = mix(cyan, violet, hash(lane + 41.0));
    float haze = 0.04 + 0.03 * sin(vUv.x * 18.85 + uTime * 0.7 + vUv.y * 9.0);
    gl_FragColor = vec4(color * (streak * across * 1.3 + haze) * depth, 1.0);
  }
`;

/** The tunnel, hidden: parent it to the camera and show it for the warp. `update(time)` each frame while it shows. */
export function createWarpTunnel() {
  const geometry = new THREE.CylinderGeometry(RADIUS, RADIUS, LENGTH, 48, 1, true);
  geometry.rotateX(Math.PI / 2); // the tube's top toward the camera, its far end down −Z
  const material = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader,
    fragmentShader,
    side: THREE.BackSide,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const object = new THREE.Mesh(geometry, material);
  object.position.z = BEHIND - LENGTH / 2;
  object.frustumCulled = false;
  object.visible = false;
  return {
    object,
    update(time) { material.uniforms.uTime.value = time; },
    dispose() { geometry.dispose(); material.dispose(); },
  };
}
