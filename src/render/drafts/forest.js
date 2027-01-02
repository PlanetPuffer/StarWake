// Draft: a forest world. Trees as thick as a cruiser is high, far enough apart to fly between, on roots one can fly under,
// their crowns closed far above; over the valley an old dam, broken in the middle, its fall still pouring through into a bright
// pool. Everything is set down from the numbers below and `heightAt`.
import * as THREE from 'three';
import { createRng } from '../../core/rng.js';
import { uNoise } from '../roguenoise.js';
import { OUT, PARS, SHADOW, builder, builtPaint, paintedSky, sunPicture } from './kit.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), glsl = (v) => `vec3(${v.toArray().map((n) => n.toFixed(5)).join(',')})`;
const SUN = V(-0.52, 0.6, 0.62).normalize();
/** The dam: where it stands, its crest, the lake behind it, half its breach, half its length; the giants that frame the valley: [x, z, size]. */
const DAM = -430, CREST = 236, LAKE = 128, BREACH = 84, HALF = 640;
const GIANTS = [[-205, 330, 1.1], [238, 250, 1.15], [-330, -10, 1], [372, -60, 1.05], [-190, 700, 1], [215, 640, 1.05], [-430, 400, 1.1], [470, 330, 1], [-250, -640, 1], [290, -700, 1.1]];
const hash = (a, b = 0, c = 0) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };
const mix = (a, b, t) => a + (b - a) * t, soft = (t) => t * t * (3 - 2 * t), ease = (a, b, v) => soft(Math.min(1, Math.max(0, (v - a) / (b - a))));
const flatNoise = (x, z) => { const i = Math.floor(x), j = Math.floor(z), u = soft(x - i), v = soft(z - j); return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v); };
const folds = (x, z) => flatNoise(x, z) * 0.55 + flatNoise(x * 2.1 + 7, z * 2.1) * 0.28 + flatNoise(x * 4.3, z * 4.3 + 5) * 0.17;
const stream = (z) => 34 * Math.sin(z * 0.006 + 2.6) * ease(-330, -100, z);
/** The ground: a stream's bed, a level floor, hills to both sides, and the pool the fall has dug. */
function heightAt(x, z) {
  const q = Math.abs(x - stream(z)) + 50 * (folds(x * 0.008, z * 0.008) - 0.5), pool = Math.hypot(x / 1.25, z - DAM - 120) + 30 * (folds(x * 0.02, z * 0.02) - 0.5);
  const h = -12 + 24 * ease(26, 80, q) + 260 * ease(150, 800, q) ** 1.15 + 120 * ease(700, 1900, q) * folds(x * 0.0015, z * 0.0015) + 26 * (folds(x * 0.012 + 3, z * 0.012) - 0.5) * ease(40, 200, q) + 4 * folds(x * 0.05, z * 0.05);
  return h - (h + 18) * ease(170, 105, pool);
}
/** A tube along `path(t)`, `wide(t, q)` from its middle. */
function tube(out, path, wide, rings, round) {
  const first = out.at.length / 3;
  for (let i = 0; i <= rings; i++) {
    const t = i / rings, mid = path(t), on = path(Math.min(1, t + 0.01)).sub(path(Math.max(0, t - 0.01))).normalize(), side = V(0, 0, 0).crossVectors(on, Math.abs(on.z) > 0.9 ? V(1, 0, 0) : V(0, 0, 1)).normalize(), over = V(0, 0, 0).crossVectors(side, on);
    for (let j = 0; j < round; j++) {
      const q = j / round * 6.28319, p = mid.clone().addScaledVector(side, Math.cos(q) * wide(t, q)).addScaledVector(over, Math.sin(q) * wide(t, q));
      out.at.push(p.x, p.y, p.z);
      if (i < rings) { const o = first + i * round, n = (j + 1) % round; out.index.push(o + j, o + n, o + round + j, o + n, o + round + n, o + round + j); }
    }
  }
}
/** One giant, `fine` 1 near by and less far off: its trunk on buttresses, roots that arch clear of the ground, boughs; `tips` are where its leaves hang, `under` where its moss does. */
function giant(r, fine) {
  const out = { at: [], index: [] }, tips = [], under = [], lobes = [0, 1, 2, 3, 4, 5, 6].map((i) => [i / 7 * 6.283 + r.range(-0.25, 0.25), r.range(0.5, 1)]), bend = r.range(0, 6.283);
  const spine = (y) => V(Math.cos(bend) * 16 * Math.sin(y * 0.006), y, Math.sin(bend) * 16 * Math.sin(y * 0.006 + 0.4)), thick = (y) => 34 * (1 - 0.42 * ease(0, 520, y)) + 16 * Math.exp(-Math.max(y, 0) / 50);
  const limb = (path, wide, rings, round) => tube(out, path, wide, Math.ceil(rings * fine), Math.ceil(round * fine));
  limb((t) => spine(-50 + 640 * t), (t, q) => {
    const y = -50 + 640 * t; let w = thick(y) * (1 - 0.7 * ease(0.8, 1, t));
    for (const [a, k] of lobes) { const d = Math.cos(q - a - y * 0.0012); w += k * (34 * Math.exp(-Math.max(y, 0) / 42) + 3.5) * Math.max(0, d) ** 9; }
    return w * (1 + 0.05 * Math.sin(q * 11 + y * 0.02) + 0.09 * (flatNoise(q * 3, y * 0.02) - 0.5));
  }, 90, 72);
  for (const [a, k] of lobes) if (k > 0.58) {
    const long = 120 + 90 * k, tall = 62 + 46 * k, curl = r.range(-0.5, 0.5);
    limb((t) => { const s = 20 + long * t, q = -a + curl * t * t; return V(Math.cos(q) * s, tall * (1 - t ** 2.3) * (1 - 0.1 * t) - 46 * t ** 5, Math.sin(q) * s); }, (t, q) => (15 - 8 * t) * (1 + 0.12 * Math.sin(q * 5 + t * 9)) * (1 + 0.5 * (1 - t) ** 4), 30, 16);
  }
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4 + r.range(-0.3, 0.3), y = 300 + i * 23, long = r.range(120, 215) * (1 - i * 0.03), rise = r.range(25, 80), from = spine(y);
    const at = (t) => V(from.x + Math.cos(a + 0.35 * t * t) * long * t, y + rise * t ** 1.5 + 9 * Math.sin(t * 7 + i), from.z + Math.sin(a + 0.35 * t * t) * long * t);
    limb(at, (t) => 11 * (1 - 0.86 * t) * (1 + 0.7 * (1 - t) ** 6), 16, 9);
    for (let k = 0; k < 13; k++) { const t = 0.3 + 0.75 * k / 12, p = at(t); tips.push([p.x + r.range(-34, 34), p.y + r.range(-8, 34), p.z + r.range(-34, 34), r.range(34, 58)]); }
    for (let k = 0; k < 5; k++) { const p = at(r.range(0.12, 0.85)); under.push([p.x, p.y, p.z]); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(out.at, 3)); g.setIndex(out.index); g.computeVertexNormals();
  return { g, tips, under };
}

