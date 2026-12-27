// See-through turning columns, a few in one draw: a dust devil, the water of a geyser. A column is a skin round a line that leans and snakes, thin at the
// foot, torn by noise that climbs and turns round it, and soft where it is seen edge on, so that no edge of it shows from near by. In the light of the clouds.
import * as THREE from 'three';
import { radialFog } from '../fog.js';
import { crowd, letGo, slowNoise } from './living.js';

const ROUND = 14, UP = 12;
const VERTEX = /* glsl */ `
attribute vec4 aAt, aWay, aHow; uniform float uLifeTime, uFlare, uSnake; varying vec3 vOn; varying vec4 vOwn; varying float vFace; // its foot and height; how wide there and at the top, how far it leans; how solid, its luck
#include <fog_pars_vertex>
void main() {
  float h = position.y, a = position.x * 6.2832, luck = aHow.y * 6.2832, r = mix(aWay.x, aWay.y, pow(max(h, 0.0), uFlare));
  vec3 out3 = vec3(cos(a), 0.0, sin(a)), p = aAt.xyz + vec3(0.0, h * aAt.w, 0.0) + vec3(aWay.z, 0.0, aWay.w) * h * h + out3 * r;
  p += uSnake * h * vec3(sin(h * 4.0 - uLifeTime * 1.3 + luck), 0.0, cos(h * 3.1 - uLifeTime * 1.1 + luck * 2.0));
  vec3 to = cameraPosition - p; vFace = abs(dot(out3.xz, normalize(to.xz + 1e-4))); vOn = vec3(position.xy, h * aAt.w); vOwn = vec4(aHow.x * smoothstep(5.0, 45.0, length(to)), aHow.y, 0.0, 0.0);
  vec4 mvPosition = viewMatrix * vec4(p, 1.0); gl_Position = vOwn.x > 0.004 ? projectionMatrix * mvPosition : vec4(2.0, 2.0, 2.0, 1.0);
  #include <fog_vertex>
}`;
const FRAGMENT = /* glsl */ `
uniform sampler2D uSlow; uniform float uLifeTime, uRise, uSpin, uTear; uniform vec3 uLit, uDim, uTint; varying vec3 vOn; varying vec4 vOwn; varying float vFace;
#include <fog_pars_fragment>
void main() {
  float h = vOn.y, turn = vOn.x * 2.0 + vOwn.y * 7.0 - uLifeTime * uSpin, climb = (vOn.z - uLifeTime * uRise) / 24.0, a = texture2D(uSlow, vec2(turn + h * uSpin * 1.6, climb)).g, b = texture2D(uSlow, vec2(turn * 2.0 + h * uSpin * 3.0, climb * 2.3 + 0.37)).g, n = 0.6 * a + 0.4 * b;
  float solid = vOwn.x * smoothstep(0.05, 0.8, vFace) * mix(1.0, smoothstep(0.3, 0.68, n + 0.22 * (1.0 - h)), uTear) * (1.0 - smoothstep(0.5, 1.0, h + 0.5 * (n - 0.5))) * smoothstep(0.0, 0.03, h);
  gl_FragColor = vec4(uTint * mix(uDim, uLit, clamp(0.35 + 0.9 * n, 0.0, 1.0)), solid);
  if (gl_FragColor.a < 0.004) discard;
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

/** `count` columns of `colour`: `flare`, how late they widen; `snake`, how far they sway at the top; `rise` and `spin`, how fast what they are made of climbs (units a second) and turns (rounds); `tear`, how ragged they are, 0 to 1. */
export function createPlumes(shared, count, { colour, flare = 1.5, snake = 0, rise, spin = 0, tear = 1 }) {
  const g = new THREE.InstancedBufferGeometry(), pos = [], index = [];
  for (let j = 0; j <= UP; j++) for (let i = 0; i <= ROUND; i++) pos.push(i / ROUND, j / UP, 0);
  for (let j = 0; j < UP; j++) for (let i = 0; i < ROUND; i++) { const a = j * (ROUND + 1) + i; index.push(a, a + ROUND + 1, a + 1, a + 1, a + ROUND + 1, a + ROUND + 2); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  const told = crowd(g, count), material = radialFog(new THREE.ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uLifeTime: shared.uLifeTime, uSlow: { value: slowNoise() }, uLit: shared.uLit, uDim: shared.uDim, uTint: { value: new THREE.Color(colour) }, uFlare: { value: flare }, uSnake: { value: snake }, uRise: { value: rise }, uSpin: { value: spin }, uTear: { value: tear } },
  }));
  const mesh = new THREE.Mesh(g, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1; // with all other smoke
  return {
    mesh,
    /** Column `i` on (x, y, z), `high`, `foot` and `top` wide, leaning (lx, lz) at its top; `solid`: 0, none of it. */
    set(i, x, y, z, high, foot, top, lx, lz, solid, luck) { told.set(i, x, y, z, high, foot, top, lx, lz, solid, luck, 0, 0); },
    send: told.send,
    dispose() { g.dispose(); letGo(material); },
  };
}
