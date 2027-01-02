// Draft: in a comet's tail. Its head, a mountain of dark ice and rock, is cracked with glowing rifts; jets blow from its sunward side and
// stream away past you as two tails, one straight and blue, one broad, curved and gold. A hunters' station is harpooned to it over a rift.
import * as THREE from 'three';
import { createRng } from '../../core/rng.js';
import { uNoise } from '../roguenoise.js';
import { STARS, glows, strands } from './blackhole.js';
import { OUT, PARS, SHADOW, STAND, builder, builtPaint, gasWalk, paintedSky, sunPicture } from './kit.js';
import { V, boulder, ease, hash } from './shapes.js';

const glsl = (v) => `vec3(${v.toArray().map((n) => n.toFixed(5)).join(',')})`, num = (n) => n.toFixed(5);
/** To the sun, low and hard ahead; the tails stream the other way, and the dust's bends up and over you as it goes. */
const SUN = V(0.66, 0.3, -0.69).normalize(), AWAY = SUN.clone().negate();
const HEAD = V(-250, -70, -1950), R = 800;
const BEND = V(-0.35, 1, 0.1).addScaledVector(AWAY, -V(-0.35, 1, 0.1).dot(AWAY)).normalize(), ASIDE = V().crossVectors(AWAY, BEND);
/** Where on the head the station stands, and its three ways: up, along its rift (toward where you come from), across. */
const UP = V(0.42, 0.82, 0.38).normalize(), DOWN_RIFT = V(0.1, -0.35, 1).addScaledVector(UP, -V(0.1, -0.35, 1).dot(UP)).normalize(), ACROSS = V().crossVectors(DOWN_RIFT, UP).normalize();
const SCALE = 1.5, WHITE = 0xd6d3ca, PALE = 0xa3a5a6, STEEL = 0x666d76, DARK = 0x272c34, OCHRE = 0xc07a22, RUSTY = 0x8a3f22, WARM = 0xffb65c, COOL = 0xa8e4ff, RED = 0xff4a22;

// ---- the head: a ball pushed out by noise, and its rifts, each a broken line: `n` the plane it lies in, `t` the way along it, `c` its middle, `reach` how far it goes, `w` its half width.
const at3 = (x, y, z) => { const k = Math.floor(z), w = ease(0, 1, z - k), one = (q) => { const i = Math.floor(x), j = Math.floor(y), u = ease(0, 1, x - i), v = ease(0, 1, y - j), a = q * 57.31; return (hash(i + a, j) * (1 - u) + hash(i + 1 + a, j) * u) * (1 - v) + (hash(i + a, j + 1) * (1 - u) + hash(i + 1 + a, j + 1) * u) * v; }; return one(k) * (1 - w) + one(k + 1) * w; };
const tri = (x) => 4 * Math.abs(x - Math.floor(x) - 0.5) - 1, zig = (x) => 0.034 * tri(x * 1.3) + 0.02 * tri(x * 3.7 + 0.3) + 0.009 * tri(x * 9.1);
const rift = (c, along, reach, w, seed) => { c = c.clone().normalize(); const t = along.clone().addScaledVector(c, -along.dot(c)).normalize(); return { c, t, n: V().crossVectors(c, t), reach, w, seed }; };
function riftsOf(r) {
  const all = [rift(UP, DOWN_RIFT, 1.5, 0.043, 0)], face = UP.clone().multiplyScalar(0.25).addScaledVector(DOWN_RIFT, 0.9);
  for (const [a, b, turn, reach, w] of [[0.55, -0.1, 0.9, 0.75, 0.03], [-0.5, -0.25, -0.75, 0.8, 0.034], [-0.15, -0.75, 1.3, 0.7, 0.026], [0.9, 0.2, 0.3, 0.7, 0.03], [-0.95, 0.35, 0.5, 0.7, 0.03], [0.5, -0.9, -0.6, 0.6, 0.024], [-0.6, 0.75, 1.1, 0.5, 0.02]]) {
    all.push(rift(face.clone().addScaledVector(ACROSS, a).addScaledVector(UP, b), DOWN_RIFT.clone().multiplyScalar(Math.cos(turn)).addScaledVector(ACROSS, Math.sin(turn)).addScaledVector(UP, 0.3), reach, w, r.range(1, 20)));
  }
  return all;
}
/** How a way `d` from the head's middle lies to one rift: metres are in the head's radius; below 1 it is within it. */
const within = (o, d) => { const w = o.w * ease(o.reach, o.reach * 0.3, d.distanceTo(o.c)); return w < 0.002 ? 9 : Math.abs(d.dot(o.n) + zig(d.dot(o.t) + o.seed) - zig(o.seed)) / w; };
function surface(rifts) {
  return (d) => {
    let h = 0.86 + 0.34 * (at3(d.x * 1.5 + 3, d.y * 1.5 + 7, d.z * 1.5 + 1) - 0.5) * 2, a = 0.2, f = 2.3;
    for (let i = 0; i < 6; i++) { const n = 1 - Math.abs(2 * at3(d.x * f + 9, d.y * f + i * 7, d.z * f + 4) - 1); h += a * (n * n - 0.33); a *= 0.5; f *= 2.15; }
    const step = h * 17, k = Math.floor(step); h = h * 0.45 + 0.55 * ((k + ease(0.3, 0.9, step - k)) / 17);
    const by = ease(0.5, 0.2, d.distanceTo(UP)); h = h * (1 - by) + by * (1 + (h - 1) * 0.12);
    for (const o of rifts) h -= o.w * 1.9 * ease(1.25, 0.25, within(o, d));
    return h * R;
  };
}
const RIFTS = (all) => /* glsl */ `
float tri(float x) { return 4.0 * abs(fract(x) - 0.5) - 1.0; }
float zig(float x) { return 0.034 * tri(x * 1.3) + 0.02 * tri(x * 3.7 + 0.3) + 0.009 * tri(x * 9.1); }
void rift(vec3 d, vec3 c, vec3 t, vec3 n, float reach, float wide, float seed, float still, inout float k, inout float glow) {
  float by = smoothstep(reach, reach * 0.3, distance(d, c)), w = wide * by; if (w < 0.0005) return;
  float off = abs(dot(d, n) + zig(dot(d, t) + seed) - still); k = min(k, off / w); glow += by * exp(-max(off - w, 0.0) / (w * 1.3 + 0.004));
}
void rifts(vec3 d, inout float k, inout float glow) {
${all.map((o) => `  rift(d, ${glsl(o.c)}, ${glsl(o.t)}, ${glsl(o.n)}, ${num(o.reach)}, ${num(o.w)}, ${num(o.seed)}, ${num(zig(o.seed))}, k, glow);`).join('\n')}
}`;