const SKYWARD = /* glsl */ `
varying vec3 vDir;
${PARS}
void main() {
  vec3 d = normalize(vDir); float sun = max(dot(d, ${glsl(SUN)}), 0.0), up = max(d.y, 0.0);
  vec3 c = mix(vec3(0.42, 0.5, 0.28), vec3(0.3, 0.52, 0.58), smoothstep(0.0, 0.7, up)) + vec3(0.8, 0.6, 0.25) * pow(max(sun, 0.0), 5.0) * 0.6;
  // Crowns past the real ones, in two heights, light through their holes.
  vec2 on = d.xz / (up + 0.22);
  for (int i = 0; i < 2; i++) {
    float k = 1.0 + 1.3 * float(1 - i), n = fbm(vec3(on * 1.5 * k, 3.0 + k)) * 0.55 + fbm(vec3(on * 6.0 * k, 7.0)) * 0.3 + fbm(vec3(on * 19.0 * k, 2.0)) * 0.15, leaf = smoothstep(0.46, 0.5, n + 0.1 * smoothstep(0.1, 0.6, up));
    c = mix(c, mix(vec3(0.3, 0.42, 0.14), vec3(0.07, 0.16, 0.06), float(i)) * (0.5 + 1.1 * fbm(vec3(on * 9.0 * k, 5.0))) + vec3(0.3, 0.3, 0.05) * pow(max(sun, 0.0), 4.0), leaf * smoothstep(0.02, 0.35, up) * 0.9);
  }
  // Trunks far off, each row paler.
  float side = atan(d.x, -d.z);
  for (int i = 0; i < 3; i++) { float k = 9.0 + 7.0 * float(2 - i), q = side * k + 3.0 * float(i), one = floor(q), w = 0.16 + 0.16 * n3(vec3(one, 2.0, 5.0)); c = mix(c, mix(vec3(0.36, 0.46, 0.28), vec3(0.17, 0.28, 0.18), float(i) * 0.4), smoothstep(w, w - 0.09, abs(fract(q + 0.12 * sin(up * 4.0 + one)) - 0.5)) * 0.5 * smoothstep(0.5, 0.15, up)); }
  gl_FragColor = vec4(held(c), 1.0);
}`;
const AIR = /* glsl */ `
vec3 hazed(vec3 c, vec3 at) {
  vec3 v = at - cameraPosition; float l = length(v), toward = max(dot(v / l, uSunWay) * 0.5 + 0.5, 0.0), low = exp(-max(at.y + 10.0, 0.0) / 60.0);
  vec3 air = mix(vec3(0.13, 0.29, 0.25), vec3(0.62, 0.58, 0.25), toward * toward);
  return mix(c, air, 1.0 - exp(-l * (0.00023 + 0.00036 * low * (0.4 + 1.2 * fbm(vec3(at.xz * 0.006, uTime * 0.01))))));
}
vec3 lightOn(vec3 paint, float sun, vec3 f) {
  float moss = smoothstep(0.43, 0.6, fbm(vAt * 0.035) * 0.6 + fbm(vec3(vAt.xz * 0.11, vAt.y * 0.03)) * 0.4 + 0.22 * max(f.y, 0.0));
  paint = mix(paint, mix(vec3(0.05, 0.12, 0.025), vec3(0.24, 0.34, 0.05), fbm(vAt * 0.3)), moss * 0.85);
  return paint * (sun * vec3(2.7, 2.15, 1.15) + mix(vec3(0.1, 0.14, 0.08), vec3(0.28, 0.42, 0.42), f.y * 0.5 + 0.5));
}`;
const BARK = (ground) => /* glsl */ `
varying vec3 vAt, vFace; varying float vUp;
${PARS}
${SHADOW}
${AIR}
float rough(vec3 p) { return ${ground ? 'fbm(p * 0.09) + 0.5 * fbm(p * 0.5)' : 'fbm(p * vec3(0.13, 0.012, 0.13)) * 1.3 + 0.5 * fbm(p * vec3(0.5, 0.07, 0.5))'}; }
void main() {
  vec3 g = normalize(vFace); float far = length(vAt - cameraPosition), r = rough(vAt), e = 0.4 + far * 0.002;
  vec3 f = normalize(g - ${ground ? '1.5' : '3.0'} * clamp(1.0 - far / 1800.0, 0.1, 1.0) * (vec3(rough(vAt + vec3(e, 0, 0)), rough(vAt + vec3(0, e, 0)), rough(vAt + vec3(0, 0, e))) - r) / e);
  float big = fbm(vAt * 0.021), fine = fbm(vAt * 0.4);
  ${ground ? `vec3 c = mix(vec3(0.1, 0.075, 0.04), vec3(0.2, 0.3, 0.06), smoothstep(0.36, 0.56, big * 0.6 + fine * 0.4 + 0.1 * g.y)) * (0.45 + 1.1 * fine);
  c = mix(c, vec3(0.3, 0.29, 0.25) * (0.5 + 0.9 * fine), smoothstep(0.84, 0.72, g.y)); c = mix(c, vec3(0.17, 0.16, 0.12) * (0.4 + fine), smoothstep(5.0, 1.0, vAt.y + 5.0 * fine));`
    : `vec3 c = mix(vec3(0.07, 0.045, 0.035), vec3(0.42, 0.29, 0.18), smoothstep(0.5, 1.15, r)) * (0.7 + 0.6 * big);
  float moss = smoothstep(0.42, 0.62, big * 0.7 + fine * 0.3 + 0.3 * smoothstep(-0.1, 0.8, g.y) + 0.2 * smoothstep(120.0, 0.0, vUp) - 0.08 * smoothstep(100.0, 260.0, vUp));
  c = mix(c, mix(vec3(0.05, 0.12, 0.025), vec3(0.3, 0.4, 0.06), fine) * (0.5 + 0.6 * r), moss * 0.92);`}
  float sun = max(dot(f, uSunWay), 0.0) * smoothstep(-0.1, 0.1, dot(g, uSunWay));
  if (sun > 0.0) sun *= sunAt(vAt + g * 2.5);
  vec3 d = normalize(vAt - cameraPosition), lit = c * (sun * vec3(2.9, 2.25, 1.1) + mix(vec3(0.08, 0.13, 0.1), vec3(0.2, 0.36, 0.44), f.y * 0.5 + 0.5));
  lit += vec3(0.6, 0.55, 0.2) * 0.4 * pow(1.0 - clamp(abs(dot(f, d)), 0.0, 1.0), 3.0) * max(dot(d, uSunWay), 0.0);
  gl_FragColor = vec4(held(hazed(lit, vAt)), 1.0);
  ${OUT}
}`;
const STAND = 'varying vec3 vAt, vFace; varying float vUp; void main() { mat4 m = modelMatrix;\n#ifdef USE_INSTANCING\nm = m * instanceMatrix;\n#endif\nvUp = position.y; vAt = (m * vec4(position, 1.0)).xyz; vFace = mat3(m) * normal; gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }';

