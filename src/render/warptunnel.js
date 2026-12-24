// The warp tunnel: the inside of the jump between sectors, round the camera while the route screen is up. Streaks of
// light in the speed streaks' cyan and a violet run past toward the camera down a tube along its line of sight. It closes
// over the sector as the ship goes in, and its far end opens into light as the ship comes out (see jump.js).
import * as THREE from 'three';

const RADIUS = 30;
const LENGTH = 600;
const BEHIND = 20; // how far the tube reaches behind the camera
const COLUMNS = 72; // streak lanes round the tube
const LIGHT = 'vec3(0.85, 1.1, 1.2)'; // at its far end, as the ship leaves
const NEAREST = 2; // how near the camera its mouth comes, all the view by then

// The tunnel shuts out all of the sector, however near, and none of the ship in it: the ship is drawn in the nearest part
// of the depth range (see overTunnel), the whole tunnel just behind that, and everything else is farther.
const SHIP_DEPTH = 0.01, TUNNEL_DEPTH = 0.015;

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = vec2(uv.x, 1.0 - uv.y); // the geometry's uv.y is 1 at the camera's end
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_Position.z = ${(2 * TUNNEL_DEPTH - 1).toFixed(3)} * gl_Position.w;
  }
`;

// vUv.x runs round the tube, vUv.y from the camera's end (0) to the far end (1). Each lane has its own speed, length
// and colour; a streak's bright head leads it toward the camera, and the far end fades into the dark. The light of the
// mouth lies along the walls before it. The colour is added to what is behind as far as the tube lets it through.
const fragmentShader = /* glsl */ `
  uniform float uTravel, uCover, uShine, uMouth, uOpen;
  varying vec2 vUv;
  float hash(float n) { return fract(sin(n) * 43758.5453); }
  void main() {
    float lane = floor(vUv.x * ${COLUMNS}.0);
    float h = hash(lane), k = hash(lane + 17.0);
    float t = fract(vUv.y * (2.0 + 4.0 * h) + uTravel * (0.5 + 0.9 * k) + 10.0 * h);
    float streak = smoothstep(0.0, 0.03, t) * pow(1.0 - t, 6.0);
    float across = pow(1.0 - abs(fract(vUv.x * ${COLUMNS}.0) - 0.5) * 2.0, 2.0);
    float depth = smoothstep(0.0, 0.08, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
    vec3 cyan = vec3(0.75, 0.9, 1.0), violet = vec3(0.55, 0.3, 1.0);
    vec3 color = mix(cyan, violet, hash(lane + 41.0));
    float haze = 0.04 + 0.03 * sin(vUv.x * 18.85 + uTravel * 0.7 + vUv.y * 9.0);
    float before = max(0.0, uMouth - vUv.y), lit = uOpen * exp(-before * 9.0), along = mix(0.35 + 0.65 * across, 1.0, exp(-before * 60.0)); // no edge where they meet the light
    gl_FragColor = vec4(color * (streak * across * 1.3 + haze) * depth * uShine + mix(vec3(0.55, 0.85, 1.0), ${LIGHT}, exp(-before * 60.0)) * lit * along, uCover);
  }
`;

const mouthShader = /* glsl */ `
  uniform float uCover, uOpen;
  varying vec2 vUv;
  void main() { gl_FragColor = vec4(${LIGHT} * uOpen, uCover); }
`;

const COVER_ORDER = 40; // after everything see-through in the sector
const near = (renderer) => renderer.getContext().depthRange(0, SHIP_DEPTH), whole = (renderer) => renderer.getContext().depthRange(0, 1);

/** Draw `ship` over the tunnel from now on, for good: the one thing it does not shut out. */
export function overTunnel(ship) {
  ship.traverse((o) => {
    o.renderOrder += COVER_ORDER * 2;
    o.onBeforeRender = near;
    o.onAfterRender = whole;
  });
}

/** The tunnel, hidden: parent `object` to the camera and `draw` it each frame of the jump. It covers all but the ship (see overTunnel). */
export function createWarpTunnel() {
  const tube = new THREE.CylinderGeometry(RADIUS, RADIUS, LENGTH, 48, 1, true);
  tube.rotateX(Math.PI / 2); // the tube's top toward the camera, its far end down −Z
  tube.translate(0, 0, BEHIND - LENGTH / 2);
  const uniforms = { uTravel: { value: 0 }, uCover: { value: 0 }, uShine: { value: 0 }, uMouth: { value: 1 }, uOpen: { value: 0 } };
  const material = (fragment, side) => new THREE.ShaderMaterial({
    uniforms, vertexShader, fragmentShader: fragment, side, transparent: true, depthWrite: false, fog: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  const object = new THREE.Group();
  const walls = new THREE.Mesh(tube, material(fragmentShader, THREE.BackSide));
  const mouth = new THREE.Mesh(new THREE.CircleGeometry(RADIUS, 48), material(mouthShader, THREE.FrontSide)); // what is at the far end: the dark, then the light
  walls.renderOrder = COVER_ORDER;
  mouth.renderOrder = COVER_ORDER + 1;
  walls.frustumCulled = mouth.frustumCulled = false;
  object.add(walls, mouth);
  object.visible = false;
  return {
    object,
    /** `cover`: how much of the sector behind it is shut out; `tunnel`: how bright its streaks are; `run`: how far they have run; `mouth`: how near its far end has come, bright as it does (all but `run` 0 to 1). */
    draw({ cover, tunnel, run, mouth: near }) {
      object.visible = cover > 0;
      uniforms.uCover.value = cover;
      uniforms.uShine.value = tunnel;
      uniforms.uTravel.value = run;
      const at = LENGTH - BEHIND - 1 - (LENGTH - BEHIND - 1 - NEAREST) * near;
      mouth.position.z = -at;
      uniforms.uMouth.value = (at + BEHIND) / LENGTH;
      uniforms.uOpen.value = Math.min(1, near * 4);
    },
  };
}