const AIR = /* glsl */ `
vec3 hazed(vec3 lit, vec3 at) { float l = distance(at, cameraPosition); return mix(lit, vec3(0.05, 0.1, 0.18), 0.4 * (1.0 - exp(-l / 5200.0))); }
vec3 lightOn(vec3 c, float sun, vec3 f) { float gold = max(0.5 + 0.5 * dot(f, ${glsl(BEND)}), 0.0), blue = max(0.5 + 0.5 * dot(f, ${glsl(AWAY)}), 0.0); return c * (vec3(4.0, 3.5, 2.9) * sun + vec3(0.13, 0.09, 0.05) * gold * gold + vec3(0.045, 0.12, 0.24) * blue); }`;
const STONE = (all) => /* glsl */ `
varying vec3 vAt, vFace;
${PARS}
${SHADOW}
${AIR}
${RIFTS(all)}
vec3 rough(vec3 p) { float e = 0.35, a = fbm(p); return a - vec3(fbm(p + vec3(e, 0.0, 0.0)), fbm(p + vec3(0.0, e, 0.0)), fbm(p + vec3(0.0, 0.0, e))); }
void main() {
  vec3 d = normalize(vAt - ${glsl(HEAD)}), f = normalize(vFace); float flatly = smoothstep(0.55, 0.9, dot(f, d)), k = 9.0, glow = 0.0;
  rifts(d, k, glow);
  f = normalize(f + 1.1 * rough(vAt * 0.03) + 0.9 * rough(vAt * 0.11) + 0.5 * rough(vAt * 0.45));
  float big = fbm(vAt * 0.006 + 4.0), fine = fbm(vAt * 0.05), grain = fbm(vAt * 0.4), lay = fbm(vec3(dot(vAt, ${glsl(UP)}) * 0.09, fine * 1.5, big * 3.0));
  vec3 c = mix(vec3(0.05, 0.05, 0.062), vec3(0.2, 0.175, 0.16), smoothstep(0.3, 0.7, lay)) * (0.55 + 0.9 * grain);
  float ice = smoothstep(0.52, 0.6, big * 0.55 + fine * 0.45 + 0.1 * flatly); c = mix(c, vec3(0.5, 0.64, 0.74) * (0.7 + 0.5 * grain), ice * (0.12 + 0.6 * flatly * smoothstep(0.1, 0.5, dot(f, uSunWay) + 0.3)));
  float wall = smoothstep(1.35, 0.95, k); c = mix(c, vec3(0.2, 0.5, 0.72), wall);
  float sun = max(dot(f, uSunWay), 0.0); if (sun > 0.0) sun *= sunAt(vAt + normalize(vFace) * 3.0);
  vec3 lit = lightOn(c, sun, f);
  lit += (c * 2.2 + 0.02) * vec3(0.16, 0.6, 1.0) * glow * (0.5 + 0.8 * fine);
  float deep = smoothstep(0.75, 0.0, k), vein = smoothstep(0.03, 0.0, abs(fbm(vAt * 0.028 + 9.0) - 0.5)) * smoothstep(0.25, 0.8, glow);
  vec3 o = held(hazed(lit, vAt)) + vec3(0.1, 0.5, 0.95) * vein * 0.9;
  o = mix(o, mix(vec3(0.06, 0.34, 0.75), vec3(0.5, 0.95, 1.25), deep * deep * (0.3 + 1.1 * fine)) * (0.5 + 0.75 * deep), smoothstep(1.02, 0.7, k));
  gl_FragColor = vec4(o, 1.0);
  ${OUT}
}`;
const ICE = /* glsl */ `
varying vec3 vAt, vFace; varying float vThick;
${PARS}
${SHADOW}
${AIR}
void main() {
  if (vThick < 0.0) discard; float thick = 12.0 * sqrt(min(vThick, 1.0));
  vec3 to = normalize(cameraPosition - vAt), f = normalize(vFace); if (dot(f, to) < 0.0) f = -f;
  vec3 p = vAt * 0.06; float a = fbm(p), lines = fbm(vec3(p.x * 0.7, p.y * 5.0 + a * 2.0, p.z * 0.7));
  f = normalize(f + 0.55 * (a - vec3(fbm(p + vec3(0.3, 0.0, 0.0)), fbm(p + vec3(0.0, 0.3, 0.0)), fbm(p + vec3(0.0, 0.0, 0.3)))) * 3.0);
  float face = dot(f, uSunWay), sun = sunAt(vAt + f * 1.5), rim = pow(1.0 - clamp(abs(dot(f, to)), 0.0, 1.0), 3.0), thin = exp(-thick * 0.16);
  vec3 c = mix(vec3(0.06, 0.19, 0.33), vec3(0.6, 0.76, 0.84), smoothstep(0.42, 0.72, lines * 0.6 + a * 0.4)) * (0.35 + 1.1 * fbm(p * 0.22 + 3.0));
  vec3 lit = lightOn(c, max(face, 0.0) * sun * 0.55, f) + vec3(0.16, 0.56, 0.86) * (0.03 + 1.25 * thin * thin + 0.35 * max(-face, 0.0) * thin) * (0.3 + 1.1 * lines) * (0.5 + 0.5 * max(dot(-to, uSunWay), 0.0));
  lit += vec3(0.55, 0.8, 0.95) * 0.4 * rim + vec3(1.0, 0.93, 0.8) * pow(max(dot(f, normalize(uSunWay + to)), 0.0), 60.0) * sun * 1.2;
  gl_FragColor = vec4(held(hazed(lit, vAt)), 1.0);
  ${OUT}
}`;
const SHARD = /* glsl */ `
varying vec3 vAt, vFace;
${PARS}
${AIR}
void main() {
  vec3 f = normalize(vFace), to = normalize(cameraPosition - vAt); float face = dot(f, uSunWay), a = fbm(vAt * 0.15), flare = pow(max(dot(f, normalize(uSunWay + to)), 0.0), 90.0);
  vec3 c = mix(vec3(0.34, 0.5, 0.62), vec3(0.85, 0.92, 0.95), a), lit = lightOn(c, max(face, 0.0) * 0.55, f) + vec3(0.2, 0.55, 0.8) * max(-face, 0.0) * max(dot(-to, uSunWay), 0.0) * 1.2;
  gl_FragColor = vec4(held(hazed(lit, vAt)) + vec3(1.0, 0.94, 0.82) * flare * 2.4, 1.0);
  ${OUT}
}`;

