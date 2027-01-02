// Draft A: inside a giant's rings. The far world, its rings and their shadows are painted once into a cube map; near by the
// ring is real: three kinds of rock in lanes, a thin floor of dust that takes their shadows, a shepherd moon in the furrow
// it has ploughed, and an ice-cutting works on a berg.
import * as THREE from 'three';
import { createRng } from '../../core/rng.js';
import { createCubeBake } from '../cubebake.js';
import { uNoise } from '../roguenoise.js';
import { OUT, PARS, SHADOW, builder, builtPaint, sunPicture } from './kit.js';

const V = (...a) => new THREE.Vector3(...a);
const AWAY = V(0.42, 0.13, -0.9).normalize();               // to the middle of the world
const SUN = V(-0.8, 0.33, 0.2).normalize();
const OUTWARD = V(-AWAY.x, 0, -AWAY.z).normalize(), ALONG = V(-OUTWARD.z, 0, OUTWARD.x);
const FURROW = -900, MOON = OUTWARD.clone().multiplyScalar(FURROW).addScaledVector(ALONG, 900).setY(-40), MOON_WIDE = 190;
const BERG = V(-330, -60, -620), BERG_LONG = 240;
const glsl = (v) => `vec3(${v.toArray().map((n) => n.toFixed(5)).join(',')})`;

/** How thick the ring is, `o` outward of the field's middle and `a` along: lanes, clean gaps, and the moon's furrow with its waves. */
const LANES = /* glsl */ `
float lanes(float o) {
  float l = 0.5 + 0.5 * sin(o * 0.0121 + 1.1) * sin(o * 0.0047 + 0.6);
  return mix(0.1, 1.0, smoothstep(0.34, 0.62, l + 0.16 * sin(o * 0.043))) * smoothstep(70.0, 210.0, abs(o - 30.0));
}
float furrow(float o, float a) {
  float behind = a - ${MOON.dot(ALONG).toFixed(1)}, wave = 46.0 * sin(behind * 0.011) * exp(-abs(behind) * 0.0011);
  return smoothstep(95.0, 130.0, abs(o - ${FURROW.toFixed(1)} - wave));
}`;
const lanesAt = (o, a) => {
  const s = (x, y, v) => { const t = Math.min(1, Math.max(0, (v - x) / (y - x))); return t * t * (3 - 2 * t); }, behind = a - MOON.dot(ALONG);
  const l = 0.5 + 0.5 * Math.sin(o * 0.0121 + 1.1) * Math.sin(o * 0.0047 + 0.6);
  return (0.1 + 0.9 * s(0.34, 0.62, l + 0.16 * Math.sin(o * 0.043))) * s(70, 210, Math.abs(o - 30)) * s(95, 130, Math.abs(o - FURROW - 46 * Math.sin(behind * 0.011) * Math.exp(-Math.abs(behind) * 0.0011)));
};

