// The seismic charge of the Hegemony's destroyer (sim/seismic.js, the destroyers' design §5 and §7), drawn: a dark drum with an orange lamp at each end that
// blink faster; the lamps out and a thin dark line opening across in the silence; then the ring, flat where it cuts: a thin bright edge that faces you from wherever you
// look, and ground glass just inside it. The edge is drawn at the sim's own `r`, so what you see is what harms. One draw a ring, two a drum, from a pool.
import { AddEquation, BoxGeometry, BufferGeometry, Color, CustomBlending, CylinderGeometry, DoubleSide, Float32BufferAttribute, Mesh, OneFactor, OneMinusSrcAlphaFactor, Quaternion, ShaderMaterial, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SEISMIC } from '../sim/seismic.js';

/** How many straight pieces the edge has: at its widest none is 0.1 off the true circle. */
export const SIDES = 192;
const AT_ONCE = 5, OPENS = 34;                   // charges at once; how far out either way the dark line opens in the silence
const BAND = 30; // how far inside the edge the ground glass reaches
const OVER = { blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor };
const LEAST = 0.0058; // half the edge's least width, as a share of half the screen's height: some 2 pixels at 720 lines
/** The least light it is drawn with: under it the glow (highframe.js), which takes or leaves a pixel at one brightness, would catch the line only where it falls well on the pixels, and dash it. */
export const DIMMEST = 0.6;
const DRUM = { radius: 2.6, long: 6.4, lamp: 1, turns: 2.2, glow: 4.6, least: 0.026 }; // (`turns`: radians a second as it rolls; `glow`: how wide a lamp's is, and its `least` on the screen)
const ORANGE = new Color(0xf07818), X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), _turn = new Quaternion();

