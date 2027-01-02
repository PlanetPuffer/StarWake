// Draft B: the desert as a canyon land round a dead sea: banded cliffs, arches, sand smoking off the crests, a wall of storm
// far off (painted once with the sky), and a pumping town on stilts about the hole it drank dry, its pipes to the horizon.
import * as THREE from 'three';
import { createRng } from '../../core/rng.js';
import { createCubeBake } from '../cubebake.js';
import { uNoise } from '../roguenoise.js';
import { OUT, PARS, SHADOW, builder, builtPaint, sunPicture } from './kit.js';

const V = (...a) => new THREE.Vector3(...a), SUN = V(0.84, 0.31, 0.24).normalize(), HOLE = 120, DEPTH = 190;
const ease = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, z) => { const i = Math.floor(x), j = Math.floor(z), u = ease(0, 1, x - i), v = ease(0, 1, z - j); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
const folds = (x, z) => noise(x, z) * 0.55 + noise(x * 2.1 + 7, z * 2.1) * 0.27 + noise(x * 4.3, z * 4.3 + 5) * 0.13 + noise(x * 9.1, z * 9.1) * 0.05;

/** The ground: a flat sea bed, its hole in the middle, and mesas in steps about it, cut by a canyon to the north. */
function heightAt(x, z) {
  const far = Math.hypot(x, z * 0.85), lump = folds(x * 0.0016 + 3, z * 0.0016 + 8), shore = ease(620, 1500, far + (lump - 0.5) * 2600) * (0.25 + 0.75 * ease(0.34, 0.52, folds(x * 0.0026 + 11, z * 0.0026 + 2)));
  const cut = Math.abs(x + 190 * Math.sin(z * 0.0021) + 90) + Math.max(0, z + 300) * 3, gorge = ease(110, 330, cut);
  let h = (folds(x * 0.0011, z * 0.0011) * 0.9 + 0.28 * folds(x * 0.006, z * 0.006)) * shore * gorge * 1.25;
  const s = h * 6, step = Math.floor(s), rise = s - step;
  h = ((step + ease(0.5, 0.82, rise) + 0.12 * rise) / 6) * 520;
  const r = Math.hypot(x, z) + 9 * noise(x * 0.05, z * 0.05);
  let hole = 0;
  for (const [edge, drop] of [[HOLE, 0.16], [HOLE - 17, 0.2], [HOLE - 32, 0.26], [HOLE - 45, 0.38]]) hole += drop * ease(edge, edge - 6, r);
  return h + 9 * folds(x * 0.013, z * 0.013) * ease(0, 0.2, shore) - hole * DEPTH - 2 * ease(HOLE + 50, HOLE, r);
}

const SKY = /* glsl */ `
varying vec3 vDir;
${PARS}
float many(vec3 p) { return fbm(p) * 0.8 + 0.2 * fbm(p * 5.3 + 3.0); }
void main() {
  vec3 d = normalize(vDir); float up = max(d.y, 0.0), s = max(dot(d, uSunWay), 0.0);
  vec3 c = mix(vec3(0.86, 0.6, 0.4), vec3(0.2, 0.5, 0.6), smoothstep(0.0, 0.26, up)); c = mix(c, vec3(0.03, 0.16, 0.34), smoothstep(0.16, 0.95, up));
  vec2 flat_ = d.xz / (up + 0.13); float wisp = many(vec3(flat_ * vec2(0.9, 2.6), 2.0)), w2 = many(vec3(flat_ * vec2(2.4, 7.0) + wisp * 2.0, 6.0));
  c = mix(c, vec3(1.0, 0.94, 0.86), smoothstep(0.46, 0.74, wisp * 0.6 + w2 * 0.45) * smoothstep(0.03, 0.22, up) * 0.6);
  // two pale moons
  for (int i = 0; i < 2; i++) { vec3 m = i == 0 ? normalize(vec3(-0.42, 0.42, -0.8)) : normalize(vec3(-0.18, 0.55, -0.8)); float r = i == 0 ? 0.085 : 0.026, off = length(d - m) / r; if (off < 1.0) { vec3 n = normalize((d - m) / r - m * sqrt(1.0 - off * off)); c += vec3(0.5, 0.46, 0.42) * max(dot(n, uSunWay), 0.0) * (0.55 + 0.8 * many(n * 3.0)) * smoothstep(1.0, 0.95, off); } }
  // the wall of storm: towers of dust along the west and north
  float a = atan(d.z, d.x), e = d.y, top = 0.17 + 0.17 * fbm(vec3(cos(a) * 3.0, sin(a) * 3.0, 1.0)) * 2.0, where = smoothstep(-0.15, 0.2, dot(normalize(d.xz + 1e-4), normalize(vec2(-0.8, -0.6))));
  vec3 q = vec3(d.x, e * 1.25, d.z) * 9.0; float b = many(q), b2 = many(q * 2.6 + b * 2.5), lump = b * 0.6 + b2 * 0.5, edge = top * where + (lump - 0.5) * 0.17;
  float body = smoothstep(0.0, 0.02, edge - e) * smoothstep(0.02, 0.2, where), lit = clamp((lump - many(q + uSunWay * 0.5) * 0.6 - many(q * 2.6 + b * 2.5 + uSunWay * 0.7) * 0.5) * 2.2 + 0.42, 0.0, 1.0);
  c = mix(c, mix(vec3(0.2, 0.09, 0.1), vec3(0.86, 0.46, 0.25), lit) * (0.5 + 0.7 * smoothstep(0.0, top, e)), body * (0.96 - 0.5 * exp(-up * 34.0)));
  c += vec3(1.0, 0.86, 0.62) * (0.22 * pow(max(s, 0.0), 7.0) + 0.4 * pow(max(s, 0.0), 90.0) + 7.0 * smoothstep(0.9995, 0.9997, s));
  gl_FragColor = vec4(held(c) + max(vec3(0.0), c - 2.0), 1.0);
}`;
const AIR = /* glsl */ `
vec3 hazed(vec3 lit, vec3 at) {
  vec3 d = at - cameraPosition; float l = length(d), s = max(dot(d / l, uSunWay), 0.0);
  return mix(lit, mix(vec3(0.42, 0.44, 0.54), vec3(0.88, 0.58, 0.38), 0.35 + 0.65 * s), (1.0 - exp(-l / 6500.0)) * mix(1.0, 0.72, smoothstep(0.0, 500.0, at.y)));
}
vec3 lightOn(vec3 c, float sun, vec3 f) { return c * (vec3(1.34, 0.9, 0.54) * sun + mix(vec3(0.2, 0.13, 0.11), vec3(0.12, 0.2, 0.3), 0.5 + 0.5 * f.y)); }`;
const LAND = /* glsl */ `
varying vec3 vAt, vFace;
${PARS}
${SHADOW}
${AIR}
vec3 bands(float h) {
  float a = n3(vec3(h * 0.085, 1.0, 4.0)), b = n3(vec3(h * 0.31, 6.0, 2.0)), c = n3(vec3(h * 1.1, 3.0, 9.0));
  vec3 k = mix(vec3(0.5, 0.16, 0.09), vec3(0.78, 0.4, 0.22), smoothstep(0.25, 0.7, a)); k = mix(k, vec3(0.86, 0.68, 0.48), smoothstep(0.58, 0.74, n3(vec3(h * 0.045, 2.0, 7.0))) * 0.8); k = mix(k, vec3(0.34, 0.2, 0.26), smoothstep(0.42, 0.2, b) * 0.6);
  return k * (0.74 + 0.5 * c);
}
void main() {
  vec3 f = normalize(vFace); float l = distance(vAt, cameraPosition), big = fbm(vAt * 0.012), mid = fbm(vAt * 0.07), fine = fbm(vAt * 0.5), steep = smoothstep(0.86, 0.66, f.y + 0.12 * (mid - 0.5));
  float flute = fbm(vec3(vAt.xz * 0.16, vAt.y * 0.018)); f = normalize(f + steep * (vec3(flute, 0.0, fbm(vec3(vAt.zx * 0.16, vAt.y * 0.018 + 5.0))) - vec3(0.45, 0.0, 0.45)) * 1.3);
  vec3 rock = bands(vAt.y + 34.0 * (big - 0.5) + 9.0 * (mid - 0.5)) * (0.35 + 1.25 * flute) * (0.7 + 0.6 * fine);
  float wave = n3(vec3(vAt.x * 0.05 + 3.0 * big, vAt.z * 0.34 + 7.0 * mid, 1.0)); vec3 sand = mix(vec3(0.72, 0.38, 0.2), vec3(0.88, 0.58, 0.34), mid) * (0.82 + 0.2 * wave + 0.14 * fine);
  // the sea bed: salt in plates, old shorelines, a stain of copper green about the hole
  vec2 cell = vAt.xz * 0.06 + 1.2 * mid, i0 = floor(cell); float d1 = 9.0, d2 = 9.0;
  for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) { vec2 g = i0 + vec2(float(i), float(j)), o = g + vec2(n3(vec3(g, 1.5)), n3(vec3(g, 7.5))) - cell; float q = dot(o, o); if (q < d1) { d2 = d1; d1 = q; } else d2 = min(d2, q); }
  float far = length(vAt.xz), crack = smoothstep(0.09, 0.0, sqrt(d2) - sqrt(d1)) * smoothstep(900.0, 150.0, l), rings = smoothstep(0.55, 0.7, n3(vec3(far * 0.035 + 2.5 * big, 2.0, 2.0)));
  vec3 salt = mix(vec3(0.84, 0.75, 0.64), vec3(0.6, 0.42, 0.32), rings * 0.8) * (0.55 + 0.5 * mid + 0.3 * fine * big); salt = mix(salt, vec3(0.5, 0.38, 0.32), crack * 0.75); salt = mix(salt, vec3(0.22, 0.58, 0.54), 0.75 * smoothstep(330.0, 130.0, far + 150.0 * (big - 0.5)) * smoothstep(0.4, 0.6, mid));
  vec3 c = mix(mix(salt, sand, smoothstep(3.0, 9.0, vAt.y + 5.0 * (big - 0.5))), rock, steep);
  float wet = smoothstep(-168.0, -172.0, vAt.y); c = mix(c, vec3(0.03, 0.2, 0.2), wet);
  float sun = max(dot(f, uSunWay), 0.0); if (sun > 0.0) sun *= sunAt(vAt + normalize(vFace) * 2.0);
  vec3 lit = lightOn(c, sun, f) * mix(0.42, 1.0, smoothstep(-170.0, 4.0, vAt.y)); { vec3 e = reflect(normalize(vAt - cameraPosition), vec3(0.0, 1.0, 0.0)); lit += wet * textureLod(uSky, e, 1.0).rgb * 0.3; }
  // the hot air over the flat holds the sky upside down
  vec3 eye = normalize(vAt - cameraPosition); float mirage = (1.0 - steep) * smoothstep(6.0, 0.0, abs(vAt.y)) * smoothstep(0.24, 0.07, -eye.y) * smoothstep(0.35, 0.6, n3(vec3(vAt.x * 0.006, vAt.z * 0.03, uTime * 0.3)));
  lit = mix(lit, textureLod(uSky, vec3(eye.x, abs(eye.y) + 0.06, eye.z), 2.0).rgb, mirage * 0.6);
  gl_FragColor = vec4(held(hazed(lit, vAt)), 1.0);
  ${OUT}
}`;
const AT = 'varying vec3 vAt, vFace; void main() { vAt = (modelMatrix * vec4(position, 1.0)).xyz; vFace = normal; gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }';

/** An arch of rock from `a` to `b`, `high` at its crown. */
function arch(a, b, high, thick) {
  const line = new THREE.CatmullRomCurve3([V(...a).add(V(0, -30, 0)), V(...a).lerp(V(...b), 0.1).add(V(0, high * 0.62, 0)), V(...a).lerp(V(...b), 0.48).add(V(0, high, 0)), V(...a).lerp(V(...b), 0.88).add(V(0, high * 0.7, 0)), V(...b).add(V(0, -30, 0))]);
  const g = new THREE.TubeGeometry(line, 240, thick, 96), p = g.attributes.position, c = V(), v = V();
  for (let i = 0; i < p.count; i++) {
    const t = Math.floor(i / 97) / 240; line.getPointAt(t, c); v.fromBufferAttribute(p, i).sub(c);
    const k = (0.75 + 1.5 * Math.abs(t - 0.47) ** 1.3 * 2) * (0.72 + 0.6 * folds(v.x * 0.03 + t * 7, v.z * 0.03 + v.y * 0.05 + 3)) * (0.9 + 0.22 * noise((c.y + v.y) * 0.11, 4) + 0.12 * (folds(v.x * 0.11 + t * 9, v.z * 0.11 + v.y * 0.03) - 0.5) + 0.07 * (noise((c.y + v.y) * 0.5, 9) - 0.5) + 0.07 * (folds(v.x * 0.3 + t * 30, v.z * 0.3 + v.y * 0.08) - 0.5));
    v.multiplyScalar(k).add(c); p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

/** The pumping town: decks on stilts about the hole, its works, its pumps, the pipes down into it and off to the horizon. */
function town(r, paint) {
  const b = builder(), rust = 0x9a452a, pale = 0xe2d3b4, blue = 0x3c8a94, coral = 0xd0694a, dark = 0x4a3f3c, spin = (a, d) => [Math.cos(a) * d, Math.sin(a) * d];
  for (let i = 0; i < 15; i++) {
    const a = (i / 15) * Math.PI * 2 + 0.1, out = HOLE + 26 + 16 * r.next(), [x, z] = spin(a, out), fell = i === 4 || i === 11, high = 24 + 10 * (i % 3), ground = heightAt(x, z);
    b.at(x, ground, z, Math.PI / 2 - a + Math.PI, fell ? 0.42 : 0.02 * r.range(-1, 1), fell ? 0.2 : 0.02 * r.range(-1, 1));
    for (const px of [-19, 0, 19]) for (const pz of [-15, 15]) b.beam([px * 1.15, -14, pz * 1.15], [px, high, pz], 1.1, rust).beam([px * 1.1, 2, pz * 1.1], [px, high - 3, -pz], 0.4, dark);
    b.box([0, high, 0], [48, 2, 38], dark); for (const e of [-18.6, 18.6]) { b.beam([-24, high + 5, e], [24, high + 5, e], 0.3, rust); for (let k = 0; k < 9; k++) b.beam([-24 + k * 6, high, e], [-24 + k * 6, high + 5, e], 0.22, rust); }
    const hue = [pale, blue, coral][i % 3], y = high + 1;
    if (i % 5 === 1) { for (let k = 0; k < 3; k++) b.drum([-14 + k * 14, y + 13, 2], 6.4, 26, k === 1 ? coral : pale).rim([-14 + k * 14, y + 20, 2], 6.6, rust).rim([-14 + k * 14, y + 8, 2], 6.6, rust).ball([-14 + k * 14, y + 26, 2], 6.4, hue, 0, 0.4); }
    else if (i % 5 === 3) { b.truss([0, y, 0], [0, y + 70, 0], 13, 9, rust).drum([0, y + 79, 0], 15, 18, blue).ball([0, y + 88, 0], 15.5, rust, 0, 0.42).rim([0, y + 71, 0], 17, dark); }
    else { let up = y; for (let k = 0; k < 2 + (i % 3); k++) { const w = 32 - k * 7 + r.range(-3, 3), d = 24 - k * 4, h = 9 + 4 * r.next(), x0 = r.range(-5, 5); b.box([x0, up + h / 2, 0], [w, h, d], k % 2 ? hue : pale).box([x0, up + h, 0], [w + 3, 1, d + 3], rust); for (let m = 0; m < w / 5 - 1; m++) for (const e of [-1, 1]) b.box([x0 - w / 2 + 4 + m * 5, up + h * 0.55, (e * d) / 2], [2.4, 3.6, 0.5], 0x1c1a20); up += h; } b.beam([8, up, 4], [8, up + 17, 4], 1.3, rust).beam([-9, up, -4], [-9, up + 26, -4], 0.35, dark).beam([-9, up + 20, -7], [-9, up + 20, 0], 0.25, dark); }
    // a pump's beam over the edge, its rod down the hole; the walk to the next deck
    if (i % 2 === 0) b.truss([0, y, 24], [0, y + 24, 30], 6, 4, rust).beam([0, y + 32, 6], [0, y + 18, 62], 2.6, coral, { square: true }).ball([0, y + 17, 63], 5, dark, 0, 1.4).beam([0, y + 14, 63], [0, -125, 63], 0.9, dark).drum([0, y + 32, 6], 5, 8, dark);
    if (!fell) { b.beam([24, high, 0], [52, 27, 8], 1.5, dark, { square: true }).beam([24, high + 4, 2], [52, 31, 10], 0.25, rust); b.beam([-10, high - 3, 18], [-10, high - 6, 44], 2.4, blue).beam([-10, high - 6, 44], [-10, -150, 50], 2.4, blue); }
  }
  // pipes: three lines on trestles, to the horizon
  for (const [a, hue, n] of [[-1.72, blue, 2], [2.62, coral, 2], [0.5, pale, 1]]) for (let d = HOLE + 50; d < 5200; d += 60) {
    const [x, z] = spin(a + 0.05 * Math.sin(d * 0.002), d), [x2, z2] = spin(a + 0.05 * Math.sin((d + 60) * 0.002), d + 60), g = Math.max(-2, heightAt(x, z)), g2 = Math.max(-2, heightAt(x2, z2)), gone = d > 560 && d < 620 && n > 1;
    b.at(0, 0, 0);
    for (let k = 0; k < n; k++) { const o = (k - 0.5) * 9 * (n - 1), sx = -Math.sin(a) * o, sz = Math.cos(a) * o; if (!gone) b.beam([x + sx, g + 15, z + sz], [x2 + sx, g2 + 15, z2 + sz], 3.3, k ? rust : hue); b.at(x + sx, g + 15, z + sz, -a, 0, Math.PI / 2).rim([0, 0, 0], 4, rust).at(0, 0, 0); }
    const wx = -Math.sin(a) * 10, wz = Math.cos(a) * 10; b.beam([x + wx * 1.2, g - 8, z + wz * 1.2], [x + wx, g + 13, z + wz], 0.9, dark).beam([x - wx * 1.2, g - 8, z - wz * 1.2], [x - wx, g + 13, z - wz], 0.9, dark).beam([x - wx, g + 11, z - wz], [x + wx, g + 11, z + wz], 1, rust).beam([x - wx * 1.1, g, z - wz * 1.1], [x + wx, g + 11, z + wz], 0.4, dark);
  }
  return b.mesh(paint);
}

/** As createRing. */
export function createCanyon() {
  const r = createRng(9).fork('draft canyon'), object = new THREE.Group(), uTime = { value: 0 }, ball = new THREE.SphereGeometry(1000, 48, 24);
  const sky = createCubeBake(ball, { vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: SKY, uniforms: { uNoise, uSunWay: { value: SUN }, uSky: { value: null }, uTime } }, null, { face: 1536, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const sun = sunPicture(SUN, V(0, 40, -250), 1500), uniforms = { uNoise, uSky: { value: sky.texture }, uSunWay: { value: SUN }, uTime, ...sun.uniforms }, rock = new THREE.ShaderMaterial({ uniforms, vertexShader: AT, fragmentShader: LAND, side: THREE.DoubleSide });
  const dome = new THREE.Mesh(ball, new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms, vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0)).xyww; }', fragmentShader: `varying vec3 vDir; uniform samplerCube uSky; void main() { gl_FragColor = vec4(textureLod(uSky, vDir, 0.0).rgb, 1.0); ${OUT} }` }));
  dome.renderOrder = 100;
  const n = 620, land = new THREE.PlaneGeometry(2, 2, n, n).rotateX(-Math.PI / 2), p = land.attributes.position, wide = (u) => u * 900 + Math.sign(u) * Math.abs(u) ** 4 * 8000;
  for (let i = 0; i < p.count; i++) { const x = wide(p.getX(i)), z = wide(p.getZ(i)); p.setXYZ(i, x, heightAt(x, z), z); }
  land.computeVertexNormals();
  const casts = [new THREE.Mesh(land, rock), ...[[[-470, 0, -330], [-215, 0, -470], 190, 30], [[330, 0, -560], [560, 0, -420], 150, 26], [[-60, 0, -900], [180, 0, -860], 230, 34]].map((a) => new THREE.Mesh(arch(...a), rock)), town(r, builtPaint(AIR, uniforms, [0.7, 0.42, 0.25]))];
  // dust off the crests: one draw of soft streamers, each set where the land is high and falls away down the wind
  const spots = []; for (let i = 0; i < 9000 && spots.length < 130; i++) { const x = r.range(-2200, 2200), z = r.range(-2600, 1500), h = heightAt(x, z); if (h > 80 && h - heightAt(x - 45, z - 14) > 26) spots.push([x, h, z]); }
  const quad = new THREE.PlaneGeometry(1, 1, 8, 1), dust = new THREE.InstancedMesh(quad, new THREE.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: /* glsl */ `
varying vec2 vOn; varying vec3 vAt; varying float vSeed;
void main() { vOn = uv; vec3 o = instanceMatrix[3].xyz; vSeed = fract(o.x * 0.137 + o.z * 0.071); float s = 130.0 + 170.0 * vSeed; vec3 way = normalize(vec3(-1.0, 0.03, -0.3)); vAt = o + way * uv.x * s + vec3(0.0, (uv.y - 0.25) * s * (0.1 + 0.32 * uv.x), 0.0); gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }`, fragmentShader: /* glsl */ `
varying vec2 vOn; varying vec3 vAt; varying float vSeed;
${PARS}
${AIR}
void main() { float f = fbm(vec3(vOn.x * 5.0 - uTime * 0.5, vOn.y * 3.0, vSeed * 40.0)) * 0.7 + 0.4 * fbm(vec3(vOn.x * 14.0 - uTime, vOn.y * 8.0, vSeed * 9.0)), y = abs(vOn.y - 0.45) * 2.0;
  float a = smoothstep(0.3, 0.62, f) * smoothstep(1.0, 0.2, y) * smoothstep(0.0, 0.05, vOn.x) * pow(max(1.0 - vOn.x, 0.0), 1.3) * 0.9; gl_FragColor = vec4(held(hazed(vec3(0.98, 0.64, 0.4), vAt)), a); ${OUT} }` }), spots.length);
  spots.forEach(([x, y, z], i) => dust.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, y, z)));
  dust.renderOrder = 120;
  object.add(dome, ...casts, dust);
  object.traverse((o) => { o.frustumCulled = false; });
  return { object, sun: SUN, bake(renderer) { sky.bake(renderer); sun.draw(renderer, casts); }, update(time) { uTime.value = time; } };
}
