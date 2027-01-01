// The seismic charge of the Hegemony's destroyer (sim/seismic.js, the destroyers' design §5 and §7), drawn: a dark drum with an orange lamp at each end that
// blink faster; the lamps out and a thin dark flat line in the silence; then the ring, flat where it cuts: a thin bright edge that faces you from wherever you
// look, and ground glass just inside it. The edge is drawn at the sim's own `r`, so what you see is what harms. One draw a drum and one a ring, from a pool.
import { AddEquation, BoxGeometry, BufferGeometry, Color, CustomBlending, CylinderGeometry, DoubleSide, Float32BufferAttribute, Mesh, OneFactor, OneMinusSrcAlphaFactor, Quaternion, ShaderMaterial, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SEISMIC } from '../sim/seismic.js';

/** How many straight pieces the edge has: at its widest none is 0.1 off the true circle. */
export const SIDES = 192;
const AT_ONCE = 5, OPENS = 15;                   // charges at once; how far out the dark line opens in the silence
const DRUM = { radius: 2.6, long: 6.4, lamp: 1, turns: 2.2 }; // (radians a second as it rolls)
const ORANGE = new Color(0xf07818), X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), _turn = new Quaternion();

const VERTEX = `uniform float uR, uBand; varying float vIn, vEdge; varying vec3 vAt;
void main() {
  float c = cos(position.x), s = sin(position.x), r = uR;
  vEdge = position.z; vIn = position.y;
  if (position.z < 0.5) r = mix(max(0.0, uR - uBand), uR, position.y);
  vAt = vec3(c * r, 0.0, s * r);
  vec4 p = modelViewMatrix * vec4(vAt, 1.0);
  if (position.z > 0.5) { // the edge: a strip along the circle turned to face you, never under a hairline
    vec3 along = normalize((modelViewMatrix * vec4(-s, 0.0, c, 0.0)).xyz), side = cross(along, normalize(p.xyz));
    p.xyz += side / max(length(side), 0.05) * position.y * max(0.45, 0.0032 * -p.z / projectionMatrix[1][1]);
  }
  gl_Position = projectionMatrix * p;
}`;
const FRAGMENT = `uniform float uLight, uTime; uniform vec3 uTone; varying float vIn, vEdge; varying vec3 vAt;
float grain(vec2 p) { return fract(sin(dot(floor(p), vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  if (vEdge > 0.5) {
    float soft = 1.0 - vIn * vIn;
    gl_FragColor = vec4(mix(uTone, vec3(1.0, 0.82, 0.62), soft * soft) * 2.6 * soft * uLight, soft * mix(0.92, 0.3, uLight));
    return;
  }
  float deep = vIn * vIn, glass = grain(vAt.xz * 0.9 + floor(uTime * 20.0) * 7.0) * 0.5 + grain(vAt.xz * 0.28) * 0.5;
  gl_FragColor = vec4(uTone * deep * glass * 0.34 * uLight, mix(0.8 * vIn, deep * (0.1 + 0.16 * glass), uLight));
}`;
function ringShape() {
  const at = [], index = [], row = SIDES + 1;
  for (const [edge, a, b] of [[0, 0, 1], [1, -1, 1]]) for (const y of [a, b]) for (let i = 0; i <= SIDES; i++) at.push((i / SIDES) * Math.PI * 2, y, edge);
  for (const from of [0, 2 * row]) for (let i = from; i < from + SIDES; i++) index.push(i, i + 1, i + row, i + 1, i + row + 1, i + row);
  return new BufferGeometry().setAttribute('position', new Float32BufferAttribute(at, 3)).setIndex(index);
}
/** The drum on its side, `aLamp` 1 on its lamps. */
function drumShape() {
  const body = new CylinderGeometry(DRUM.radius, DRUM.radius, DRUM.long, 16), parts = [[body, 0]];
  for (const end of [-1, 1]) parts.push([new CylinderGeometry(DRUM.lamp, DRUM.lamp, 1, 10).translate(0, end * (DRUM.long / 2 + 0.5), 0), 1]);
  for (let i = 0; i < 4; i++) parts.push([new BoxGeometry(0.5, DRUM.long, 0.7).translate(DRUM.radius, 0, 0).rotateY((i * Math.PI) / 2), 0]);
  const shape = mergeGeometries(parts.map(([g, lamp]) => g.setAttribute('aLamp', new Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(lamp), 1))));
  for (const [g] of parts) g.dispose();
  return shape.rotateZ(Math.PI / 2);
}
/** Whether its lamps are lit, `age` seconds into its fuse: a blink that quickens from two a second to eight. */
export const blinks = (age) => (age * 2 + age * age * 2) % 1 < 0.5;