const VERTEX = `uniform float uR, uBand, uLight, uSlit; varying float vIn, vEdge, vShare, vAlong; varying vec3 vAt;
void main() {
  float c = cos(position.x), s = sin(position.x), r = uR, wide = 0.45;
  vEdge = position.z; vIn = position.y; vShare = 1.0; vAlong = position.x / 3.14159265 - 1.0;
  if (position.z < 0.5) r = mix(max(0.0, uR - uBand), uR, position.y);
  vAt = vec3(c * r, 0.0, s * r);
  vec4 p = modelViewMatrix * vec4(vAt, 1.0);
  vec3 along = (modelViewMatrix * vec4(-s, 0.0, c, 0.0)).xyz;
  if (uSlit > 0.0) { // the silence: the same strip, a straight line across your view that lies in the plane, just before the drum
    vec3 to = (modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz, up = (modelViewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz;
    along = cross(up, normalize(to)) + vec3(1e-4, 0.0, 0.0);
    p.xyz = to * (1.0 - min(0.5, 4.0 / length(to))) + normalize(along) * vAlong * uSlit;
    wide = 0.9;
  }
  if (position.z > 0.5) { // the edge: a strip turned to face you. Under a least width on the screen it is drawn wider and dimmer, its light shared out: thinner it breaks into dashes
    vec3 side = cross(normalize(along), normalize(p.xyz));
    float drawn = max(wide, ${LEAST.toFixed(4)} * -p.z / projectionMatrix[1][1]);
    vShare = wide / drawn;
    p.xyz += side / max(length(side), 0.05) * position.y * drawn;
  }
  gl_Position = projectionMatrix * p;
}`;
const FRAGMENT = `uniform float uLight, uTime, uSlit; uniform vec3 uTone; varying float vIn, vEdge, vShare, vAlong; varying vec3 vAt;
float at(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float grain(vec2 p) { // (smooth from one point to the next: one value a square shows as a chequered floor)
  vec2 i = floor(p), f = p - i; f *= f * (3.0 - 2.0 * f);
  return mix(mix(at(i), at(i + vec2(1.0, 0.0)), f.x), mix(at(i + vec2(0.0, 1.0)), at(i + vec2(1.0, 1.0)), f.x), f.y);
}
void main() {
  float in_ = clamp(vIn, -1.0, 1.0); // (seen edge-on its triangles are slivers, and a multisampled one reads its numbers from beyond its own ends)
  if (uSlit > 0.0) {
    float off = abs(in_) / max(0.02, 1.0 - vAlong * vAlong), ends = 1.0 - vAlong * vAlong; // (drawn to a point at either end)
    if (off > 1.0) discard;
    float rim = smoothstep(0.45, 0.75, off) * (1.0 - smoothstep(0.8, 1.0, off));
    gl_FragColor = vec4(vec3(0.42, 0.4, 0.38) * rim * ends * ends, 1.0 - smoothstep(0.75, 1.0, off));
    return;
  }
  if (vEdge > 0.5) {
    float soft = 1.0 - in_ * in_ * in_ * in_; // (nearly flat across: as bright wherever it falls on the pixels)
    gl_FragColor = vec4(mix(uTone, vec3(1.0, 0.82, 0.62), soft) * 2.0 * soft * max(uLight * vShare, ${DIMMEST.toFixed(2)}), soft * 0.3 * vShare);
    return;
  }
  float deep = in_ * in_, glass = 0.35 + 0.35 * grain(vAt.xz * 0.45 + floor(uTime * 20.0) * 7.0) + 0.3 * grain(vAt.xz * 0.16);
  gl_FragColor = vec4(mix(uTone, vec3(0.8), 0.45) * deep * glass * 0.4 * uLight, deep * (0.12 + 0.2 * glass));
}`;
function ringShape() {
  const at = [], index = [], row = SIDES + 1;
  for (const [edge, a, b] of [[0, 0, 1], [1, -1, 1]]) for (const y of [a, b]) for (let i = 0; i <= SIDES; i++) at.push((i / SIDES) * Math.PI * 2, y, edge);
  for (const from of [0, 2 * row]) for (let i = from; i < from + SIDES; i++) index.push(i, i + 1, i + row, i + 1, i + row + 1, i + row);
  return new BufferGeometry().setAttribute('position', new Float32BufferAttribute(at, 3)).setIndex(index);
}
const PLAIN = 0, STEEL = 0.5, LAMP = 1;
/** The drum on its side: dark, a bright steel rim round either end, and in each end a lamp (`aKind`). */
function drumShape() {
  const body = new CylinderGeometry(DRUM.radius, DRUM.radius, DRUM.long, 16), parts = [[body, PLAIN]];
  for (const end of [-1, 1]) {
    parts.push([new CylinderGeometry(DRUM.radius + 0.35, DRUM.radius + 0.35, 0.8, 16).translate(0, end * (DRUM.long / 2 - 0.4), 0), STEEL]);
    parts.push([new CylinderGeometry(DRUM.lamp, DRUM.lamp, 1, 10).translate(0, end * (DRUM.long / 2 + 0.5), 0), LAMP]);
    parts.push([new CylinderGeometry(DRUM.radius - 0.4, DRUM.radius - 0.4, 0.3, 16).translate(0, end * (DRUM.long / 2), 0), PLAIN]); // (its dark end, in the rim)
  }
  for (let i = 0; i < 4; i++) parts.push([new BoxGeometry(0.5, DRUM.long - 1.6, 0.7).translate(DRUM.radius, 0, 0).rotateY((i * Math.PI) / 2), PLAIN]);
  const shape = mergeGeometries(parts.map(([g, kind]) => g.setAttribute('aKind', new Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(kind), 1))));
  for (const [g] of parts) g.dispose();
  return shape.rotateZ(Math.PI / 2);
}
/** The glow of the two lamps: a square each, turned to face you by its shader; `position` a corner, its z which lamp. */
function glowShape() {
  const at = [], index = [];
  for (const end of [-1, 1]) { const n = at.length / 3; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) at.push(x, y, end); index.push(n, n + 1, n + 2, n, n + 2, n + 3); }
  return new BufferGeometry().setAttribute('position', new Float32BufferAttribute(at, 3)).setIndex(index);
}
const SEEN = { vertexShader: `attribute float aKind; varying float vKind; varying vec3 vN, vTo;
void main() { vKind = aKind; vec4 p = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * normal); vTo = cameraPosition - p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`,
fragmentShader: `uniform float uLamp; uniform vec3 uTone; varying float vKind; varying vec3 vN, vTo;
void main() {
  vec3 n = normalize(vN), to = normalize(vTo); float lit = 0.3 + 0.7 * max(0.0, dot(n, vec3(0.3, 0.9, 0.3))), rim = pow(1.0 - clamp(dot(n, to), 0.0, 1.0), 3.0);
  vec3 tone = vKind > 0.75 ? uTone * (uLamp > 0.5 ? 1.8 : 0.08) : vKind > 0.25 ? vec3(0.62, 0.6, 0.58) * (lit + 0.5 * rim) : vec3(0.05, 0.048, 0.05) * lit + 0.05 * rim;
  gl_FragColor = vec4(tone, 1.0);
}` };
const GLOW = { vertexShader: `varying vec2 vOn;
void main() {
  vOn = position.xy;
  vec4 p = modelViewMatrix * vec4(position.z * ${(DRUM.long / 2 + 1).toFixed(2)}, 0.0, 0.0, 1.0);
  p.xy += position.xy * max(${DRUM.glow.toFixed(2)}, ${DRUM.least.toFixed(4)} * -p.z / projectionMatrix[1][1]);
  p.xyz *= 1.0 - min(0.5, 2.0 / length(p.xyz)); // (before the drum, not half in it)
  gl_Position = projectionMatrix * p;
}`, fragmentShader: `uniform vec3 uTone; varying vec2 vOn;
void main() { float in_ = max(0.0, 1.0 - dot(vOn, vOn)); gl_FragColor = vec4(uTone * (0.7 * in_ * in_ + 1.2 * smoothstep(0.86, 1.0, in_)), 0.0); }` };
/** Whether its lamps are lit, `age` seconds into its fuse: a blink that quickens from two a second to eight. */
export const blinks = (age) => (age * 2 + age * age * 2) % 1 < 0.5;

