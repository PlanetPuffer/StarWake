// The stars as the ship jumps: a tube of points round the camera's line of sight that stretch into streaks and rush past,
// then shorten to points again as it drops out (see jump.js). They are drawn as strips a few pixels wide, turned to the
// screen: a line would be one pixel at any size.
import * as THREE from 'three';

const COUNT = 420;
const NEAR = 7, FAR = 190; // how far from the line of sight they lie: never on the ship
const DEPTH = 700;         // the length of tube they fill, ahead of the camera
const LONGEST = 420;       // a streak's length at full stretch
const WIDE = 1.5;          // half a strip's width, in thousandths of the screen's height

const vertexShader = /* glsl */ `
  attribute vec4 star; // where it is, and how bright
  uniform float uTravel, uStretch, uAspect;
  varying vec2 vAt;
  varying float vShine;
  void main() {
    float z = mod(star.z + uTravel, ${DEPTH}.0) - ${DEPTH}.0;
    vec4 head = projectionMatrix * modelViewMatrix * vec4(star.xy, min(z, -1.0), 1.0);
    vec4 tail = projectionMatrix * modelViewMatrix * vec4(star.xy, min(z, -1.0) - ${LONGEST}.0 * uStretch, 1.0);
    vec2 a = head.xy / head.w, b = tail.xy / tail.w;
    vec2 way = (a - b) * vec2(uAspect, 1.0);
    float far = length(way);
    way = far > 1e-5 ? way / far : vec2(1.0, 0.0);
    float wide = ${(WIDE / 1000).toFixed(4)} * 2.0 * (0.6 + star.w);
    vec2 off = (position.x * vec2(-way.y, way.x) + (position.y * 2.0 - 1.0) * way) * wide; // an end's cap, so an unstretched one is a square point
    vec2 at = mix(b, a, position.y) + off / vec2(uAspect, 1.0);
    vAt = position.xy;
    vShine = star.w * smoothstep(0.0, 0.25, 1.0 + z / ${DEPTH}.0);
    gl_Position = vec4(at * head.w, head.zw);
  }
`;
const fragmentShader = /* glsl */ `
  uniform float uShine, uStretch;
  varying vec2 vAt;
  varying float vShine;
  void main() {
    float across = 1.0 - abs(vAt.x), along = mix(1.0 - abs(vAt.y * 2.0 - 1.0), vAt.y * vAt.y, min(1.0, uStretch * 20.0));
    gl_FragColor = vec4(vec3(0.75, 0.92, 1.0) * (uShine * vShine * across * along * 1.6), 1.0);
  }
`;

/** The streaks, hidden: parent `object` to the camera. `draw` them each frame of the jump. */
export function createStarStreaks() {
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3));
  geometry.setIndex([0, 1, 2, 2, 1, 3]);
  const stars = new Float32Array(COUNT * 4);
  for (let i = 0; i < COUNT; i++) {
    const angle = i * 2.39996, out = NEAR + (FAR - NEAR) * ((i * 0.7548777) % 1) ** 1.6; // even round the tube, thicker toward the middle
    stars.set([Math.cos(angle) * out, Math.sin(angle) * out, ((i * 0.5698403) % 1) * DEPTH, 0.25 + 0.75 * ((i * 0.3819660) % 1)], i * 4);
  }
  geometry.setAttribute('star', new THREE.InstancedBufferAttribute(stars, 4));
  const material = new THREE.ShaderMaterial({
    uniforms: { uTravel: { value: 0 }, uStretch: { value: 0 }, uShine: { value: 0 }, uAspect: { value: 1 } },
    vertexShader, fragmentShader, side: THREE.DoubleSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  });
  const object = new THREE.Mesh(geometry, material);
  object.frustumCulled = false;
  object.visible = false;
  return {
    object,
    /** As bright as `shine`, stretched `stretch` of their longest (both 0 to 1), `travel` units on; half of them on Low. */
    draw({ stars: shine, stretch, travel }, camera, quality) {
      object.visible = shine > 0;
      geometry.instanceCount = quality === 'low' ? COUNT / 2 : COUNT;
      const u = material.uniforms;
      u.uShine.value = shine;
      u.uStretch.value = stretch;
      u.uTravel.value = travel;
      u.uAspect.value = camera.aspect;
    },
  };
}