const SKY = /* glsl */ `
varying vec3 vDir;
${PARS}
${STARS}
void main() {
  vec3 d = normalize(vDir), pole = normalize(vec3(0.35, 0.8, 0.42)); float w = many(d * 1.5 + 11.0), river = dot(d, pole) + 0.3 * (w - 0.5), milk = exp(-river * river * 11.0), fine = many(d * 4.0 + 1.4 * w), lane = smoothstep(0.5, 0.64, many(d * 3.1 + 15.0)) * exp(-river * river * 50.0);
  vec3 c = vec3(0.003, 0.007, 0.02) + vec3(0.005, 0.022, 0.062) * smoothstep(0.34, 0.72, w) + milk * smoothstep(0.3, 0.72, fine) * vec3(0.05, 0.15, 0.34) * 0.4;
  c += vec3(0.02, 0.1, 0.16) * pow(max(smoothstep(0.45, 0.8, many(d * 1.9 + 31.0)), 0.0), 2.0);
  c *= 1.0 - 0.8 * lane; c += (stars(d, 38.0, 0.15, 1.0) * 1.2 + stars(d, 95.0, 0.14 + 0.3 * milk, 5.0) * 0.6 + stars(d, 190.0, 0.12 + 0.4 * milk, 11.0) * 0.3) * (1.0 - 0.8 * lane);
  float off = acos(clamp(dot(d, uSunWay), -1.0, 1.0));
  c += vec3(1.0, 0.93, 0.8) * (14.0 * smoothstep(0.026, 0.021, off) + 0.9 * exp(-off / 0.035) + 0.16 * exp(-off / 0.16)) + vec3(0.2, 0.32, 0.5) * 0.14 * exp(-off / 0.5);
  gl_FragColor = vec4(c, 1.0);
}`;
// The tails and the mist about the head, walked each frame: what they hold is told by where they are, in metres down the tail and off its middle.
const TAILS = /* glsl */ `
varying vec2 vUv; uniform sampler2D uSeen; uniform mat4 uBack; uniform vec3 uEye;
${PARS}
void main() {
  vec4 a = uBack * vec4(vUv * 2.0 - 1.0, 1.0, 1.0), b = uBack * vec4(vUv * 2.0 - 1.0, texture2D(uSeen, vUv).r * 2.0 - 1.0, 1.0);
  vec3 d = normalize(a.xyz / a.w - uEye); float end = min(length(b.xyz / b.w - uEye), 16000.0), grain = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(0.0671, 0.00584)))), t = 0.0, on = max(dot(d, uSunWay), 0.0), ahead = 0.55 + 1.5 * pow(max(on, 0.0), 5.0);
  vec3 c = vec3(0.0); float through = 1.0;
  for (int i = 0; i < 64; i++) {
    float s = 26.0 + t * 0.055; if (t > end) break; float m = min(s, end - t); vec3 h = uEye + d * (t + min(s * grain, m)) - ${glsl(HEAD)}; t += s;
    float l = dot(h, ${glsl(AWAY)}), x = dot(h, ${glsl(BEND)}), y = dot(h, ${glsl(ASIDE)}), k = max(l, 0.0), r = length(h), off = length(vec2(x, y));
    float born = smoothstep(-500.0, 500.0, l), shade = mix(1.0, smoothstep(${num(R * 0.72)}, ${num(R * 1.04)}, off), smoothstep(0.0, 300.0, l) * exp(-k / 5200.0));
    vec2 q = vec2(x, y) / (300.0 + 0.11 * k); float ion = exp(-dot(q, q) * 1.3) * born * exp(-k / 8000.0);
    if (ion > 0.01) { float f = fbm(vec3(q * 2.1, k / 1500.0 - uTime * 0.2)), g = fbm(vec3(q * 6.5 + 3.0, k / 2600.0 - uTime * 0.2)); ion *= smoothstep(0.36, 0.72, f * 0.55 + g * 0.45) * 2.6; }
    vec2 u = vec2(x - 0.34 * k - 0.00009 * k * k, y) / vec2(440.0 + 0.4 * k, 560.0 + 0.42 * k); float dust = exp(-dot(u, u) * 1.5) * born * exp(-k / 9000.0);
    if (dust > 0.01) { float f = fbm(vec3(u * 2.6 + 7.0, k / 2400.0 - uTime * 0.05)), g = fbm(vec3(u * 9.0 + 1.0, k / 3800.0 - uTime * 0.05)); dust *= 0.02 + 2.8 * smoothstep(0.47, 0.67, f * 0.5 + g * 0.5); }
    float mist = exp(-max(r - ${num(R * 0.8)}, 0.0) / 330.0) * (0.3 + 0.9 * fbm(h / 420.0 + uTime * 0.01)) * (0.55 + 0.45 * smoothstep(0.5, -0.6, l / r));
    vec3 lit = vec3(0.06, 0.36, 1.0) * ion * 0.0015 + vec3(1.0, 0.64, 0.26) * dust * shade * ahead * 0.0036 + vec3(0.42, 0.68, 0.9) * mist * (0.3 + 0.7 * shade) * ahead * 0.0002;
    float thick = (ion * 0.00012 + dust * 0.00004 + mist * 0.0003) * m; c += through * lit * m * smoothstep(0.0, 260.0, t); through *= exp(-thick);
  }
  gl_FragColor = vec4(c / (1.0 + 0.55 * max(c.r, max(c.g, c.b))), through);
}`;

