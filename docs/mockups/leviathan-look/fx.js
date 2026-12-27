// What flies and burns in the pictures and the films: glows, beams, smoke, rocks, charges, curtains of acid, all in the world's
// units and all told by the state (`fx`), so that a picture is the same whenever it is drawn. One model, `FX`.
import * as THREE from 'three';
import { rockGeometry } from '../../../src/render/asteroids.js';
import { cloudTexture, glowTexture } from '../../../src/render/textures.js';
import { hash } from '../../../src/gen/shipkit/growparts.js';
import { clamp, lerp } from './shapes.js';

const UP = new THREE.Vector3(0, 1, 0), FORE = new THREE.Vector3(0, 0, 1), WHITE = new THREE.Color(0xffedc8), _a = new THREE.Vector3(), _b = new THREE.Vector3();
/** A pool of things made by `make`, hidden till they are asked for. */
function pool(group, make) {
  const all = [];
  let n = 0;
  return { next() { if (n === all.length) { all.push(make(n)); group.add(all[n]); } const o = all[n++]; o.visible = true; return o; }, done() { for (let i = n; i < all.length; i++) all[i].visible = false; n = 0; } };
}
/** The game's own bolt: a drop of light that fades to its tail (src/render/effects.js spindle). */
function spindle(radius, segments, fadeFrom) {
  const g = new THREE.SphereGeometry(0.5, segments, segments - 2).rotateX(Math.PI / 2).scale(radius * 2, radius * 2, 1), p = g.attributes.position, colors = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const u = clamp((p.getZ(i) - fadeFrom) / (0.35 - fadeFrom)); colors.fill(u * u * (3 - 2 * u), i * 3, i * 3 + 3); }
  return g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}
