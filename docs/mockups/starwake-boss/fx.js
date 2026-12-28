// What flies and burns in the pictures and the film: bolts, glows, smoke, flames, threads of light and curtains, all in the
// world's units and all told by the state (`fx`), so that a picture is the same whenever it is drawn. One model, `FX`.
import * as THREE from 'three';
import { cloudTexture, glowTexture } from '../../../src/render/textures.js';
import { NOISE_GLSL } from '../../../src/render/glsl.js';
import { clamp, hash, mix } from './blocks.js';

const UP = new THREE.Vector3(0, 1, 0), FORE = new THREE.Vector3(0, 0, 1), WHITE = new THREE.Color(0xffffff), _a = new THREE.Vector3(), _b = new THREE.Vector3();
/** Things made by `make` as they are wanted, the rest of them hidden. */
function pool(group, make) {
  const all = [];
  let n = 0;
  return { next() { if (n === all.length) { all.push(make()); group.add(all[n]); } const o = all[n++]; o.visible = true; return o; }, done() { for (let i = n; i < all.length; i++) all[i].visible = false; n = 0; } };
}
function faded(g, share) { const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) c.fill(share(p.getZ(i)), i * 3, i * 3 + 3); return g.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
const additive = (o) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false, ...o });
/** A sheet of fire: torn by noise that streams along it, white where it is thickest. `lit` a point's own heat, `flow` its place in the fire (along, across). */
const fireLook = () => additive({
  uniforms: { hex: { value: new THREE.Color() }, k: { value: 1 }, time: { value: 0 } },
  vertexShader: 'attribute float lit; attribute vec2 flow; varying float vLit; varying vec2 vFlow; void main() { vLit = lit; vFlow = flow; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `${NOISE_GLSL} uniform vec3 hex; uniform float k, time; varying float vLit; varying vec2 vFlow;
    void main() {
      float slow = fbm(vec3(vFlow.x - time * 1.1, vFlow.y, time * 0.35), 3), fine = fbm(vec3(vFlow.x * 3.1 - time * 3.2, vFlow.y * 3.1, time * 0.9), 3);
      float heat = max(vLit * (0.52 + 0.8 * slow + 0.5 * fine), 0.0);
      vec3 c = hex * pow(min(heat, 1.6), 1.6) * 0.95 + mix(hex, vec3(1.0), 0.4) * pow(max(heat - 0.5, 0.0), 2.0) * 1.1;
      gl_FragColor = vec4(c * k, 1.0);
    }` });
/** A beam's light on a ribbon turned to the eye: a white core, a halo in its colour, and a shiver along it. */
const beamLook = () => additive({
  uniforms: { hex: { value: new THREE.Color() }, k: { value: 1 }, time: { value: 0 }, from: { value: new THREE.Vector3() }, to: { value: new THREE.Vector3() }, wide: { value: 1 } },
  vertexShader: `uniform vec3 from, to; uniform float wide; varying vec2 vAt; varying float vLong;
    void main() { vec3 a = (modelViewMatrix * vec4(from, 1.0)).xyz, b = (modelViewMatrix * vec4(to, 1.0)).xyz, p = mix(a, b, position.y), across = normalize(cross(b - a, p)); vAt = position.xy; vLong = length(to - from) / wide; gl_Position = projectionMatrix * vec4(p + across * position.x * wide * 5.0, 1.0); }`,
  fragmentShader: `uniform vec3 hex; uniform float k, time; varying vec2 vAt; varying float vLong;
    void main() { float x = abs(vAt.x) * 5.0, along = vAt.y * vLong, shiver = 0.86 + 0.14 * sin(along * 0.9 - time * 38.0) * sin(along * 0.31 - time * 17.0), ends = smoothstep(0.0, 2.5, along) * smoothstep(0.0, 4.0, vLong - along);
      vec3 c = vec3(1.0) * exp(-x * x * 2.6) * 0.9 + hex * (exp(-x * x * 0.7) * 0.9 + 0.12 * exp(-x * 0.9) * (1.0 - vAt.x * vAt.x)); gl_FragColor = vec4(c * shiver * k * mix(0.35, 1.0, ends), 1.0); }` });
/** Sparks and motes: points of light, each its own size and colour, never under a pixel. */
const emberLook = () => additive({
  uniforms: {}, vertexShader: 'attribute float size; attribute vec3 tint; varying vec3 vTint; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; float s = size * 1300.0 / max(1.0, -p.z); vTint = tint * min(1.0, s / 1.6); gl_PointSize = clamp(s, 1.6, 60.0); }',
  fragmentShader: 'varying vec3 vTint; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard; gl_FragColor = vec4(vTint * pow(1.0 - d, 1.5) * 1.6, 1.0); }' });
function build() {
  const g = new THREE.Group(), tube = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true), smooth = (u) => u * u * (3 - 2 * u);
  const drop = faded(new THREE.SphereGeometry(0.5, 12, 10).scale(2, 2, 1), (z) => smooth(clamp((z + 0.5) / 0.85))), plume = faded(new THREE.CylinderGeometry(0.25, 1, 1, 16, 8, true).rotateX(Math.PI / 2).translate(0, 0, 0.5), (z) => (1 - z) ** 1.6);
  const add = (o) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, ...o });
  const mesh = (geometry, o) => () => { const m = new THREE.Mesh(geometry, add(o)); m.frustumCulled = false; return m; };
  const pools = {
    glow: pool(g, () => new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }))),
    smoke: pool(g, () => new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTexture(), transparent: true, depthWrite: false }))),
    line: pool(g, mesh(tube, { side: THREE.DoubleSide })), bolt: pool(g, mesh(drop, { vertexColors: true })), flame: pool(g, mesh(plume, { vertexColors: true, side: THREE.DoubleSide })),
    curtain: pool(g, () => { const m = mesh(new THREE.BufferGeometry(), { side: THREE.DoubleSide, vertexColors: true })(); return m; }),
  };
  const strip = new THREE.PlaneGeometry(2, 1, 2, 40).translate(0, 0.5, 0), loose = (geometry, look) => () => { const m = new THREE.Mesh(geometry ?? new THREE.BufferGeometry(), look()); m.frustumCulled = false; return m; };
  pools.fire = pool(g, loose(null, fireLook)); pools.beam = pool(g, loose(strip, beamLook));
  const embers = new THREE.Points(new THREE.BufferGeometry(), emberLook()); embers.frustumCulled = false; g.add(embers);
  g.userData.set = ({ time = 0, glow = [], smoke = [], line = [], bolt = [], flame = [], curtain = [], fire = [], beam = [], ember = [] }) => {
    embers.visible = ember.length > 0;
    if (ember.length) { const c = new THREE.Color(), tint = ember.flatMap(([, , hex, k = 1]) => c.set(hex).multiplyScalar(k).toArray()); embers.geometry.dispose(); embers.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(ember.flatMap(([p]) => p), 3)).setAttribute('size', new THREE.Float32BufferAttribute(ember.map(([, r]) => r), 1)).setAttribute('tint', new THREE.Float32BufferAttribute(tint, 3)); }
    for (const [a, b, r, hex, k = 1] of beam) { const o = pools.beam.next(), u = o.material.uniforms; u.from.value.fromArray(a); u.to.value.fromArray(b); u.wide.value = r; u.hex.value.set(hex); u.k.value = k; u.time.value = time; }
    for (const { rows, hex, k = 1, grain = 1, salt = 0, cells = 0 } of fire) { // rows of points along which it streams; each point's own heat its fourth number, or 1. `grain`: its tongues, so many hundred across; `cells`: so many of them to a row, for one that opens out
      const o = pools.fire.next(), at = [], heat = [], flow = [], index = [], n = rows[0].length; let long = 0;
      rows.forEach((r, i) => { const m = n >> 1; if (i) long += Math.hypot(r[m][0] - rows[i - 1][m][0], r[m][1] - rows[i - 1][m][1], r[m][2] - rows[i - 1][m][2]); let across = 0;
        r.forEach(([x, y, z, l = 1], j) => { if (j) across += Math.hypot(x - r[j - 1][0], y - r[j - 1][1], z - r[j - 1][2]); at.push(x, y, z); heat.push(l); flow.push(long / (100 * grain) + salt * 7.3, cells ? (j / (n - 1)) * cells + salt : across / (100 * grain) + salt); if (i && j) { const q = i * n + j; index.push(q, q - 1, q - n, q - 1, q - n - 1, q - n); } }); });
      o.geometry.dispose(); o.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)).setAttribute('lit', new THREE.Float32BufferAttribute(heat, 1)).setAttribute('flow', new THREE.Float32BufferAttribute(flow, 2)).setIndex(index);
      const u = o.material.uniforms; u.hex.value.set(hex); u.k.value = k; u.time.value = time;
    }
    for (const [p, dir, wide, long, hex, k = 1] of bolt) for (const [w, c] of [[1, hex], [0.4, null]]) { const o = pools.bolt.next(); o.position.fromArray(p); o.quaternion.setFromUnitVectors(FORE, _a.fromArray(dir).normalize()); o.scale.set(wide * w, wide * w, long); o.material.color.set(c ?? hex).lerp(WHITE, c ? 0 : 0.6).multiplyScalar(k); }
    for (const [p, dir, wide, long, hex, k = 1] of flame) for (const [w, l, c] of [[1, 1, hex], [0.55, 0.6, null]]) { const o = pools.flame.next(); o.position.fromArray(p); o.quaternion.setFromUnitVectors(FORE, _a.fromArray(dir).normalize()); o.scale.set(wide * w, wide * w, long * l); o.material.color.set(c ?? hex).lerp(WHITE, c ? 0 : 0.6).multiplyScalar(k); }
    for (const [p, r, hex, k = 1] of glow) { const o = pools.glow.next(); o.position.fromArray(p); o.scale.setScalar(2 * r); o.material.color.set(hex).multiplyScalar(k); }
    for (const [p, r, hex, k = 1, turn = 0] of smoke) { const o = pools.smoke.next(); o.position.fromArray(p); o.scale.setScalar(2 * r); o.material.color.set(hex); o.material.opacity = k; o.material.rotation = turn; }
    for (const [a, b, r, hex, k = 1] of line) { const o = pools.line.next(); _a.fromArray(a); _b.fromArray(b); o.position.copy(_a).add(_b).multiplyScalar(0.5); _b.sub(_a); const l = _b.length() || 1; o.scale.set(r, l, r); o.quaternion.setFromUnitVectors(UP, _b.divideScalar(l)); o.material.color.set(hex).multiplyScalar(k); }
    for (const { rows, hex, k = 1 } of curtain) { // rows of points; each point's own light its fourth number
      const o = pools.curtain.next(), at = [], color = [], index = [], c = new THREE.Color(hex), n = rows[0].length;
      rows.forEach((r, i) => r.forEach(([x, y, z, lit = 1], j) => { at.push(x, y, z); color.push(c.r * lit * k, c.g * lit * k, c.b * lit * k); if (i && j) { const q = i * n + j; index.push(q, q - 1, q - n, q - 1, q - n - 1, q - n); } }));
      o.geometry.dispose(); o.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)).setAttribute('color', new THREE.Float32BufferAttribute(color, 3)).setIndex(index);
    }
    for (const p of Object.values(pools)) p.done();
  };
  return g;
}
/** What `fx` says, at `at` of what it rides on. */
export const FX = { name: 'fx', origin: true, unit: 1, pieces: { all: { object: build } }, pose({ fx = {} }, { all }) { all?.children[0].userData.set(fx); } };

export const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), sub = (a, b) => a.map((v, i) => v - b[i]), lerp = (a, b, t) => a.map((v, i) => mix(v, b[i], t)), unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
export const WARM = 0xffc070, COLD = 0x7fc4ff, RUST = 0xff8a3a;
export const put = (fx, kind, ...what) => { (fx[kind] ??= []).push(...what); };
/** A burst at `p`, `age` seconds old, `size` across. */
export function burst(fx, p, age, size, salt = 0, hex = RUST, long = 0.9) {
  const t = age / long;
  if (t < 0 || t > 1) return;
  const grow = 1 - (1 - t) ** 3;
  put(fx, 'glow', [p, size * (0.4 + 0.8 * grow), hex, 1.2 * (1 - t) ** 1.4]);
  if (t < 0.3) put(fx, 'glow', [p, size * 0.6, 0xffffff, 1.2 * (1 - t / 0.3)]);
  for (let i = 0; i < 26; i++) { const a = hash(i, salt + 5) * 6.28, u = hash(i, salt + 7) * 2 - 1, q = Math.sqrt(1 - u * u), far = size * (0.6 + 1.5 * hash(i, salt + 9)) * grow; put(fx, 'ember', [add(p, [Math.cos(a) * q, u, Math.sin(a) * q], far), size * 0.035 * (1 - t), i % 3 ? hex : 0xffe0b0, 3 * (1 - t)]); }
  for (let i = 0; i < 4; i++) { const a = hash(i, salt) * 6.28, u = hash(i, salt + 3) * 2 - 1, d = [Math.cos(a), u, Math.sin(a)]; put(fx, 'smoke', [add(p, d, size * 0.4 * grow), size * (0.25 + 0.35 * grow), t < 0.25 ? 0xa06030 : 0x2c2826, 0.65 * (1 - t), a]); }
}
/** Bolts from `from` toward `to`, one every `gap` seconds from `t0`, `n` of them, `speed` a second, as they are at `t`. */
export function shots(fx, from, to, t, { t0 = 0, n = 6, gap = 0.12, speed = 500, wide = 4, long = 40, hex = COLD, reach = 1600, flash = 26, k = 1.5 }) {
  const d = unit(sub(to, from));
  for (let i = 0; i < n; i++) { const age = t - t0 - i * gap; if (age < 0 || age * speed > reach) continue; put(fx, 'bolt', [add(from, d, age * speed), d, wide, long, hex, k]); if (age < 0.1) put(fx, 'glow', [from, flash, hex, 2 * (1 - age / 0.1)]); }
}