/** A ball pushed out by `high(d)`; its seam and poles turned to where none looks. */
function head(high) {
  const g = new THREE.SphereGeometry(1, 720, 400).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(-0.75, -0.55, -0.4).normalize())), p = g.attributes.position, d = V();
  for (let i = 0; i < p.count; i++) { d.fromBufferAttribute(p, i).normalize(); d.multiplyScalar(high(d)).add(HEAD); p.setXYZ(i, d.x, d.y, d.z); }
  g.computeVertexNormals();
  return g;
}
/** A hollow shell of ice about `middle`, `size` across its half, open where `doors` ([way, how wide]) look out: thin to nothing at each edge. */
function shell(list, middle, size, thick, doors, seed) {
  const N = 150, M = 96, d = V(), p = V(), base = list.position.length / 3, wide = V(1.18, 0.86, 1).multiplyScalar(size);
  const openAt =  () => { let k = 1; for (const [way, w] of doors) k = Math.min(k, (d.distanceTo(way) - w * (1 + 0.5 * (at3(d.x * 2.4 + seed * 5, d.y * 2.4, d.z * 2.4) - 0.5))) * 3.2); return k; };
  for (const side of [1, -1]) for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) {
    const a = (i / N) * 6.28318, b = (j / M) * 3.14159; d.set(Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)); const k = openAt(), t = thick * Math.sqrt(Math.max(0, k)) * (0.6 + 0.8 * at3(d.x * 3, d.y * 3, d.z * 3 + seed)), at = 1 + 0.2 * (at3(d.x * 1.6 + seed, d.y * 1.6, d.z * 1.6) - 0.5);
    p.copy(d).multiply(wide).multiplyScalar(at).addScaledVector(d, side * t * 0.5).add(middle); list.position.push(p.x, p.y, p.z); list.thick.push(k);
    if (i < N && j < M) { const k = base + (side > 0 ? 0 : (N + 1) * (M + 1)) + j * (N + 1) + i; list.index.push(...(side > 0 ? [k, k + 1, k + N + 1, k + 1, k + N + 2, k + N + 1] : [k, k + N + 1, k + 1, k + 1, k + N + 1, k + N + 2])); }
  }
}
const iceMesh = (list, paint) => { const g = new THREE.BufferGeometry(); g.setIndex(list.index); g.setAttribute('position', new THREE.Float32BufferAttribute(list.position, 3)); g.setAttribute('aThick', new THREE.Float32BufferAttribute(list.thick, 1)); g.computeVertexNormals(); const m = new THREE.Mesh(g, paint); m.frustumCulled = false; return m; };
/** A flag of frost: a ragged strip from `a` to `b` (its hoist), `long` down the wind. */
function flag(list, a, b, long, r) {
  const N = 22, M = 5, base = list.position.length / 3, p = V(), side = V().crossVectors(AWAY, b.clone().sub(a)).normalize(), s = r.range(0, 9);
  for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { const u = i / N, v = j / M, far = long * (1 - 0.55 * Math.abs(v - 0.35) - 0.4 * at3(v * 9, s, 1)); p.copy(a).lerp(b, 0.5 + (v - 0.5) * (1 - 0.75 * u * u)).addScaledVector(AWAY, u * far).addScaledVector(side, Math.sin(u * 7 + s + v) * 0.05 * long * u); list.position.push(p.x, p.y, p.z); list.thick.push(0.016); if (i < N && j < M) { const k = base + i * (M + 1) + j; list.index.push(k, k + 1, k + M + 1, k + 1, k + M + 2, k + M + 1); } }
}