/** A burning beam as the game draws its own: a round rod, white at its heart, sparks running out along it (src/render/darkbeams.js). */
const LANCE = {
  vertexShader: `uniform float uLong; varying vec3 vAt, vFrom, vAlong, vP; varying float vWide;
    void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vAt = mv.xyz; vFrom = modelViewMatrix[3].xyz; vAlong = normalize(modelViewMatrix[2].xyz); vWide = length(modelViewMatrix[0].xyz); vP = vec3(position.xy, position.z * uLong); gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `uniform vec3 uTone; uniform float uShow, uTime, uLong; varying vec3 vAt, vFrom, vAlong, vP; varying float vWide;
    float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
    float n(float x, float s) { float i = floor(x), f = fract(x); return mix(h(vec2(i, s)), h(vec2(i + 1.0, s)), f * f * (3.0 - 2.0 * f)); }
    void main() {
      vec3 across = cross(normalize(vAt), vAlong);
      float off = clamp(abs(dot(vFrom, across)) / max(length(across) * vWide, 1e-4), 0.0, 1.0), run = vP.z / 22.0 - uTime * 22.0;
      float beat = 0.72 + 0.5 * n(run, 1.0), heart = 1.0 - smoothstep(0.1, 0.3 + 0.12 * n(run * 1.7, 4.0), off), skin = pow(1.0 - off, 2.2);
      vec2 cell = vec2(floor(atan(vP.y, vP.x) * 2.4), floor(run * 1.4)); float along = fract(run * 1.4);
      float spark = step(0.8, h(cell)) * smoothstep(0.0, 0.2, along) * smoothstep(0.9, 0.3, along) * smoothstep(1.0, 0.5, off);
      float fade = smoothstep(uLong, uLong * 0.55, vP.z);
      gl_FragColor = vec4((uTone * (skin * beat * 0.75 + spark * 1.3) + vec3(1.7, 1.35, 0.95) * heart) * uShow * fade, 1.0);
    }`,
};
function build() {
  const g = new THREE.Group(), rod = new THREE.CylinderGeometry(1, 1, 1, 16, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5), drops = [spindle(0.5, 12, -0.5), spindle(0.24, 10, -0.9).scale(1, 1, 0.8).translate(0, 0, 0.08)], tube = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true), rocks = [3, 8, 21, 34].map((s) => rockGeometry(s));
  const drum = new THREE.CylinderGeometry(1, 1, 2.2, 12), band = new THREE.CylinderGeometry(1.12, 1.12, 0.5, 12);
  const add = (o) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false, ...o });
  const pools = {
    glow: pool(g, () => new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }))),
    smoke: pool(g, () => new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTexture(), transparent: true, depthWrite: false }))),
    beam: pool(g, () => new THREE.Mesh(tube, add())),
    line: pool(g, () => new THREE.Mesh(tube, new THREE.MeshStandardMaterial({ color: 0x8a8f92, roughness: 0.5, metalness: 0.4, emissive: 0x2a2622 }))),
    rock: pool(g, (i) => new THREE.Mesh(rocks[i % 4], new THREE.MeshStandardMaterial({ color: 0x7d736a, roughness: 0.95, vertexColors: true, flatShading: true, emissive: 0x15110d }))),
    charge: pool(g, () => { const o = new THREE.Group().add(new THREE.Mesh(drum, new THREE.MeshStandardMaterial({ color: 0x8c8473, roughness: 0.6, emissive: 0x1a1612 })), new THREE.Mesh(band, new THREE.MeshBasicMaterial({ color: 0xff8a30, toneMapped: false }))); return o; }),
    bolt: pool(g, () => new THREE.Group().add(new THREE.Mesh(drops[0], add({ vertexColors: true, side: THREE.FrontSide })), new THREE.Mesh(drops[1], add({ vertexColors: true, side: THREE.FrontSide })))),
    lance: pool(g, () => new THREE.Mesh(rod, new THREE.ShaderMaterial({ ...LANCE, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTone: { value: new THREE.Color() }, uShow: { value: 1 }, uTime: { value: 0 }, uLong: { value: 1 } } }))),
    sheet: pool(g, () => new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTone: { value: new THREE.Color() }, uShow: { value: 1 } },
      vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform vec3 uTone; uniform float uShow; varying vec2 vAt;
        float h(vec2 p) { return fract(sin(dot(p, vec2(12.9, 78.2))) * 43758.5); }
        float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
        void main() { float a = n(vAt * vec2(9.0, 5.0)) * 0.6 + n(vAt * vec2(31.0, 13.0)) * 0.4, e = smoothstep(0.0, 0.25, vAt.y) * smoothstep(1.0, 0.7, vAt.y), s = smoothstep(0.0, 0.04, vAt.x) * smoothstep(1.0, 0.9, vAt.x);
          gl_FragColor = vec4(uTone * smoothstep(0.28, 0.85, a) * e * s * uShow, 1.0); }`,
    }))),
  };
  const lay = (o, a, b, r) => { _a.fromArray(a); _b.fromArray(b); o.position.copy(_a).add(_b).multiplyScalar(0.5); _b.sub(_a); const l = _b.length(); o.scale.set(r, l, r); o.quaternion.setFromUnitVectors(UP, _b.divideScalar(l || 1)); };
  g.userData.set = ({ glow = [], smoke = [], beam = [], line = [], rock = [], charge = [], sheet = [], bolt = [], lance = [] }) => {
    for (const [p, dir, wide, long, hex, k = 1] of bolt) { // `dir` a unit way; its middle at `p`
      const o = pools.bolt.next(); o.position.fromArray(p); o.quaternion.setFromUnitVectors(FORE, _a.fromArray(dir)); o.scale.set(wide, wide, long);
      o.children[0].material.color.set(hex).multiplyScalar(0.95 * k); o.children[1].material.color.set(hex).lerp(WHITE, 0.85).multiplyScalar(1.05 * k);
    }
    for (const [a, b, r, hex, k = 1, time = 0] of lance) {
      const o = pools.lance.next(), u = o.material.uniforms; _a.fromArray(a); _b.fromArray(b).sub(_a); const l = _b.length();
      o.position.copy(_a); o.quaternion.setFromUnitVectors(FORE, _b.divideScalar(l || 1)); o.scale.set(r, r, l); o.frustumCulled = false;
      u.uTone.value.set(hex); u.uShow.value = k; u.uTime.value = time; u.uLong.value = l;
    }
    for (const [p, r, hex, k = 1] of glow) { const o = pools.glow.next(); o.position.fromArray(p); o.scale.setScalar(2 * r); o.material.color.set(hex).multiplyScalar(k); }
    for (const [p, r, hex, k = 1, turn = 0] of smoke) { const o = pools.smoke.next(); o.position.fromArray(p); o.scale.setScalar(2 * r); o.material.color.set(hex); o.material.opacity = k; o.material.rotation = turn; }
    for (const [a, b, r, hex, k = 1] of beam) { for (const [w, c] of [[1, hex], [0.42, 0xfff0d8]]) { const o = pools.beam.next(); lay(o, a, b, r * w); o.material.color.set(c).multiplyScalar(k); } }
    for (const [a, b, r] of line) lay(pools.line.next(), a, b, r);
    for (const [p, r, x, y, hot = 0] of rock) { const o = pools.rock.next(); o.position.fromArray(p); o.scale.setScalar(r); o.rotation.set(x, y, x * 0.6); o.material.emissive.setRGB(0.05 + hot * 0.26, 0.04 + hot * 0.09, 0.035 + hot * 0.015); }
    for (const [p, r, x, y, lit] of charge) { const o = pools.charge.next(); o.position.fromArray(p); o.scale.setScalar(r); o.rotation.set(x, y, 0.4); o.children[1].material.color.set(0xff8a30).multiplyScalar(0.5 + 2.2 * lit); }
    for (const { rows, hex, k } of sheet) { // rows: [[low], [high]] along it
      const o = pools.sheet.next(), at = [], uv = [], index = [];
      rows.forEach(([a, b], i) => { for (let j = 0; j <= 4; j++) { at.push(...a.map((v, q) => lerp(v, b[q], j / 4))); uv.push(i / (rows.length - 1), j / 4); } });
      for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < 4; j++) { const q = i * 5 + j; index.push(q, q + 1, q + 5, q + 1, q + 6, q + 5); }
      o.geometry.dispose(); o.geometry = new THREE.BufferGeometry(); o.geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); o.geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); o.geometry.setIndex(index);
      o.material.uniforms.uTone.value.set(hex); o.material.uniforms.uShow.value = k; o.frustumCulled = false;
    }
    for (const p of Object.values(pools)) p.done();
  };
  return g;
}
export const FX = { name: 'fx', origin: true, unit: 1, pieces: { all: { object: build } }, pose({ fx = {} }, { all }) { all.children[0].userData.set(fx); } };
export const fxAt = (fx) => ({ name: 'fx', at: [0, 0, 0], state: { fx } });