/** Four pictures of green on one sheet: a spray of leaves, hanging moss, a fern, a bush; red is the shade. */
function greens(r) {
  const canvas = Object.assign(document.createElement('canvas'), { width: 1024, height: 1024 }), c = canvas.getContext('2d');
  const leaf = (x, y, l, w, a, s) => { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = `rgb(${s},${s},${s})`; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(l * 0.45, -w, l, 0); c.quadraticCurveTo(l * 0.45, w, 0, 0); c.fill(); c.restore(); };
  const heap = (x, y, n, wide, size) => { for (let i = 0; i < n; i++) { const a = r.range(0, 6.283), d = wide * Math.sqrt(r.next()) * (0.72 + 0.28 * Math.sin(a * 5 + x)); leaf(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.86, size * r.range(0.7, 1.3), size * 0.34, a + r.range(-0.9, 0.9), 60 + 185 * i / n * r.range(0.7, 1)); } };
  heap(256, 256, 520, 205, 42); heap(768, 768, 900, 205, 24);
  for (let i = 0; i < 46; i++) { const x = 540 + i * 10 + r.range(-8, 8), l = r.range(150, 480) * (0.5 + 0.5 * Math.sin(i / 46 * 3.14)); for (let y = 0; y < l; y += 7) for (const k of [-1, 1]) leaf(x + 4 * Math.sin(y * 0.03 + i), 14 + y, 17 * (1 - 0.6 * y / l), 4, 1.57 + k * 0.5, 70 + 150 * r.next()); }
  for (let i = 0; i < 15; i++) { const a = -2.9 + i / 14 * 2.66, l = r.range(170, 225); for (let t = 0; t < 1; t += 0.035) { const x = 256 + Math.cos(a) * l * t, y = 960 + Math.sin(a) * l * t * 1.7 + 130 * t * t * Math.abs(Math.cos(a)); for (const k of [-1, 1]) leaf(x, y, 50 * Math.sin(3.1 * (t * 0.85 + 0.12)), 6, a + k * 1.15, 80 + 150 * (i % 4) / 4 + 20 * k); } }
  const map = new THREE.CanvasTexture(canvas);
  Object.assign(map, { premultiplyAlpha: true, anisotropy: 4, flipY: false });
  return map;
}
/** Every leaf, fern and hanging moss, in one draw: three crossed cards each. `put([x, y, z], wide, tall, tile, face)`. */
function leaves(r, uniforms) {
  const at = [], turn = [], face = [], g = new THREE.InstancedBufferGeometry(), p = [], uv = [], index = [];
  for (let k = 0; k < 3; k++) { const c = Math.cos(k * 1.047), s = Math.sin(k * 1.047); for (const [u, v] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { p.push(u * c, v, u * s); uv.push(u * 0.5 + 0.5, v); } index.push(...[0, 1, 2, 0, 2, 3].map((i) => i + k * 4)); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index);
  return {
    put([x, y, z], wide, tall, tile, [u, v, w]) { at.push(x, y, z, wide); turn.push(r.range(0, 6.283), tall, tile, r.next()); face.push(u, v, w); },
    mesh() {
      for (const [name, list, n] of [['aAt', at, 4], ['aTurn', turn, 4], ['aFace', face, 3]]) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(list), n));
      const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
        uniforms: { ...uniforms, uGreen: { value: greens(r) } }, side: THREE.DoubleSide,
        vertexShader: `attribute vec4 aAt, aTurn; attribute vec3 aFace; uniform float uTime; varying vec3 vAt, vFace; varying vec2 vUv; varying vec2 vKind;
void main() { float c = cos(aTurn.x), s = sin(aTurn.x), lie = aTurn.z < 0.5 ? 0.6 : 0.0; vec3 p = vec3(position.x * aAt.w, position.y * aTurn.y, position.z * aAt.w); if (aTurn.z < 0.5 || aTurn.z > 2.5) { p.y -= aTurn.y * 0.5; p.yz = mat2(cos(lie), sin(lie), -sin(lie), cos(lie)) * p.yz; } if (aTurn.z > 0.5 && aTurn.z < 1.5) p.y -= aTurn.y;
  p.xz = mat2(c, s, -s, c) * p.xz; p.x += sin(uTime * 0.8 + aAt.x * 0.05) * 0.02 * aTurn.y; vAt = aAt.xyz + p; vFace = normalize(aFace * 1.2 + p / (aAt.w + aTurn.y)); vKind = aTurn.zw; vUv = (vec2(uv.x, 1.0 - uv.y) + vec2(mod(aTurn.z, 2.0), floor(aTurn.z / 2.0 + 0.01))) * 0.5; gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }`,
        fragmentShader: `uniform sampler2D uGreen; varying vec3 vAt, vFace; varying vec2 vUv, vKind;\n${PARS}\n${SHADOW}\n${AIR}
void main() { vec4 t = texture2D(uGreen, vUv); if (t.a < 0.42) discard; float shade = t.r / t.a, h = vKind.y; vec3 f = normalize(vFace), d = normalize(vAt - cameraPosition);
  vec3 c = mix(mix(vec3(0.06, 0.2, 0.035), vec3(0.3, 0.4, 0.05), h), mix(vec3(0.05, 0.19, 0.11), vec3(0.45, 0.4, 0.06), h), step(0.78, fract(h * 7.3))); if (vKind.x > 0.5 && vKind.x < 1.5) c = mix(vec3(0.2, 0.28, 0.1), vec3(0.34, 0.4, 0.16), h);
  float sun = sunAt(vAt + uSunWay * 14.0), through = pow(max(dot(d, uSunWay), 0.0), 2.0);
  vec3 lit = c * shade * (sun * (vec3(2.6, 2.1, 0.9) * (0.35 + 0.65 * max(dot(f, uSunWay), 0.0)) + vec3(1.9, 2.2, 0.5) * through) + mix(vec3(0.07, 0.13, 0.1), vec3(0.24, 0.46, 0.5), f.y * 0.5 + 0.5));
  gl_FragColor = vec4(held(hazed(lit, vAt)), 1.0); ${OUT} }`,
      }));
      mesh.frustumCulled = false; mesh.userData.count = at.length / 4;
      return mesh;
    },
  };
}