/** The station in its own ways (x across the rift, y up, z along it), `ground(x, z)` the ice under it: [its masts' tops, its lamps]. */
function station(b, ground, r) {
  const masts = [], lamps = [], win = (x, y, z, n, dx, dz, tint = WARM) => { for (let i = 0; i < n; i++) if (r.next() < 0.8) b.box([x + i * dx, y, z + i * dz], [dx ? 3.4 : 1, 3, dz ? 3.4 : 1], tint, 0.95); };
  const DECK = 74, W = 172, L = 226;
  // stilts, splayed and braced, on either brink of the rift
  for (const e of [-1, 1]) for (let i = 0; i < 5; i++) {
    const z = -96 + i * 48, x = e * 62, fx = e * (92 + 8 * (i % 2)), y = ground(fx, z); b.truss([x, DECK - 4, z], [fx, y - 6, z], 9, 7, i % 2 ? STEEL : PALE, 1).drum([fx, y + 2, z], 11, 9, DARK).drum([fx, y + 7, z], 8, 4, OCHRE);
    if (i < 4) { const y2 = ground(e * 92, z + 48); b.beam([x, DECK - 6, z], [e * 92, y2 + 10, z + 48], 1.3, RUSTY).beam([x, DECK - 6, z + 48], [fx, y + 10, z], 1.3, RUSTY); }
  }
  // the main deck on its girders, its edge in ochre, rails round it
  b.box([0, DECK, 0], [W, 7, L], STEEL).box([0, DECK - 7, 0], [W - 20, 7, L - 20], DARK); for (const e of [-1, 1]) { b.box([e * W / 2, DECK, 0], [3, 10, L + 3], OCHRE).box([0, DECK, e * L / 2], [W, 10, 3], OCHRE); for (let i = 0; i < 24; i++) b.beam([e * W / 2, DECK + 4, -L / 2 + i * 9.8], [e * W / 2, DECK + 12, -L / 2 + i * 9.8], 0.35, PALE, { square: true }); b.beam([e * W / 2, DECK + 12, -L / 2], [e * W / 2, DECK + 12, L / 2], 0.5, PALE, { square: true }).beam([-W / 2, DECK + 12, e * L / 2], [W / 2, DECK + 12, e * L / 2], 0.5, PALE, { square: true }); }
  for (let i = 0; i < 12; i++) b.truss([-W / 2 + 6, DECK - 14, -L / 2 + 12 + i * 18.3], [W / 2 - 6, DECK - 14, -L / 2 + 12 + i * 18.3], 7, 12, STEEL, 0.7);
  for (let i = 0; i < 22; i++) for (const e of [-1, 1]) b.box([e * (W / 2 + 2), DECK - 1, -L / 2 + 6 + i * 10.2], [1.4, 2.4, 4], i % 4 ? WARM : COOL, 0.95);
  // where they live: three floors, each a little less, rows of windows
  const hz = -52; for (let k = 0; k < 4; k++) { const w = 120 - k * 20, l = 84 - k * 13, y = DECK + 14 + k * 20; b.box([6, y, hz], [w, 17, l], k % 2 ? WHITE : PALE).box([6, y + 9.5, hz], [w + 5, 2.5, l + 5], k === 1 ? OCHRE : STEEL); for (const row of [-3, 4]) { for (const e of [-1, 1]) win(6 - w / 2 + 6, y + row, hz + e * (l / 2 + 0.4), Math.floor((w - 8) / 7), 7, 0); for (const e of [-1, 1]) win(6 + e * (w / 2 + 0.4), y + row, hz - l / 2 + 6, Math.floor((l - 8) / 7), 0, 7); } for (let i = 0; i < 9; i++) b.box([6 + r.range(-w / 2, w / 2), y + r.range(-4, 4), hz + (i % 2 ? 1 : -1) * l / 2], [r.range(5, 12), r.range(6, 14), 5], r.pick([STEEL, RUSTY, PALE])); }
  b.drum([6, DECK + 96, hz], 15, 12, WHITE).drum([6, DECK + 104, hz], 20, 3, DARK).ball([6, DECK + 106, hz], 13, PALE, 0, 0.7); for (let i = 0; i < 16; i++) b.box([6 + Math.sin(i * 0.3927) * 15.2, DECK + 97, hz + Math.cos(i * 0.3927) * 15.2], [3.6, 5, 3.6], COOL, 1);
  // the drill: a tower over the rift, its string going down into the light
  const dz = 48, top = 330, feet = 30; for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.truss([x * feet, DECK + 3, dz + z * feet], [x * 7, top, dz + z * 7], 6, 20, OCHRE, 0.9);
  for (let i = 0; i < 9; i++) { const u = i / 9, h = feet * (1 - u) + 7 * u, y = DECK + 6 + u * (top - DECK - 6); for (const e of [-1, 1]) b.beam([-h, y, dz + e * h], [h, y, dz + e * h], 1.1, STEEL, { square: true }).beam([e * h, y, dz - h], [e * h, y, dz + h], 1.1, STEEL, { square: true }); if (i % 2) b.box([0, y, dz], [h * 2 + 6, 1.5, h * 2 + 6], DARK); lamps.push([V(h + 3, y, dz + h + 3), 26, WARM]); b.ball([h + 3, y, dz + h + 3], 1.6, WARM, 1); }
  b.box([0, top + 4, dz], [26, 10, 26], DARK).drum([0, top + 13, dz], 8, 9, OCHRE).beam([0, top, dz], [0, -46, dz], 3.4, STEEL).drum([0, 190, dz], 9, 26, RUSTY).drum([0, 150, dz], 7, 12, WHITE).drum([0, DECK + 10, dz], 20, 16, DARK).drum([0, DECK + 20, dz], 14, 6, OCHRE).rim([0, DECK + 24, dz], 16, COOL, 1).drum([0, 14, dz], 12, 30, DARK).drum([0, 28, dz], 17, 5, OCHRE).drum([0, -12, dz], 7, 26, STEEL);
  // tanks: lying along one side, standing at the other, pipes from each to the drill
  for (let i = 0; i < 4; i++) { const x = W / 2 + 22, y = DECK + 4 + (i % 2) * 31, z = -74 + Math.floor(i / 2) * 92; b.beam([x, y, z], [x, y, z + 74], 15, i === 1 ? OCHRE : WHITE).ball([x, y, z], 15, PALE).ball([x, y, z + 74], 15, PALE); for (const u of [12, 37, 62]) b.beam([x, y, z + u - 1.4], [x, y, z + u + 1.4], 15.8, STEEL); b.beam([x, y - 4, z + 37], [20, DECK + 10, dz], 1.8, RUSTY); }
  b.truss([W / 2, DECK - 10, -80], [W / 2 + 42, DECK - 10, -80], 10, 4, STEEL).truss([W / 2, DECK - 10, 84], [W / 2 + 42, DECK - 10, 84], 10, 4, STEEL).box([W / 2 + 22, DECK - 14, 0], [44, 4, 196], DARK);
  for (let i = 0; i < 3; i++) { const z = -4 + i * 42, x = -W / 2 + 20; b.ball([x, DECK + 24, z + 14], 18, i % 2 ? PALE : WHITE).rim([x, DECK + 24, z + 14], 18.4, OCHRE); for (let k = 0; k < 4; k++) b.beam([x + Math.cos(k * 1.571) * 14, DECK + 3, z + 14 + Math.sin(k * 1.571) * 14], [x + Math.cos(k * 1.571) * 15, DECK + 22, z + 14 + Math.sin(k * 1.571) * 15], 1.4, STEEL); b.beam([x + 10, DECK + 10, z + 14], [0, DECK + 10, dz], 1.5, RUSTY); }
  // a landing round held out over the brink, a boom with its hook
  b.truss([-W / 2, DECK - 6, -70], [-W / 2 - 46, DECK + 2, -70], 12, 5, STEEL).drum([-W / 2 - 74, DECK + 8, -70], 40, 5, DARK).rim([-W / 2 - 74, DECK + 11, -70], 37, WARM, 0.9).rim([-W / 2 - 74, DECK + 11, -70], 20, OCHRE).beam([-W / 2 - 74, DECK + 5, -70], [-W / 2 - 30, 20, -70], 3, STEEL); for (let i = 0; i < 12; i++) b.ball([-W / 2 - 74 + Math.sin(i * 0.5236) * 40, DECK + 12, -70 + Math.cos(i * 0.5236) * 40], 1.5, RED, 1);
  b.truss([64, DECK + 3, 96], [64, DECK + 92, 96], 9, 9, OCHRE).truss([64, DECK + 92, 70], [64, DECK + 104, 232], 8, 16, OCHRE).box([64, DECK + 94, 64], [16, 14, 20], DARK).beam([64, DECK + 118, 96], [64, DECK + 104, 226], 0.7, PALE).beam([64, DECK + 118, 96], [64, DECK + 92, 96], 2, STEEL).beam([64, DECK + 100, 216], [64, DECK + 8, 216], 0.6, PALE).box([64, DECK + 2, 216], [14, 12, 20], RUSTY);
  for (let i = 0; i < 150; i++) b.box([r.range(-W / 2 + 6, W / 2 - 6), DECK + 5 + r.range(0, 4), r.range(-L / 2 + 6, L / 2 - 6)], [r.range(3, 12), r.range(4, 12), r.range(3, 12)], r.pick([STEEL, PALE, RUSTY, DARK, OCHRE, WHITE]));
  for (const [x, y, z, h] of [[6, DECK + 110, hz, 76], [-78, DECK, -106, 120], [78, DECK, -106, 104], [-80, DECK, 108, 96], [80, DECK, 20, 88], [0, top + 16, dz, 54]]) { b.beam([x, y, z], [x, y + h, z], 1.2, STEEL).ball([x, y + h + 1, z], 2.6, RED, 1); for (const k of [0.45, 0.7, 0.88]) { b.beam([x - 9, y + h * k, z], [x + 9, y + h * k, z], 0.6, PALE); } masts.push([V(x, y + h * 0.42, z), V(x, y + h * 0.96, z)]); lamps.push([V(x, y + h + 1, z), 40, RED]); }
  for (const [x, z] of [[-60, 100], [60, 100], [-60, -100], [70, -20]]) lamps.push([V(x, DECK + 16, z), 70, WARM]);
  lamps.push([V(0, 30, dz), 150, 0x59b8ff]);
  // six harpoons shot deep into the ice about it, a cable to each, as thick as a ship's hull is wide
  for (let i = 0; i < 6; i++) {
    const a = 0.52 + i * 1.0472, far = 330 + 40 * (i % 2), x = Math.sin(a) * far, z = Math.cos(a) * far, y = ground(x, z), from = V(Math.sin(a) * 92, DECK - 2, Math.cos(a) * 116), to = V(x * 0.96, y + 46, z * 0.96), way = V(x, y - 60, z).sub(to).normalize(); let last = from;
    for (let k = 1; k <= 14; k++) { const u = k / 14, p = from.clone().lerp(to, u); p.y -= 26 * 4 * u * (1 - u) * 0.6; b.beam(last.toArray(), p.toArray(), 3, 0x3f444c); if (k % 4 === 0) b.ball(p.toArray(), 5.4, OCHRE).ball(p.clone().add(V(0, 5, 0)).toArray(), 2, WARM, 1); last = p; }
    b.beam(from.clone().multiplyScalar(0.86).toArray(), from.toArray(), 9, OCHRE).ball(from.toArray(), 10, DARK);
    const along = (s) => to.clone().addScaledVector(way, s).toArray(); b.beam(along(-14), along(110), 6.5, WHITE).beam(along(-16), along(-4), 9, OCHRE).beam(along(18), along(26), 9.5, STEEL); lamps.push([V(...along(-18)), 46, RED]); b.ball(along(-18), 3, RED, 1);
    const s = V().crossVectors(way, V(0, 1, 0)).normalize(), t = V().crossVectors(way, s); for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) b.beam(along(40), V(...along(4)).addScaledVector(s, u * 26).addScaledVector(t, v * 26).toArray(), 2.6, STEEL, { square: true }).beam(along(14), V(...along(4)).addScaledVector(s, u * 26).addScaledVector(t, v * 26).toArray(), 1.5, RUSTY, { square: true });
  }
  return [masts, lamps];
}