const SKY = /* glsl */ `
varying vec3 vDir;
${PARS}
const vec3 C = ${glsl(AWAY)} * 1.72, N = normalize(vec3(-0.02, 1.0, 0.0)); // the world's middle, its radius the unit; the rings' pole
const float LOW = 0.0085;
float many(vec3 p) { return fbm(p) * 0.8 + 0.2 * fbm(p * 5.3 + 3.0); }
float ring(float r) {
  float f = fbm(vec3(r * 21.0, 3.0, 1.0)) * 0.6 + fbm(vec3(r * 90.0, 7.0, 1.0)) * 0.55;
  return smoothstep(1.2, 1.26, r) * smoothstep(2.75, 2.66, r) * smoothstep(0.3, 0.72, f) * (1.0 - 0.94 * smoothstep(0.035, 0.022, abs(r - 2.05))) * (1.0 - 0.9 * smoothstep(0.014, 0.008, abs(r - 1.47)));
}
vec3 giant(vec3 n, vec3 d) {
  float lat = dot(n, N) ;
  vec3 e = normalize(cross(N, vec3(0.3, 0.1, 1.0))), g = cross(N, e), q = vec3(dot(n, e), lat * 3.4, dot(n, g));
  float w = many(q * 3.0), w2 = many(q * vec3(7.0, 9.0, 7.0) + w * 2.4), fine = many(q * vec3(20.0, 32.0, 20.0) + w2 * 4.0);
  // storms: the bands wound round their eyes
  float storm = 0.0, turn = 0.0;
  for (int i = 0; i < 5; i++) {
    float k = float(i); vec3 at = normalize(-C + vec3(sin(k * 2.4) * 1.0, (fract(k * 0.618) - 0.5) * 1.3, cos(k * 1.7) * 0.7)); float wide = 0.05 + 0.09 * fract(k * 0.37 + 0.2), r = length((n - at) * vec3(0.5, 1.7, 0.5)) / wide + (w2 - 0.5) * 1.3;
    storm = max(storm, smoothstep(1.0, 0.35, r) * (0.25 + 1.0 * fine)); turn += exp(-r * r * 0.7);
  }
  float y = lat * 10.0 + (w - 0.5) * 1.1 + (w2 - 0.5) * 0.9 * (0.5 + turn), b = 0.5 + 0.5 * sin(y * 2.3), b2 = 0.5 + 0.5 * sin(y * 5.9 + 1.0);
  vec3 c = mix(vec3(0.07, 0.25, 0.37), vec3(0.8, 0.7, 0.54), smoothstep(0.2, 0.8, b + (fine - 0.5) * 0.7));
  c = mix(c, vec3(0.62, 0.24, 0.13), 0.85 * smoothstep(0.55, 0.95, b2) * smoothstep(0.35, 0.7, b));
  c = mix(c, vec3(0.1, 0.25, 0.4), 0.5 * smoothstep(0.55, 0.95, abs(lat)));
  c *= 0.3 + 1.3 * fine + 0.25 * sin(lat * 61.0 + w2 * 9.0) * w;
  c = mix(c, vec3(0.98, 0.86, 0.7), storm * 0.7);
  float sun = dot(n, uSunWay), day = smoothstep(-0.1, 0.75, sun);
  float t = lat / dot(uSunWay, N), shade = 0.0; // the sun taken from under the plane here: its true shadow lies on the half the rings hide
  if (t > 0.0) { vec3 o = n + uSunWay * t; shade = ring(length(o - N * dot(o, N))); }
  float face = clamp(dot(-d, n), 0.0, 1.0);
  c *= day * (1.0 - 0.86 * shade) * 1.05 + 0.012;
  return mix(c, vec3(0.5, 0.78, 0.95) * smoothstep(-0.2, 0.5, sun), 0.75 * pow(max(1.0 - face, 0.0), 3.2));
}
void main() {
  vec3 d = normalize(vDir), q = d * 2.0 + 9.0;
  float f = many(q), g = many(q * 2.2 + f * 2.5), s = max(dot(d, uSunWay), 0.0);
  vec3 c = vec3(0.006, 0.012, 0.03) + vec3(0.02, 0.07, 0.1) * smoothstep(0.38, 0.7, f * 0.5 + g * 0.5) + vec3(0.13, 0.05, 0.1) * pow(max(smoothstep(0.42, 0.72, g), 0.0), 2.0) * smoothstep(0.4, 0.6, f);
  vec3 cell = floor(d * 260.0); float star = n3(cell * 1.37 + 0.5);
  c += vec3(0.8, 0.9, 1.0) * smoothstep(0.985, 1.0, star) * smoothstep(0.5, 0.1, length(fract(d * 260.0) - 0.5)) * 1.2;
  c += vec3(1.0, 0.93, 0.8) * (0.05 * pow(max(s, 0.0), 5.0) + 0.3 * pow(max(s, 0.0), 60.0) + 9.0 * smoothstep(0.99985, 0.99993, s));
  float b = dot(d, C), h = b * b - dot(C, C) + 1.0, far = 1e9;
  if (h > 0.0 && b > 0.0) { far = b - sqrt(h); c = mix(c, giant(normalize(d * far - C), d), exp(min(dot(d, N), 0.0) * 22.0)); } // lost in the dust under the plane
  else if (b > 0.0 && dot(d, N) > 0.0) { float e = sqrt(dot(C, C) - b * b) - 1.0; vec3 rim = normalize(d * b - C); c += vec3(0.3, 0.7, 0.95) * smoothstep(-0.2, 0.5, dot(rim, uSunWay)) * (0.7 * exp(-e * 90.0) + 0.2 * exp(-e * 16.0)); }
  // the rings, the eye being just over them
  float down = dot(d, N), t = -LOW / down;
  vec3 over = C - N * (dot(C, N) + LOW);
  if (down < 0.0) {
    vec3 p = d * t - over - N * LOW; float r = length(p);
    if (t < 9.0) {
      vec3 wp = d * t;
      bool hid = far < t;
      float k = ring(r), slant = clamp(0.35 + 0.02 / max(-down, 0.004), 0.0, 1.0), grain = 0.72 + 0.56 * fbm(vec3(r * 260.0, 1.0, 5.0));
      vec3 o = p - N * dot(p, N); float back = -dot(o, uSunWay), off = length(o + uSunWay * back), night = back > 0.0 ? smoothstep(1.03, 0.97, off) : 0.0;
      vec3 tone = mix(vec3(0.62, 0.72, 0.8), vec3(0.86, 0.76, 0.64), fbm(vec3(r * 11.0, 9.0, 2.0)));
      float a = hid ? 0.0 : clamp(k * (0.5 + 0.5 * slant) * 1.15, 0.0, 0.97);
      c = mix(c, tone * grain * (0.72 * (1.0 - 0.94 * night) + 0.35 * pow(max(s, 0.0), 6.0) + 0.02), a);
    }
  }
  gl_FragColor = vec4(held(c) + max(vec3(0.0), c - 2.0) , 1.0);
}`;