/** All of them under `root`: `begin()`, `add(charge, time)` each that is at anything, `end()`. */
export function createSeismicRings(root) {
  const ring = ringShape(), drum = drumShape(), pool = [];
  for (let i = 0; i < AT_ONCE; i++) {
    const edge = new Mesh(ring, new ShaderMaterial({ uniforms: { uR: { value: 0 }, uBand: { value: 0 }, uLight: { value: 0 }, uTime: { value: 0 }, uTone: { value: ORANGE } }, vertexShader: VERTEX, fragmentShader: FRAGMENT,
      transparent: true, depthWrite: false, side: DoubleSide, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor }));
    const body = new Mesh(drum, new ShaderMaterial({ uniforms: { uLamp: { value: 0 }, uTone: { value: ORANGE } },
      vertexShader: 'attribute float aLamp; varying float vLamp; varying vec3 vN; void main() { vLamp = aLamp; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform float uLamp; uniform vec3 uTone; varying float vLamp; varying vec3 vN; void main() { float lit = 0.35 + 0.65 * max(0.0, dot(normalize(vN), vec3(0.3, 0.9, 0.3))); gl_FragColor = vec4(mix(vec3(0.05, 0.048, 0.045) * lit, uTone * (0.06 + 3.0 * uLamp), vLamp), 1.0); }' }));
    edge.name = 'seismic ring'; body.name = 'seismic drum';
    for (const m of [edge, body]) { m.frustumCulled = m.visible = false; root.add(m); }
    pool.push({ edge, body });
  }
  let n = 0;
  return {
    pool,
    begin() { n = 0; },
    add(charge, time) {
      if (charge.phase === null || n >= AT_ONCE) return;
      const { edge, body } = pool[n++], u = edge.material.uniforms, rings = charge.phase === 'ring', hush = charge.phase === 'hush';
      body.visible = !rings;
      edge.visible = rings || hush;
      _turn.setFromUnitVectors(Y, charge.up);
      edge.position.copy(charge.at); edge.quaternion.copy(_turn);
      if (!rings) {
        const age = hush ? SEISMIC.fuse : SEISMIC.fuse - charge.t;
        body.position.copy(charge.at);
        body.quaternion.setFromAxisAngle(X, age * DRUM.turns).premultiply(_turn);
        body.material.uniforms.uLamp.value = !hush && blinks(age) ? 1 : 0;
      }
      u.uR.value = rings ? charge.r : OPENS * (1 - Math.max(0, charge.t) / SEISMIC.hush);
      u.uBand.value = rings ? 26 : OPENS;
      u.uLight.value = rings ? 1 - 0.6 * Math.max(0, (charge.r - 340) / (SEISMIC.reach - 340)) : 0;
      u.uTime.value = time % 1000;
    },
    end() { for (let i = n; i < AT_ONCE; i++) pool[i].edge.visible = pool[i].body.visible = false; },
    dispose() {
      for (const { edge, body } of pool) { root.remove(edge, body); edge.material.dispose(); body.material.dispose(); }
      ring.dispose(); drum.dispose();
    },
  };
}