/** Jets of steam: each a few soft ribbons from its root out toward the sun, blown back as they go. */
function jets(list, uniforms) {
  const at = [], way = [], on = [], index = [], N = 30;
  for (const { root, out, long, wide, seed, strength } of list) for (let i = 0; i <= N; i++) {
    const u = i / N, p = (k) => root.clone().addScaledVector(out, long * k).addScaledVector(AWAY, long * 0.62 * k * k), d = p(u + 0.01).sub(p(u - 0.01)).normalize(), q = p(u), w = wide * (0.05 + 0.95 * Math.max(u, 0) ** 0.8);
    for (const e of [-1, 1]) { at.push(q.x, q.y, q.z); way.push(d.x * w, d.y * w, d.z * w); on.push(e, u, seed, strength); }
    if (i) { const k = at.length / 3 - 4; index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setIndex(index); for (const [name, l, n] of [['position', at, 3], ['aWay', way, 3], ['aOn', on, 4]]) g.setAttribute(name, new THREE.Float32BufferAttribute(l, n));
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute vec3 aWay; attribute vec4 aOn; varying vec4 vOn; varying float vFar; void main() { vOn = aOn; vec3 to = position - cameraPosition; vFar = length(to); gl_Position = projectionMatrix * viewMatrix * vec4(position + normalize(cross(aWay, to)) * length(aWay) * aOn.x, 1.0); }',
    fragmentShader: `varying vec4 vOn; varying float vFar;\n${PARS}\nvoid main() { float u = vOn.y, x = vOn.x, go = uTime * 0.16; x += 0.5 * (fbm(vec3(x * 1.2, u * 3.0 - go, vOn.z + 4.0)) - 0.5) * u; float body = exp(-x * x * 5.0) * smoothstep(1.0, 0.86, abs(vOn.x)), f = fbm(vec3(x * 3.2, u * 2.4 - go, vOn.z)), g = fbm(vec3(x * 9.0, u * 4.5 - go * 1.6, vOn.z + 9.0)), a = body * mix(1.0, smoothstep(0.3, 0.74, f * 0.55 + g * 0.45) * 1.5, smoothstep(0.0, 0.25, u)) * smoothstep(0.0, 0.03, u) * pow(max(1.0 - u, 0.0), 1.5); gl_FragColor = vec4(mix(vec3(0.5, 0.85, 1.1), vec3(0.95, 0.9, 0.82), smoothstep(0.1, 0.7, u)) * a * vOn.w * smoothstep(40.0, 400.0, vFar), 1.0);\n${OUT} }` }));
  mesh.frustumCulled = false; mesh.renderOrder = 51;
  return mesh;
}