const AIR = /* glsl */ `
vec3 hazed(vec3 lit, vec3 at) {
  vec3 d = at - cameraPosition; float l = length(d), s = max(dot(d / l, uSunWay), 0.0);
  return mix(lit, textureLod(uSky, d, 5.0).rgb * 0.8 + vec3(0.1, 0.14, 0.17) + vec3(0.5, 0.42, 0.32) * pow(max(s, 0.0), 5.0), 1.0 - exp(-l * l / 9.0e6 - l / 9000.0));
}
const vec3 WORLD = ${glsl(AWAY)};
vec3 lightOn(vec3 c, float sun, vec3 f) { return c * (vec3(1.25, 1.14, 0.98) * sun + vec3(0.3, 0.27, 0.23) * max(dot(f, WORLD) * 0.5 + 0.5, 0.0) * 0.6 + vec3(0.03, 0.05, 0.08)); }`;

const ROCK = /* glsl */ `
varying vec3 vAt, vOwn, vFace; varying vec4 vLook; varying mat3 vTurn;
${PARS}
${SHADOW}
${AIR}
float high(vec3 p) { return fbm(p) + 0.5 * fbm(p * 2.7 + 4.0) + 0.22 * fbm(p * 8.3) + 0.1 * fbm(p * 23.0); }
void main() {
  float wide = vLook.x, ice = vLook.y; vec3 p = vOwn * (2.0 + wide * 0.055) + vLook.z * 7.0, f = normalize(vFace);
  float h = high(p), e = 0.07;
  vec3 dip = vec3(high(p + vec3(e, 0, 0)), high(p + vec3(0, e, 0)), high(p + vec3(0, 0, e))) - h;
  f = normalize(f - normalize(vTurn * vec3(1e-4) + vTurn * dip) * min(0.85, length(dip) * 4.0));
  float dirt = smoothstep(0.8, 1.05, h + 0.25 * sin(vOwn.y * 9.0 + 3.0 * fbm(p * 0.5))), crack = smoothstep(0.04, 0.0, abs(fbm(p * 1.3 + 2.0) - 0.5));
  vec3 c = mix(mix(vec3(0.2, 0.19, 0.2), vec3(0.34, 0.28, 0.24), h - 0.4), mix(vec3(0.6, 0.76, 0.86), vec3(0.93, 0.95, 0.95), smoothstep(0.6, 1.0, h)), ice);
  c = mix(c, vec3(0.3, 0.27, 0.27), dirt * 0.7 * ice); c = mix(c, vec3(0.16, 0.5, 0.64), crack * 0.55 * ice);
  float sun = max(dot(f, uSunWay), 0.0), open = sunAt(vAt + normalize(vFace) * 1.2); vec3 eye = normalize(vAt - cameraPosition);
  vec3 lit = lightOn(c, sun * open, f);
  float through = pow(max(dot(eye, uSunWay), 0.0), 3.0) * pow(max(1.0 - min(abs(dot(eye, normalize(vFace))), 1.0), 0.0), 1.5);
  lit += ice * (vec3(0.2, 0.62, 0.8) * through * 0.9 * (0.3 + 0.7 * open) + vec3(1.0, 0.95, 0.85) * 0.5 * open * pow(max(dot(reflect(eye, f), uSunWay), 0.0), 26.0)) ;
  gl_FragColor = vec4(held(hazed(lit, vAt)), 1.0);
  ${OUT}
}`;
const rockPaint = (uniforms) => new THREE.ShaderMaterial({ uniforms, vertexShader: /* glsl */ `
attribute vec4 aLook; varying vec3 vAt, vOwn, vFace; varying vec4 vLook; varying mat3 vTurn;
void main() { vOwn = position; vLook = aLook; vTurn = mat3(normalize(instanceMatrix[0].xyz), normalize(instanceMatrix[1].xyz), normalize(instanceMatrix[2].xyz)); vFace = normalize(vTurn * (normal / vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz))));
  vAt = (instanceMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }`, fragmentShader: ROCK });