const STONE = 0xb8b3a0, PALE = 0xd0cab4, RUST = 0xa04c28, STEEL = 0x59645f, DARK = 0x2b322f, TEAL = 0x2f7a70, WARM = 0xffb860;
/** How far down the valley the dam stands at `x` (it bows upstream), and what is left of it there. */
const bow = (x) => DAM - 70 * (1 - (x / HALF) ** 2), left = (x) => { const q = Math.abs(x + 6) - BREACH; return q < 0 ? LAKE - 42 + 16 * hash(Math.round(x / 9)) : Math.min(CREST, LAKE - 20 + q * 2.5 + 34 * (hash(Math.round(x / 14), 3) - 0.5)); };
function dam(b, r, lamps, hang) {
  const light = (x, y, z, size = 1.3) => { b.at(0, 0, 0).ball([x, y, z], size, WARM, 1.7); lamps.push([x, y, z, size * 9]); };
  const W = 14, H = 11;
  for (let x = -HALF; x < HALF; x += W) {
    const top = left(x), z = bow(x), yaw = -Math.atan2(bow(x + 1) - z, 1), broken = top < CREST - 2;
    for (let y = -22; y < top; y += H) { const thick = 20 + 42 * (1 - y / CREST) ** 1.5, last = y + H >= top; b.at(x, y + H / 2, z, yaw + (last && broken ? r.range(-0.2, 0.2) : 0), 0, last && broken ? r.range(-0.18, 0.18) : 0).box([0, 0, 0], [W * (last && broken ? r.range(0.6, 1) : 1.02), H * 1.01, thick + (hash(x, y) > 0.9 ? 2.4 : 0)], hash(x, y, 2) > 0.55 ? STONE : PALE); }
    if (broken && Math.abs(x) > BREACH - 20) for (let i = 0; i < 5; i++) b.at(x, top, z).beam([r.range(-6, 6), -4, r.range(-9, 9)], [-Math.sign(x) * r.range(4, 15), r.range(3, 15), r.range(-12, 12)], 0.35, RUST);
    if (!broken) { b.at(x, CREST, z, yaw).box([0, 1, 0], [W + 1, 4, 30], PALE).box([0, 5, 14], [W + 1, 4, 1.6], STONE).box([0, 5, -14], [W + 1, 4, 1.6], STONE); if (Math.round((x + HALF) / W) % 5 === 0) { b.beam([0, 4, 12], [0, 17, 12], 0.5, DARK); if (hash(x) > 0.3) light(x, CREST + 18, z + 12); } }
    for (let i = 0; i < 2; i++) if (r.next() > 0.35) hang.push([x + r.range(-7, 7), Math.min(top, CREST) + 2, z + (20 + 42 * (1 - Math.min(top, 230) / CREST) ** 1.5) / 2 + 3, broken ? 40 : 66]);
  }
  // Buttresses down its face, an arched gallery and its windows between them.
  for (let x = -HALF + 40; x < HALF; x += 73) {
    const top = Math.min(left(x), left(x + 10), left(x - 10)) - 8, z = bow(x); if (Math.abs(x) < BREACH + 20) continue;
    b.at(x, 0, z).beam([0, -24, 70], [0, top, 14], 13, STONE, { square: true }).box([0, top / 2 - 10, 12], [11, top, 40], STONE).box([0, top + 3, 15], [18, 7, 16], PALE);
    for (let k = 1; k < 5; k++) { const u = x + k * 14.6; if (left(u) < CREST - 2) continue; b.at(u, 190, bow(u) + 13).box([0, 0, 0], [8, 16, 4], DARK).drum([0, 8, 0], 4, 4, DARK).box([0, -9, 1], [11, 2, 6], PALE); if (hash(u) > 0.55) { b.box([0, -1, 2.2], [5, 9, 0.5], WARM, 0.9); lamps.push([u, 190, bow(u) + 18, 13]); } }
  }
  // Two valve towers on the crest, domed.
  for (const x of [-236, 222]) { const z = bow(x); b.at(x, CREST, z - 4).drum([0, 22, 0], 19, 48, PALE).drum([0, 47, 0], 22, 4, STONE).ball([0, 48, 0], 18, TEAL, 0, 0.8).drum([0, 66, 0], 2, 12, RUST).drum([0, 4, 0], 22, 8, STONE); for (let i = 0; i < 10; i++) { const a = i * 0.628; b.box([Math.cos(a) * 19, 30, Math.sin(a) * 19], [4, 14, 4], i % 3 ? DARK : WARM, i % 3 ? 0 : 0.9); } light(x, CREST + 74, z - 4, 2); }
  // What the breach laid bare: floors, pipes and stairs in both ends.
  for (const e of [-1, 1]) {
    const x = e * (BREACH + 4), z = bow(x);
    for (let k = 0; k < 5; k++) { const y = 22 + k * 26, out = 8 + 9 * hash(k, e); b.at(x, y, z).box([-e * out * 0.3, 0, 2], [34 + out, 2.4, 34], PALE).box([e * 6, 11, 16], [26, 20, 1], DARK).beam([-e * 16, 4, -8], [e * 20, 4, -8], 2.2, k % 2 ? RUST : TEAL); if (k % 2) light(x - e * 4, y + 15, z + 19); }
    for (let k = 0; k < 6; k++) { const s = k % 2 ? 1 : -1, y = 8 + k * 21, u = x + e * 26; b.at(u, y, z + 44).beam([-s * 15, 0, 0], [s * 15, 21, 0], 1.6, RUST, { square: true }).beam([-s * 15, 0, 7], [s * 15, 21, 7], 1.6, RUST, { square: true }).box([s * 17, 21, 3.5], [8, 1.5, 12], STEEL); for (let i = 0; i < 9; i++) b.box([s * (-14 + i * 3.5), 1 + i * 2.35, 3.5], [3, 0.7, 7], PALE); for (const q of [-20, 20]) b.beam([q, 0, 3.5], [q, 22, 3.5], 0.9, RUST, { square: true }); }
  }
  // The power house at its foot, its roof gone: turbines on their side, their pipes down the dam's face.
  b.at(214, 8, -352).box([0, 0, 0], [190, 10, 84], STONE).box([0, 26, -40], [190, 50, 5], PALE).box([94, 22, 0], [5, 40, 84], PALE).box([-40, 9, 42], [100, 12, 4], STONE);
  for (let i = 0; i < 9; i++) b.beam([-92 + i * 23, 4, 40], [-92 + i * 23, i % 4 === 1 ? 24 : 50, 40], 2, RUST, { square: true }).beam([-92 + i * 23, 50, i % 3 ? 40 : -10], [-92 + i * 23, 50, -40], 1.5, RUST, { square: true });
  for (let i = 0; i < 3; i++) {
    const x = 150 + i * 62, top = bow(x);
    b.at(x, 40, -350, 0, Math.PI / 2 - 0.12 * i).drum([0, 0, 0], 8, 26, RUST).rim([0, 9, 0], 25, TEAL).rim([0, -9, 0], 25, TEAL).drum([0, 13, 0], 5, 8, PALE);
    for (let k = 0; k < 16; k++) { const a = k * 0.3927; b.beam([Math.cos(a) * 7, -8, Math.sin(a) * 7], [Math.cos(a + 0.3) * 25, 8, Math.sin(a + 0.3) * 25], 2.2, k % 5 ? STEEL : RUST, { square: true }); }
    b.at(0, 0, 0).beam([x, 128, top + 20], [x, i === 1 ? 74 : 40, i === 1 ? top + 48 : -392], 9, i === 1 ? RUST : TEAL); for (let k = 0; k < 4; k++) if (i !== 1) { const t = k / 4 + 0.1; b.at(x, mix(128, 40, t), mix(top + 20, -392, t)).ball([0, 0, 0], 10.4, STEEL, 0, 0.5); }
    light(x + 30, 54, -311);
  }
  // Blocks the flood threw down, in the pool and the stream.
  for (let i = 0; i < 46; i++) { const t = r.next(), x = r.range(-125, 125) * (1 - 0.4 * t), z = DAM + 50 + 330 * t * t, s = r.range(6, 22) * (1 - 0.4 * t); b.at(x + stream(z), heightAt(x + stream(z), z) + s * 0.4, z, r.range(0, 6), r.range(-0.6, 0.6), r.range(-0.5, 0.5)).box([0, 0, 0], [s * 1.5, s, s * 1.2], STONE); }
}