/** The shells of ice you can fly through: [its middle, its size, its doors]. */
const SHELLS = [[V(470, 130, -840), 105, [[V(-0.5, 0.42, -0.9), 0.62], [V(0.7, -0.1, 0.6), 0.6], [V(-0.5, -0.7, 0.4), 0.4], [V(0.5, 0.8, -0.3), 0.36]]], [V(820, -120, -1180), 130, [[V(-0.3, 0.2, 1), 0.75], [V(0.6, 0.3, -0.8), 0.7], [V(-0.9, -0.2, -0.3), 0.4]]], [V(430, -330, -900), 88, [[V(0.2, 0.3, 1), 0.75], [V(-0.4, 0.5, -0.8), 0.7], [V(1, -0.2, 0), 0.45]]], [V(1120, 120, -1750), 150, [[V(-0.5, -0.1, 0.8), 0.8], [V(0.5, 0.2, -0.8), 0.75], [V(0, 1, 0.1), 0.4]]], [V(-760, 160, -700), 105, [[V(0.6, -0.2, 0.7), 0.75], [V(-0.5, 0.3, -0.8), 0.7]]]];

export function createComet() {
  const r = createRng(23).fork('draft comet'), object = new THREE.Group(), sun = sunPicture(SUN, HEAD.clone().add(V(130, 120, 200)), 1320), uniforms = { uNoise, uSky: { value: null }, uSunWay: { value: SUN }, uTime: { value: 0 }, ...sun.uniforms }, sky = paintedSky(SKY, { uSunWay: { value: SUN } }, '', 1280);
  uniforms.uSky.value = sky.texture;
  const rifts = riftsOf(r), high = surface(rifts), stone = new THREE.Mesh(head(high), new THREE.ShaderMaterial({ uniforms, vertexShader: STAND, fragmentShader: STONE(rifts) })); stone.frustumCulled = false;
  const ice = new THREE.ShaderMaterial({ uniforms, side: THREE.DoubleSide, vertexShader: 'attribute float aThick; varying float vThick; varying vec3 vAt, vFace; void main() { vThick = aThick; vAt = position; vFace = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }', fragmentShader: ICE });

  // the station's own ways, set on the head
  const base = high(UP.clone().addScaledVector(ACROSS, 0.1).normalize()), foot = HEAD.clone().addScaledVector(UP, base), set = new THREE.Matrix4().makeBasis(ACROSS, UP, DOWN_RIFT).scale(V(1, 1, 1).multiplyScalar(SCALE)).setPosition(foot), back = set.clone().invert(), d = V();
  const ground = (x, z) => { d.set(x, 0, z).applyMatrix4(set).sub(HEAD).normalize(); const s = high(d); return d.multiplyScalar(s).add(HEAD).applyMatrix4(back).y; };
  const lampHome = foot.clone().addScaledVector(UP, 190).addScaledVector(DOWN_RIFT, 10), paint = builtPaint(AIR, uniforms, [0.62, 0.72, 0.8], { lamps: `vec3 lampOn(vec3 at, vec3 f) { vec3 to = ${glsl(lampHome)} - at; float l = length(to), up = dot(f, ${glsl(UP)}); return vec3(0.9, 0.5, 0.2) * (0.35 + 0.65 * max(dot(f, to / l), 0.0)) * 0.7 * exp(-l / 170.0) + vec3(0.15, 0.55, 1.0) * max(-up + 0.35, 0.0) * 1.5 * exp(-max(dot(at - ${glsl(foot)}, ${glsl(UP)}), 0.0) / 130.0); }` });
  const b = builder(), [masts, lamps] = station(b, ground, r), built = b.mesh(paint); built.geometry.applyMatrix4(set);
  const frost = { position: [], thick: [], index: [] }; for (const [a, c] of masts) { const p = a.clone().applyMatrix4(set), q = c.clone().applyMatrix4(set); flag(frost, p.clone().lerp(q, 0.55), q, r.range(150, 260), r); flag(frost, p, p.clone().lerp(q, 0.3), r.range(90, 170), r); }
  for (let i = 0; i < 22; i++) { const x = (i % 2 ? 1 : -1) * 88, z = -106 + i * 9.8, p = V(x, 66, z).applyMatrix4(set); flag(frost, p, p.clone().addScaledVector(UP, 7), r.range(40, 110), r); }
  const shells = { position: [], thick: [], index: [] }; SHELLS.forEach(([at, size, doors], i) => shell(shells, at, size, size * 0.11, doors.map(([w, k]) => [w.clone().normalize(), k]), i * 1.7));
  const frozen = iceMesh(frost, ice), caves = iceMesh(shells, ice), solids = [stone, built, frozen, caves];

  // jets from the sunward side, and threads of light down both tails
  const blown = [], turn = V(); for (let i = 0; i < 15; i++) { const a = i * 2.4 + 0.3, wide = 0.25 + 0.72 * ((i * 0.618) % 1); turn.copy(SUN).addScaledVector(BEND, Math.cos(a) * wide).addScaledVector(ASIDE, Math.sin(a) * wide).normalize(); const root = turn.clone().multiplyScalar(high(turn) * 0.97).add(HEAD), long = r.range(1000, 2100); for (let k = 0; k < 3; k++) blown.push({ root, out: turn.clone().add(V(r.range(-0.08, 0.08), r.range(-0.08, 0.08), r.range(-0.08, 0.08))).normalize(), long: long * r.range(0.8, 1.1), wide: r.range(170, 360), seed: r.range(0, 40), strength: r.range(0.5, 0.95) }); }
  const lines = []; for (let i = 0; i < 460; i++) { const blue = r.next() < 0.35, a = r.next() * 6.283, off = Math.sqrt(r.next()), from = r.range(200, 5200), long = r.range(500, 1900), points = Array.from({ length: 10 }, (_, k) => { const l = from + (k / 9) * long, x = blue ? Math.cos(a) * off * (330 + 0.12 * l) : 0.34 * l + 0.00009 * l * l + Math.cos(a) * off * (480 + 0.42 * l), y = Math.sin(a) * off * (blue ? 330 + 0.12 * l : 600 + 0.3 * l); return HEAD.clone().addScaledVector(AWAY, l).addScaledVector(BEND, x).addScaledVector(ASIDE, y); }); if (points.some((p) => p.distanceTo(V(0, 0, -300)) < 700)) continue; lines.push({ points, wide: r.range(0.5, 2), color: blue ? 0x5fb4ff : r.pick([0xffd9a0, 0xfff0d6, 0xffc07a]), strength: r.range(0.1, 0.45) }); }

  // ice in the tail, from boulders to dust; each goes down the tail and comes again, small at both ends
  const LONG = 5200, home = V(0, 0, -500), put = (o, time, out) => { const k = (o.from + time * o.pace) % 1; out.copy(home).addScaledVector(AWAY, (k - 0.42) * LONG).addScaledVector(BEND, o.x + 900 * (k - 0.42) ** 2).addScaledVector(ASIDE, o.y); return ease(0, 0.1, k) * ease(1, 0.9, k) * ease(820, 1050, out.distanceTo(HEAD)); };
  const shards = [[1, 1, 420, 2, 9], [2, 1, 420, 2, 7], [3, 2, 150, 8, 26], [4, 3, 26, 30, 70]].map(([seed, detail, n, low, big]) => { const mesh = new THREE.InstancedMesh(boulder(seed + 10, detail), new THREE.ShaderMaterial({ uniforms, vertexShader: STAND, fragmentShader: SHARD }), n); mesh.frustumCulled = false; mesh.userData.each = Array.from({ length: n }, () => { const a = r.next() * 6.283, off = (big > 40 ? 420 : 60) + 1900 * Math.sqrt(r.next()); return { x: Math.cos(a) * off, y: Math.sin(a) * off, from: r.next(), pace: r.range(0.002, 0.004), size: low + (big - low) * r.next() ** 2, long: r.range(0.5, 1.5), way: V(r.range(-1, 1), r.range(-1, 1), r.range(-1, 1)).normalize(), spin: r.range(0.1, 0.5) }; }); return mesh; });
  const glint = { at: [], more: [] }; for (let i = 0; i < 5200; i++) { const a = r.next() * 6.283, off = 2300 * Math.sqrt(r.next()); glint.at.push(Math.cos(a) * off, Math.sin(a) * off, r.next()); glint.more.push(r.range(0.4, 2.4) * (r.next() > 0.96 ? 3 : 1), r.range(0.3, 1.6), r.next() * 6.283); }
  const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(glint.at, 3)); gg.setAttribute('aMore', new THREE.Float32BufferAttribute(glint.more, 3));
  const dust = new THREE.Points(gg, new THREE.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 aMore; uniform float uTime; varying float vOn; varying float vBig; void main() { float k = fract(position.z + uTime * 0.005); vec3 p = ${glsl(home)} + ${glsl(AWAY)} * (k - 0.42) * ${num(LONG)} + ${glsl(BEND)} * (position.x + 900.0 * (k - 0.42) * (k - 0.42)) + ${glsl(ASIDE)} * position.y; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); float l = distance(p, cameraPosition), flash = pow(max(0.5 + 0.5 * sin(uTime * aMore.y + aMore.z), 0.0), 9.0); float s = aMore.x * (1.0 + 5.0 * flash) * 900.0 / l; vBig = smoothstep(4.0, 12.0, s); vOn = (0.22 + 1.5 * flash) * min(s / 1.6, 1.0) * smoothstep(0.0, 0.1, k) * smoothstep(1.0, 0.9, k) * smoothstep(20.0, 90.0, l) * smoothstep(820.0, 1000.0, distance(p, ${glsl(HEAD)})); gl_PointSize = clamp(s, 1.6, 34.0); }`,
    fragmentShader: `varying float vOn; varying float vBig; void main() { vec2 p = gl_PointCoord * 2.0 - 1.0; float round = exp(-dot(p, p) * 5.0), star = exp(-dot(p, p) * 26.0) + 0.6 * exp(-abs(p.x) * 22.0 - abs(p.y) * 3.0) + 0.6 * exp(-abs(p.y) * 22.0 - abs(p.x) * 3.0); gl_FragColor = vec4(vec3(0.85, 0.95, 1.05) * mix(round, star, vBig) * vOn * (1.0 - smoothstep(0.8, 1.0, length(p))), 1.0);\n${OUT} }` })); dust.frustumCulled = false; dust.renderOrder = 52;

  const gas = gasWalk({ side: 2, uniforms, walk: TAILS, bake: 'void main() { gl_FragColor = vec4(0.0); }' }), m = new THREE.Matrix4(), q = new THREE.Quaternion(), at = V(), size = V();
  object.add(sky.mesh, ...solids, ...shards, gas.mesh, jets(blown, uniforms), strands(lines, uniforms), glows(lamps.map(([p, s, c]) => [p.clone().applyMatrix4(set), s * SCALE, c])), dust);
  return {
    object, sun: SUN,
    bake(renderer) { sky.bake(renderer); gas.bake(renderer); sun.draw(renderer, solids); },
    update(time, camera, renderer) {
      uniforms.uTime.value = time;
      for (const mesh of shards) { mesh.userData.each.forEach((o, i) => { const s = o.size * put(o, time, at); mesh.setMatrixAt(i, m.compose(at, q.setFromAxisAngle(o.way, o.from * 9 + o.spin * time), size.set(s, s * o.long, s * 0.8))); }); mesh.instanceMatrix.needsUpdate = true; }
      gas.update(camera, renderer, solids);
    },
  };
}
