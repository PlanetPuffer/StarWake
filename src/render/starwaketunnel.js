// The road inside the jump as you fly in it (sim/starwakejump.js): the game's own tunnel (warptunnel.js) as a place in the world. A wall of
// light 300 across that runs toward you, streak by streak, bends far ahead and goes into the dark there and behind you, and goes out lane by
// lane as the road ends. One draw, and nothing else of the sky is drawn while it stands.
import * as THREE from 'three';
import { JUMP } from '../sim/starwakejump.js';

const AHEAD = 2700, BACK = JUMP.back + 260, ROUND = 72, LANES = 60; // how far the wall is drawn before the stretch's middle and behind it, its sides, its lanes of light
const STRAIGHT = 650, BENDS = 6.5e-5, WINDS = 0.23; // it lies as the sim has it for so far; past that it is drawn bent, by so much of the square of what is over, round slowly (radians a second)
const LIGHTS = 1.1; // it takes so long to light (s)

/** How a thing far down the road is drawn, bent with it: `bent(p)` of a point in the road's own frame (x and y across it, z ahead). */
export const BENT = `uniform vec2 uBend; vec3 bent(vec3 p) { float d = max(0.0, p.z - ${STRAIGHT.toFixed(1)}); return p + vec3(uBend * d * d, 0.0); }`;

const vertexShader = `${BENT}
varying vec2 vAt; varying float vEnd;
void main() { vAt = vec2(uv.x, position.z); vEnd = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(bent(position), 1.0); }`;

// vAt: once round it, and how far along. Every lane runs at a pace of its own about the road's, its streaks round at their bright heads, which lead them to you.
const fragmentShader = `uniform float uRan, uLit, uOut; varying vec2 vAt; varying float vEnd;
float hash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
void main() {
  float a = vAt.x * ${LANES.toFixed(1)}, lane = mod(floor(a), ${LANES.toFixed(1)}), x = abs(fract(a) - 0.5) * 2.0;
  float h = hash(lane + 1.0), k = hash(lane + 17.0), v = hash(lane + 41.0), span = mix(300.0, 620.0, h);
  float t = fract((vAt.y + uRan * mix(0.82, 1.3, k)) / span + 7.0 * h), head = 26.0 / span, wide = mix(0.34, 0.62, k);
  float tail = 1.0 - smoothstep(head, mix(0.3, 0.62, v), t), nose = t < head ? sqrt(max(0.0, 1.0 - (1.0 - t / head) * (1.0 - t / head))) : 1.0;
  float body = 1.0 - smoothstep(0.45, 1.0, x / (wide * nose + 0.001));
  float on = 1.0 - smoothstep(0.0, 0.05, uOut * 1.06 - hash(lane + 71.0)), last = on * smoothstep(-0.12, 0.0, uOut * 1.06 - hash(lane + 71.0)) * step(0.001, uOut); // a lane flares, then is dark
  float away = 1.0 - smoothstep(1100.0, 2300.0, vAt.y), near = smoothstep(${(-JUMP.back - 170).toFixed(1)}, ${(-JUMP.back + 130).toFixed(1)}, vAt.y);
  vec3 violet = vec3(0.42, 0.2, 0.95), pale = vec3(0.74, 0.78, 1.0), tint = mix(pale, violet, step(0.56, v));
  float deep = 0.5 + 0.5 * sin(vAt.x * 37.7 + 2.0 * sin(vAt.x * 12.566 + uRan * 0.0006)), ring = exp(-28.0 * abs(fract((vAt.y + uRan) / 1070.0) - 0.5)); // broad dark bands along it, and a faint ring of light that runs by
  vec3 wall = mix(vec3(0.007, 0.006, 0.026), vec3(0.030, 0.026, 0.082), deep) * (1.0 + 1.5 * ring);
  vec3 c = wall * mix(0.25, 1.0, on) + tint * body * tail * (0.36 + 0.42 * exp(-t * 14.0)) * on * (1.0 + 2.2 * last) + tint * last * 0.12;
  gl_FragColor = vec4(c * away * near * vEnd * uLit, 1.0);
}`;

/** The wall, shut at both its ends in the dark. */
function wall() {
  const at = [-BACK, -BACK, -JUMP.back, 0, STRAIGHT, ...Array.from({ length: 22 }, (_, i) => STRAIGHT + ((AHEAD - STRAIGHT) * (i + 1)) / 22), AHEAD], position = [], uv = [], index = [];
  at.forEach((z, i) => {
    const end = i === 0 || i === at.length - 1;
    for (let k = 0; k <= ROUND; k++) {
      const r = end ? 0 : JUMP.radius / Math.cos(Math.PI / ROUND), a = (2 * Math.PI * k) / ROUND;
      position.push(r * Math.cos(a), r * Math.sin(a), z);
      uv.push(k / ROUND, end ? 0 : 1);
      if (i > 0 && k > 0) { const p = i * (ROUND + 1) + k, q = p - ROUND - 1; index.push(q - 1, p - 1, q, q, p - 1, p); }
    }
  });
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(position, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return geometry.setIndex(index);
}

/** Drawn in `group` for the duel in `sim`: `update(dt)` each frame; `covers` whether it hides all the sky; `uniforms.uBend` for what is drawn far down it; `dispose()`. */
export function createStarwakeTunnel(sim, group) {
  const uniforms = { uBend: { value: new THREE.Vector2() }, uRan: { value: 0 }, uLit: { value: 0 }, uOut: { value: 0 } };
  const mesh = new THREE.Mesh(wall(), new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, side: THREE.DoubleSide, fog: false, toneMapped: false })), frame = new THREE.Matrix4();
  mesh.name = 'the road inside the jump';
  mesh.frustumCulled = mesh.visible = false;
  mesh.renderOrder = -1;
  group.add(mesh);
  let time = 0;
  return {
    mesh, uniforms,
    get covers() { return mesh.visible; },
    update(dt) {
      const { jump } = sim.starwake;
      mesh.visible = jump !== null;
      if (!jump) return;
      time += dt;
      if (mesh.userData.of !== jump) { // it lies where the sim has it
        mesh.userData.of = jump;
        mesh.position.copy(jump.at);
        mesh.quaternion.setFromRotationMatrix(frame.makeBasis(side.copy(jump.side).negate(), jump.up, jump.way));
        time = 0;
      }
      uniforms.uRan.value = JUMP.flows * time;
      uniforms.uLit.value = Math.min(1, (jump.t / LIGHTS) ** 2);
      uniforms.uOut.value = jump.out;
      const round = jump.bend + WINDS * time, much = BENDS * Math.min(1, time / 3) * (0.65 + 0.35 * Math.sin(0.41 * time));
      uniforms.uBend.value.set(Math.cos(round) * much, 0.6 * Math.sin(round) * much);
    },
    dispose() { group.remove(mesh); mesh.geometry.dispose(); mesh.material.dispose(); },
  };
}
const side = new THREE.Vector3();