/** All of them under `root`: `begin()`, `add(charge, time)` each that is at anything, `end()`. */
export function createSeismicRings(root) {
  const ring = ringShape(), drum = drumShape(), glow = glowShape(), lamps = new ShaderMaterial({ uniforms: { uTone: { value: ORANGE } }, ...GLOW, transparent: true, depthWrite: false, ...OVER }), pool = [];
  for (let i = 0; i < AT_ONCE; i++) {
    const edge = new Mesh(ring, new ShaderMaterial({ uniforms: { uR: { value: 0 }, uBand: { value: BAND }, uLight: { value: 0 }, uSlit: { value: 0 }, uTime: { value: 0 }, uTone: { value: ORANGE } }, vertexShader: VERTEX, fragmentShader: FRAGMENT,
      transparent: true, depthWrite: false, side: DoubleSide, ...OVER }));
    const body = new Mesh(drum, new ShaderMaterial({ uniforms: { uLamp: { value: 0 }, uTone: { value: ORANGE } }, ...SEEN })), shine = new Mesh(glow, lamps);
    edge.name = 'seismic ring'; body.name = 'seismic drum'; shine.name = 'seismic lamps';
    edge.frustumCulled = body.frustumCulled = shine.frustumCulled = edge.visible = body.visible = false;
    root.add(edge, body.add(shine));
    pool.push({ edge, body, shine });
  }
  let n = 0;
  return {
    pool,
    /** Whether one of each waits unseen, to be made ready (warmup.js). */
    waits(on) { for (const m of Object.values(pool[0])) m.userData.waits = on; },
    begin() { n = 0; },
    add(charge, time) {
      if (charge.phase === null || n >= AT_ONCE) return;
      const { edge, body, shine } = pool[n++], u = edge.material.uniforms, rings = charge.phase === 'ring', hush = charge.phase === 'hush';
      body.visible = !rings;
      edge.visible = rings || hush;
      _turn.setFromUnitVectors(Y, charge.up);
      edge.position.copy(charge.at); edge.quaternion.copy(_turn);
      if (!rings) {
        const age = hush ? SEISMIC.fuse : SEISMIC.fuse - charge.t;
        body.position.copy(charge.at);
        body.quaternion.setFromAxisAngle(X, age * DRUM.turns).premultiply(_turn);
        shine.visible = !hush && blinks(age);
        body.material.uniforms.uLamp.value = shine.visible ? 1 : 0;
      }
      u.uR.value = rings ? charge.r : 0;
      u.uSlit.value = hush ? OPENS * (1 - 0.9 * Math.max(0, charge.t) / SEISMIC.hush) : 0;
      u.uLight.value = rings ? 1 - 0.6 * Math.max(0, (charge.r - 340) / (SEISMIC.reach - 340)) : 0;
      u.uTime.value = time % 1000;
    },
    end() { for (let i = n; i < AT_ONCE; i++) pool[i].edge.visible = pool[i].body.visible = false; },
    dispose() {
      for (const { edge, body } of pool) { root.remove(edge, body); edge.material.dispose(); body.material.dispose(); }
      ring.dispose(); drum.dispose(); glow.dispose(); lamps.dispose();
    },
  };
}