/** Water, a grid at `y`, each corner knowing how deep it stands; the fall is such a grid bent over the sill. */
const WATER = /* glsl */ `
varying vec3 vAt; varying vec2 vRun; varying float vDeep;
${PARS}
${SHADOW}
${AIR}
void main() {
  vec3 d = normalize(vAt - cameraPosition), c; float a = 1.0, sun = sunAt(vAt + uSunWay * 6.0);
  if (vRun.x < -5.0) {
    vec2 q = vAt.xz; float far = length(vAt - cameraPosition), e = 0.5 + far * 0.004, h = fbm(vec3(q * 0.09, uTime * 0.12)), foot = length((q - vec2(0.0, ${(DAM + 24).toFixed(1)})) / vec2(1.5, 1.0));
    vec3 n = normalize(vec3(h - fbm(vec3((q + vec2(e, 0)) * 0.09, uTime * 0.12)), 0.45 * e, h - fbm(vec3((q + vec2(0, e)) * 0.09, uTime * 0.12)))), w = reflect(d, n); w.y = abs(w.y);
    c = mix(mix(vec3(0.13, 0.3, 0.2), vec3(0.015, 0.17, 0.16), smoothstep(0.0, 14.0, vDeep)) * (0.85 + 0.5 * sun), textureLod(uSky, w, 1.0).rgb, 0.06 + 0.7 * pow(clamp(1.0 - dot(n, -d), 0.0, 1.0), 4.0));
    float rings = 0.5 + 0.5 * sin(foot * 0.3 - uTime * 2.0 + 6.0 * h), foam = smoothstep(110.0, 20.0, foot + 60.0 * (h - 0.5)) * (0.45 + 0.55 * rings) * step(vAt.y, 50.0) + smoothstep(2.2, 0.3, vDeep) * smoothstep(0.4, 0.6, h) * 0.7;
    c = mix(c, vec3(0.75, 0.85, 0.78) * (0.5 + 0.6 * sun), clamp(foam, 0.0, 1.0) * 0.9);
    c += vec3(1.0, 0.85, 0.5) * pow(max(dot(w, uSunWay), 0.0), 90.0) * sun;
  } else {
    float fall = vRun.y, s = fbm(vec3(vRun.x * 9.0, fall * 1.1 - uTime * 0.5, 1.0)) * 0.55 + fbm(vec3(vRun.x * 34.0, fall * 2.4 - uTime * 0.9, 4.0)) * 0.45;
    a = smoothstep(0.24, 0.42, s + 0.24 * (1.0 - fall)) * smoothstep(1.0, 0.86, abs(vRun.x) + 0.12 * fbm(vec3(fall * 5.0, 1.0, 1.0)));
    c = mix(vec3(0.2, 0.42, 0.4), vec3(0.9, 0.97, 0.92), smoothstep(0.34, 0.6, s + 0.12 * fall)) * (0.5 + 0.55 * sun);
  }
  gl_FragColor = vec4(held(hazed(c, vAt)), a);
  ${OUT}
}`;
function water(uniforms) {
  const at = [], run = [], deep = [], index = [];
  const grid = (n, m, put) => { const first = at.length / 3; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const [x, y, z, u, v, w] = put(i / n, j / m); at.push(x, y, z); run.push(u, v); deep.push(w); if (i < n && j < m) { const o = first + j * (n + 1) + i; index.push(o, o + 1, o + n + 1, o + 1, o + n + 2, o + n + 1); } } };
  grid(130, 260, (s, t) => { const z = mix(DAM - 30, 1500, t), x = mix(-230, 230, s) + stream(z); return [x, 0, z, -9, 0, -heightAt(x, z)]; });
  grid(60, 60, (s, t) => { const x = mix(-760, 760, s), z = mix(-2400, bow(0) + 4, t); return [x, LAKE, z, -9, 0, LAKE - heightAt(x, z)]; });
  for (const [x, wide, out, drop] of [[0, 74, 34, 0], [-40, 26, 48, 0.1], [36, 32, 54, 0.06]]) grid(48, 50, (s, t) => { const u = s * 2 - 1, f = Math.max(0, t * 1.15 - 0.15); return [x + u * wide * (1 + 0.12 * f) + 3 * Math.sin(s * 19), LAKE + 1 - LAKE * f * f - 6 * drop * 10 * (t > 0.1), bow(0) + 6 + out * t + 62 * f + 7 * Math.sin(s * 13 + x) * f, u, t, 9]; });
  const g = new THREE.BufferGeometry();
  for (const [name, list, n] of [['position', at, 3], ['aRun', run, 2], ['aDeep', deep, 1]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, n));
  g.setIndex(index);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms, transparent: true, side: THREE.DoubleSide, fragmentShader: WATER, vertexShader: 'attribute vec2 aRun; attribute float aDeep; varying vec3 vAt; varying vec2 vRun; varying float vDeep; void main() { vAt = position; vRun = aRun; vDeep = aDeep; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }' }));
  mesh.frustumCulled = false; mesh.renderOrder = 10;
  return mesh;
}
/** Light in the air, one draw: shafts down from the crowns (kind 0), spray and mist (1), lamps (2), and the bow in the spray (3). */
function air(r, lamps, uniforms) {
  const at = [], kind = [], corner = [], index = [], put = (p, k) => { const o = at.length / 3; for (const c of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { at.push(...p); kind.push(...k); corner.push(...c); } index.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  for (let i = 0; i < 74; i++) { const z = r.range(-420, 900), x = stream(z) + r.range(-330, 330); put([x, heightAt(x, z) + 215, z], [r.range(7, 26), 290, 0, r.next()]); }
  for (let i = 0; i < 90; i++) put([r.range(-95, 95), r.range(2, 50), DAM + r.range(5, 90)], [r.range(20, 46), 0, 1, r.next()]);
  for (let i = 0; i < 60; i++) { const z = r.range(-300, 1100), x = stream(z) + r.range(-190, 190); put([x, heightAt(x, z) + r.range(6, 16), z], [r.range(50, 110), 0.3, 1, r.next()]); }
  for (const [x, y, z, size] of lamps) put([x, y, z], [size, 0, 2, r.next()]);
  put([30, 62, DAM + 95], [230, 0, 3, 0]);
  const g = new THREE.BufferGeometry();
  for (const [name, list, n] of [['position', at, 3], ['aKind', kind, 4], ['aCorner', corner, 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, n));
  g.setIndex(index);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec4 aKind; attribute vec2 aCorner; uniform vec3 uSunWay; uniform float uTime; varying vec3 vAt; varying vec4 vKind; varying vec2 vOn; varying float vNear;
void main() { vec3 to = normalize(position - cameraPosition), side = normalize(cross(to, aKind.z < 0.5 ? uSunWay : vec3(0.0, 1.0, 0.0))), up = aKind.z < 0.5 ? uSunWay : cross(side, to); float tall = aKind.z < 0.5 ? aKind.y : aKind.x * (aKind.y > 0.1 && aKind.z < 1.5 ? 0.32 : 1.0);
  vec3 p = position; if (aKind.z > 0.5 && aKind.z < 1.5 && aKind.y < 0.1) p.y += 12.0 * sin(uTime * 0.3 + aKind.w * 6.3); vAt = p + side * aCorner.x * aKind.x + up * aCorner.y * tall; vKind = aKind; vOn = aCorner; vNear = smoothstep(20.0, 130.0, length(p - cameraPosition)); gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }`,
    fragmentShader: `varying vec3 vAt; varying vec4 vKind; varying vec2 vOn; varying float vNear;\n${PARS}
void main() { float l = length(vOn); vec3 d = normalize(vAt - cameraPosition), c = vec3(0.0); float a = 0.0;
  if (vKind.z < 0.5) c = vec3(0.95, 0.82, 0.34) * 0.115 * pow(max(1.0 - abs(vOn.x), 0.0), 1.5) * smoothstep(-1.0, -0.5, vOn.y) * smoothstep(1.0, 0.55, vOn.y) * (0.35 + fbm(vAt * 0.03 + uTime * 0.02)) * (0.55 + 0.9 * max(dot(d, uSunWay), 0.0)) * vNear;
  else if (vKind.z < 1.5) { a = smoothstep(1.0, 0.1, l) * smoothstep(0.22, 0.7, fbm(vec3(vAt.xy * 0.045, vAt.z * 0.045 + uTime * 0.08))) * (vKind.y > 0.1 ? 0.2 : 0.17) * vNear; c = (vKind.y > 0.1 ? vec3(0.34, 0.45, 0.3) : vec3(0.5, 0.58, 0.48)) * a; }
  else if (vKind.z < 2.5) c = vec3(1.0, 0.55, 0.2) * 0.34 * pow(max(1.0 - l, 0.0), 2.6);
  else { float q = (degrees(acos(clamp(dot(d, -uSunWay), -1.0, 1.0))) - 39.6) / 3.4; c = clamp(vec3(smoothstep(0.35, 0.8, q), 1.0 - abs(q - 0.5) * 2.6, smoothstep(0.62, 0.15, q)), 0.0, 1.0) * smoothstep(0.0, 0.2, q) * smoothstep(1.0, 0.82, q) * 0.34 * smoothstep(1.0, 0.35, l); }
  gl_FragColor = vec4(c, a); ${OUT} gl_FragColor.a = a; }`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 40;
  return mesh;
}

export function createForest() {
  const r = createRng(11).fork('forest'), object = new THREE.Group(), lamps = [], hang = [], sky = paintedSky(SKYWARD, {}), sun = sunPicture(SUN, V(0, 120, 60), 1000);
  const uniforms = { uNoise, uSky: { value: sky.texture }, uSunWay: { value: SUN }, uTime: { value: 0 }, ...sun.uniforms }, green = leaves(r, uniforms), shade = [], m = new THREE.Matrix4(), at = V(0, 0, 0);
  // The giants: those that frame the valley, and the rest of the wood round them, none in the way down the middle.
  const stood = [...GIANTS];
  for (let i = -8; i <= 8; i++) for (let j = -9; j <= 7; j++) { const x = (i + 0.7 * hash(i, j)) * 250, z = (j + 0.7 * hash(j, i, 4)) * 250; if (Math.abs(x) > 190 && Math.abs(z - DAM) > 110 && stood.every(([u, w]) => Math.hypot(x - u, z - w) > 185)) stood.push([x, z, 0.85 + 0.4 * hash(i, j, 9)]); }
  const kinds = Array.from({ length: 8 }, (_, k) => giant(createRng(20 + k % 4), k < 4 ? 1 : 0.4)), bark = new THREE.ShaderMaterial({ uniforms, vertexShader: STAND, fragmentShader: BARK(false), side: THREE.DoubleSide });
  const trunks = kinds.map(({ g, tips, under }, k) => {
    const mine = stood.filter(([x, z], i) => i % 4 === k % 4 && (Math.hypot(x, z) > 620) === k > 3), mesh = new THREE.InstancedMesh(g, bark, mine.length);
    mine.forEach(([x, z, size], i) => {
      m.compose(V(x, heightAt(x, z), z), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), hash(x, z) * 6.283), V(size, size * (0.9 + 0.25 * hash(z, x)), size)); mesh.setMatrixAt(i, m);
      for (const [u, v, w, s] of tips) { at.set(u, v, w).applyMatrix4(m); green.put(at.toArray(), s * size, s * 1.5 * size, 0, [u / 200, 0.5 + (v - 440) / 200, w / 200]); if (r.next() > 0.62) shade.push([at.x, at.y, at.z, s * 0.62]); }
      for (const [u, v, w] of under) { at.set(u, v, w).applyMatrix4(m); if (r.next() > 0.3) green.put(at.toArray(), r.range(9, 22), r.range(50, 150), 1, [0, 0.2, 0]); }
    });
    mesh.frustumCulled = false;
    return mesh;
  });
  // The smaller wood on the hills, then ferns and bushes on the floor.
  const b = builder(), wood = [];
  for (let i = 0; i < 1500; i++) { const z = r.range(-1700, 1300), x = r.range(-1000, 1000), q = Math.abs(x - stream(z)), y = heightAt(x, z), tall = r.range(34, 92); if (q < 125 + 60 * hash(i) || (z < DAM + 90 && (y < LAKE + 3 || z > DAM - 110)) || stood.some(([u, w]) => Math.hypot(x - u, z - w) < 62)) continue; wood.push([x, y, z, tall]); }
  for (const [x, y, z, tall] of wood) { if (Math.hypot(x, z) < 900) b.at(x, y, z).beam([0, -4, 0], [r.range(-5, 5), tall * 0.8, r.range(-5, 5)], tall * 0.022, 0x4a3526); for (let k = 0; k < 6; k++) { const a = r.range(0, 6.283), d = tall * 0.26 * (k ? 1 : 0), u = Math.cos(a) * d, w = Math.sin(a) * d; green.put([x + u, y + tall * r.range(0.5, 0.95), z + w], tall * 0.27, tall * 0.42, k % 2 ? 0 : 3, [u / tall * 2, 0.6, w / tall * 2]); } if (r.next() > 0.5) shade.push([x, y + tall * 0.75, z, tall * 0.25]); }
  for (let i = 0; i < 9000; i++) { const z = r.range(-400, 900), x = stream(z) + r.range(-1, 1) * 380, y = heightAt(x, z); if (y < 2.5) continue; const s = r.range(4, 10) * (r.next() > 0.93 ? 1.8 : 1), bush = r.next() > 0.72; green.put([x, y + (bush ? s * 0.4 : -0.6), z], s, s * 1.3, bush ? 3 : 2, [0, 1, 0]); }
  dam(b, r, lamps, hang);
  for (const [x, y, z, l] of hang) green.put([x, y, z], r.range(7, 15), l * r.range(0.4, 1.2), 1, [0, 0.3, 0.8]);
  for (let x = -HALF; x < HALF; x += 7) if (left(x) >= CREST && r.next() > 0.45) { const s = r.range(6, 15); green.put([x, CREST + 5 + s * 0.3, bow(x) + r.range(-11, 11)], s, s * 1.3, r.next() > 0.5 ? 3 : 2, [0, 1, 0.3]); }
  const land = new THREE.PlaneGeometry(2, 2, 300, 300).rotateX(-Math.PI / 2), p = land.attributes.position;
  for (let i = 0; i < p.count; i++) { const [x, z] = [p.getX(i), p.getZ(i)].map((v) => 900 * v + 2300 * v * Math.abs(v) ** 3); p.setXYZ(i, x, heightAt(x, z) - 0.5, z); }
  land.computeVertexNormals();
  const ground = new THREE.Mesh(land, new THREE.ShaderMaterial({ uniforms, vertexShader: STAND, fragmentShader: BARK(true) })), built = b.mesh(builtPaint(AIR, uniforms, [0.1, 0.17, 0.04]));
  const blobs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), bark, shade.length);
  shade.forEach(([x, y, z, s], i) => blobs.setMatrixAt(i, m.makeScale(s, s * 0.7, s).setPosition(x, y, z)));
  ground.frustumCulled = blobs.frustumCulled = false;
  object.add(sky.mesh, ground, ...trunks, built, green.mesh(), water(uniforms), air(r, lamps, uniforms));
  return {
    object, sun: SUN,
    bake(renderer) { sky.bake(renderer); sun.draw(renderer, [ground, ...trunks, built, blobs]); blobs.dispose(); },
    update(time) { uniforms.uTime.value = time; },
  };
}