export const FIRE = 0xff6a3a, AMBER = 0xff9a3c, HOT = 0xffd9a0, ACID = 0xc8d040;
const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k);
/** A direction out of the middle, number `i` of `n`, scattered by `salt`. */
export const ray = (i, salt = 0) => { const y = hash(i + 1, salt) * 2 - 1, a = hash(i + 7, salt + 3) * Math.PI * 2, r = Math.sqrt(1 - y * y); return [Math.cos(a) * r, y, Math.sin(a) * r]; };
/** A burst at `p`, `age` seconds old, `size` across at its widest, put into `fx`. */
export function burst(fx, p, age, size, salt = 0, long = 1.1) {
  const t = age / long;
  if (t < 0 || t > 1) return;
  const grow = 1 - (1 - t) ** 3;
  if (t < 0.35) (fx.glow ??= []).push([p, size * (0.5 + 1.2 * grow), HOT, 2.2 * (1 - t / 0.35)]);
  (fx.glow ??= []).push([p, size * (0.35 + 0.65 * grow), AMBER, 1.4 * (1 - t) ** 1.5]);
  for (let i = 0; i < 4; i++) (fx.smoke ??= []).push([add(p, ray(i, salt), size * 0.42 * grow), size * (0.28 + 0.34 * grow), t < 0.25 ? 0xb0602a : 0x3a322e, 0.75 * (1 - t) * Math.min(1, t * 8), hash(i, salt) * 6]);
  for (let i = 0; i < 5; i++) { const d = ray(i + 9, salt), a = add(p, d, size * 0.95 * grow); (fx.beam ??= []).push([a, add(a, d, size * 0.2 * (1 - t)), size * 0.018, AMBER, 1.6 * (1 - t)]); }
}
/** Rock `p` of radius `r`, broken `age` seconds ago by what moved `way` (its velocity): its pieces, thrown on. */
export function shatter(fx, p, r, way, age, salt = 0, n = 16) {
  if (age < 0) return;
  for (let i = 0; i < n; i++) {
    const d = ray(i, salt), q = add(add(p, d, r * 0.5), add(way.map((v) => v * (0.35 + 0.55 * hash(i, salt + 5))), d, r * 1.1), age), s = r * (0.16 + 0.26 * hash(i, salt + 9));
    (fx.rock ??= []).push([q, s, age * (1 + 3 * hash(i)) + i, age * 2 * hash(i, 2) + i, 0.55 * Math.exp(-age * 1.6)]);
  }
  burst(fx, p, age, r * 1.9, salt, 1.3);
  for (let i = 0; i < 6; i++) { const t = clamp(age / 2.6); if (t < 1) (fx.smoke ??= []).push([add(p, add(ray(i, salt + 2).map((v) => v * r), way, 0.4), t * 1.4), r * (0.6 + 1.1 * t), 0x6a5d50, 0.5 * (1 - t), i]); }
}
export { add };