/** A lump of `detail`, its corners broken by flat cuts and dented by `r`; `shaped` may move each point after. */
function lump(r, detail, cuts, shaped = null) {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, v = V(), faces = Array.from({ length: cuts }, () => [V(r.range(-1, 1), r.range(-1, 1), r.range(-1, 1)).normalize(), r.range(0.62, 0.9)]), k = [r.range(0, 9), r.range(0, 9), r.range(0, 9)];
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = Math.sin(v.x * 4.1 + k[0]) * Math.sin(v.y * 3.7 + k[1]) * Math.sin(v.z * 4.6 + k[2]) * 0.16 + Math.sin(v.x * 11 + k[1]) * Math.sin(v.z * 12 + k[0]) * Math.sin(v.y * 10) * 0.045;
    v.multiplyScalar(1 + n);
    for (const [way, off] of faces) { const o = v.dot(way) - off; if (o > 0) v.addScaledVector(way, -o * 0.93); }
    shaped?.(v);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

/** The works: on the berg's cut top and down its quarried face. */
function works(paint) {
  const b = builder(), rust = 0x9c4a2c, pale = 0xd9d2bd, teal = 0x2c6f78, dark = 0x3a4046, warm = 0xffc27a, cold = 0x9fe8ff;
  const { x, y, z } = BERG, top = y + 62;
  b.at(x, top, z, 0.25);
  // the hall, its stacks and tanks
  b.box([0, 13, 0], [92, 26, 40], pale).box([0, 27.5, 0], [96, 3, 44], rust).box([-24, 38, 0], [34, 20, 28], teal).box([-24, 49, 0], [37, 2.5, 31], dark).box([26, 33, -6], [26, 9, 20], dark);
  for (let i = 0; i < 9; i++) b.box([-41 + i * 10.2, 9, 20.3], [5, 9, 0.6], warm, 1.5).box([-41 + i * 10.2, 20, 20.3], [6, 2, 0.6], warm, 1.1);
  for (let i = 0; i < 6; i++) b.box([-37 + i * 5.2, 41, 14.3], [3, 4, 0.5], warm, 1.6);
  for (let i = 0; i < 4; i++) b.drum([62 + (i % 2) * 20, 13, -12 + (i >> 1) * 22], 9, 26, i % 3 ? pale : teal).rim([62 + (i % 2) * 20, 22, -12 + (i >> 1) * 22], 9.3, rust).ball([62 + (i % 2) * 20, 26, -12 + (i >> 1) * 22], 9, dark, 0, 0.35);
  for (const [px, h] of [[14, 62], [24, 74], [34, 56]]) b.drum([px, 28 + h / 2, -12], 2.6, h, rust).rim([px, 28 + h, -12], 3, dark).ball([px, 30 + h, -12], 1.1, 0xff5a3a, 3);
  // two derrick arms out over the cut, with their cables and cutting heads
  for (const [dx, out, long] of [[-58, 1, 150], [44, 0.86, 128]]) {
    b.truss([dx, 0, 30], [dx, 86, 30], 11, 8, rust).truss([dx, 80, 8], [dx + 8, 62, 30 + long * out], 8, 13, pale).beam([dx, 104, 30], [dx, 86, 30], 1.4, dark).beam([dx, 104, 30], [dx + 7, 64, 26 + long * out], 0.5, dark).beam([dx, 104, 30], [dx, 40, -16], 0.5, dark);
    for (let i = 1; i < 6; i++) b.ball([dx + i * 1.5, 79 - i * 3.3, 8 + (22 + long * out) * (i / 6)], 1.1, warm, 2.6);
    b.beam([dx + 8, 60, 28 + long * out], [dx + 8, -44, 28 + long * out], 0.45, dark).box([dx + 8, -50, 28 + long * out], [13, 12, 11], rust).drum([dx + 8, -58, 28 + long * out], 3, 6, dark);
  }
  // catwalks and stairs down the steps, a loading jetty, blocks cut and stacked
  for (let s = 0; s < 4; s++) { const sy = -14 - s * 25, sz = 56 + s * 27; b.box([0, sy + 1.5, sz], [150, 1, 4], dark); for (let i = 0; i < 13; i++) b.beam([-74 + i * 12.3, sy + 1, sz + 2], [-74 + i * 12.3, sy + 6, sz + 2], 0.25, pale); b.beam([-75, sy + 6, sz + 2], [75, sy + 6, sz + 2], 0.28, pale).beam([(s % 2 ? -50 : 50), sy + 2, sz], [(s % 2 ? -20 : 20), sy - 23, sz + 27], 1.2, rust, { square: true }); for (let i = 0; i < 5; i++) b.ball([-66 + i * 22, sy + 7, sz + 2], 0.9, warm, 2.6); }
  b.truss([-46, 4, -10], [-190, 4, -10], 16, 12, teal).box([-120, 13, -10], [150, 1.5, 14], dark);
  for (let i = 0; i < 13; i++) b.box([-88 - (i % 7) * 15, 19.5 + (i > 6 ? 11 : 0), -10], [11, 10, 11], 0xa9dcec);
  for (let i = 0; i < 6; i++) b.ball([-80 - i * 22, 15, -2.5], 1.1, i % 2 ? 0x7dffc0 : warm, 2.6);
  // cutters at work: a stubby boat each, its lamp on the face and its line of light in the ice
  for (const [cx, cy, cz, yaw] of [[-28, -36, 172, 0.2], [30, -70, 205, -0.3], [88, -20, 150, -0.9], [-96, 20, 120, 0.9]]) {
    b.at(x + cx, top + cy, z + cz, yaw).box([0, 0, 0], [8, 6, 17], teal).box([0, 4, 4], [6, 4, 7], pale).box([0, 4.4, 0.3], [5, 2, 0.5], warm, 2).beam([-6, -1, 12], [-6, -1, -4], 2, dark).beam([6, -1, 12], [6, -1, -4], 2, dark).ball([-6, -1, 12], 1.8, cold, 3).ball([6, -1, 12], 1.8, cold, 3).beam([0, 0, -8], [0, -2, -46], 0.28, cold, { glow: 4 }).ball([0, -2, -46], 2.2, 0xe8fbff, 4);
  }
  return b.mesh(paint);
}

/** Everything under one group: `object`, `update(time, camera)`; `bake(renderer)` once before. */
export function createRing() {
  const r = createRng(5).fork('draft ring'), object = new THREE.Group(), uTime = { value: 0 };
  const ball = new THREE.SphereGeometry(1000, 48, 24), sky = createCubeBake(ball, { vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: SKY, uniforms: { uNoise, uSunWay: { value: SUN }, uSky: { value: null }, uTime } }, null, { face: 2048, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const sun = sunPicture(SUN, V(-100, -80, -300), 1500), uniforms = { uNoise, uSky: { value: sky.texture }, uSunWay: { value: SUN }, uTime, ...sun.uniforms }, paint = rockPaint(uniforms);
  const dome = new THREE.Mesh(ball, new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms, vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0)).xyww; }', fragmentShader: `varying vec3 vDir; uniform samplerCube uSky; void main() { gl_FragColor = vec4(textureLod(uSky, vDir, 0.0).rgb, 1.0); ${OUT} }` }));
  dome.frustumCulled = false; dome.renderOrder = 100;
  object.add(dome);
  const casts = [], stand = (geometry, list) => {
    const mesh = new THREE.InstancedMesh(geometry, paint, list.length), look = new Float32Array(list.length * 4), m = new THREE.Matrix4(), q = new THREE.Quaternion();
    list.forEach(({ at, size, turn, ice }, i) => { m.compose(at, turn ? q.setFromEuler(new THREE.Euler(...turn)) : q.identity(), size); mesh.setMatrixAt(i, m); look.set([Math.max(size.x, size.y), ice, r.next(), 0], i * 4); });
    geometry.setAttribute('aLook', new THREE.InstancedBufferAttribute(look, 4));
    mesh.frustumCulled = false; object.add(mesh); casts.push(mesh);
  };
  const place = (reach, thick) => {
    for (let i = 0; i < 400; i++) {
      const o = r.range(-reach, reach), a = r.range(-reach, reach), at = OUTWARD.clone().multiplyScalar(o).addScaledVector(ALONG, a);
      if (r.next() > lanesAt(o, a) || Math.hypot(at.x - BERG.x, at.z - BERG.z) < 330 || at.distanceTo(MOON) < MOON_WIDE * 1.5) continue;
      if (at.z < BERG.z - 150 && Math.abs(at.x - (at.z - 60) * 0.49) < 230) continue; // open sky behind the works, seen from where you arrive
      return at.setY(-85 + (r.next() + r.next() + r.next() - 1.5) * thick);
    }
    return V(0, -900, 0);
  };
  const rocks = (n, reach, thick, size) => Array.from({ length: n }, () => { const s = size(), at = place(reach, thick); return { at, size: V(s * r.range(0.8, 1.3), s * r.range(0.5, 0.9), s * r.range(0.8, 1.2)), turn: [r.range(-3, 3), r.range(-3, 3), r.range(-3, 3)], ice: r.next() < 0.82 ? 1 : 0 }; });
  for (let k = 0; k < 3; k++) { stand(lump(r, 14, 9), rocks(22, 1700, 190, () => r.range(26, 62))); stand(lump(r, 3, 8), rocks(620, 2300, 170, () => 5 + 15 * r.next() ** 3)); stand(lump(r, k ? 0 : 1, 5), rocks(5200, 2600, 130, () => 0.9 + 4 * r.next() ** 4)); }
  // the berg, quarried in steps on the side its works look out on; the moon
  const berg = lump(r, 70, 7, (v) => { v.y = Math.min(v.y, 0.4); const u = v.x * Math.sin(0.25) + v.z * Math.cos(0.25); if (u > 0.1 && Math.abs(v.x) < 0.66) { const step = Math.floor((u - 0.1) / 0.176 + 0.25); v.y = Math.min(v.y, 0.4 - step * 0.162); } });
  stand(berg, [{ at: BERG, size: V(BERG_LONG, 154, BERG_LONG * 0.92), ice: 1 }]);
  const m = createRng(4).fork('draft moon'), pits = Array.from({ length: 90 }, () => [V(m.range(-1, 1), m.range(-1, 1), m.range(-1, 1)).normalize(), 0.04 + 0.24 * m.next() ** 4]);
  stand(lump(m, 90, 0, (v) => { const n = v.clone().normalize(); let d = 0; for (const [at, w] of pits) { const o = n.distanceTo(at) / w; if (o < 1.5) d += w * (o < 1 ? 0.62 * (o * o - 1) + 0.16 : 0.16 * (1.5 - o) * 2); } v.copy(n).multiplyScalar(1 + d + 0.02 * Math.sin(n.x * 9) * Math.sin(n.z * 8)); v.y *= 0.84 + 0.1 * Math.exp(-n.y * n.y * 60); }), [{ at: MOON, size: V(MOON_WIDE, MOON_WIDE, MOON_WIDE), ice: 0.45 }]);
  const built = works(builtPaint(AIR, uniforms, [0.75, 0.84, 0.88]));
  object.add(built); casts.push(built);
  // the floor of dust: three thin sheets, which the shadows fall across
  for (const [i, y] of [-128, -96, -66].entries()) {
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'varying vec3 vAt; void main() { vAt = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }', fragmentShader: /* glsl */ `
varying vec3 vAt;
${PARS}
${SHADOW}
${AIR}
${LANES}
void main() {
  float o = dot(vAt, ${glsl(OUTWARD)}), a = dot(vAt, ${glsl(ALONG)}), l = distance(vAt, cameraPosition);
  float f = fbm(vec3(o * 0.02, a * 0.0032, ${i}.0)) * 0.6 + fbm(vec3(o * 0.09, a * 0.02, ${i}.5)) * 0.5, k = max(0.0, lanes(o)) * furrow(o, a) * smoothstep(0.34, 0.72, f) * smoothstep(0.0, 260.0, l) * smoothstep(4300.0, 1500.0, length(vAt.xz));
  vec2 off = vec2(o - dot(${glsl(BERG)}, ${glsl(OUTWARD)}), a - dot(${glsl(BERG)}, ${glsl(ALONG)})); k *= smoothstep(170.0, 400.0, length(off * vec2(1.0, 0.7))); // its own swept space about the berg
  float grit = fbm(vec3(o * 0.5, a * 0.16, ${i}.2)); k *= mix(0.55 + 0.95 * grit, 1.0, smoothstep(300.0, 1500.0, l));
  vec3 tone = mix(vec3(0.5, 0.68, 0.84), vec3(0.88, 0.7, 0.54), smoothstep(0.35, 0.65, n3(vec3(o * 0.006, 4.0, 2.0))));
  float s = pow(max(dot(normalize(vAt - cameraPosition), uSunWay), 0.0), 4.0), sun = 0.16 + 0.84 * sunAt(vAt);
  gl_FragColor = vec4(held(hazed(tone * (0.62 + 0.9 * s) * sun, vAt)), k * ${(0.5 - i * 0.1).toFixed(2)});
  ${OUT}
}` }));
    sheet.position.y = y; sheet.renderOrder = 110 + i; sheet.frustumCulled = false;
    object.add(sheet);
  }
  return { object, sun: SUN, bake(renderer) { sky.bake(renderer); sun.draw(renderer, casts); }, update(time) { uTime.value = time; } };
}
