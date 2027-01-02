// Draft: two worlds so near each other that they share their air. Between them, where they all but touch, a rope of cloud turns
// slowly, the sea of the one drawn up into it; an old ring of a station stands round its middle, held there by its engines.
import * as THREE from 'three';
import { createRng } from '../../core/rng.js';
import { hullPalette, tenderPalette } from '../../gen/palettes.js';
import { planShip } from '../../gen/shipplan.js';
import { uNoise } from '../roguenoise.js';
import { buildShipMesh } from '../ships.js';
import { STARS, glows, strands } from './blackhole.js';
import { OUT, PARS, SHADOW, STAND, builder, builtPaint, gasWalk, paintedSky, sunPicture } from './kit.js';
import { V, ease, hash } from './shapes.js';

const glsl = (v) => `vec3(${v.toArray().map((n) => n.toFixed(5)).join(',')})`, num = (n) => n.toFixed(5);
/** The middle of the gap, the way from the blue world to the red one, and two ways across it. */
const MID = V(0, 0, -2700), A = V(0.847, 0.377, -0.375).normalize(), B = V().crossVectors(A, V(0, 1, 0)).normalize(), C = V().crossVectors(B, A).normalize();
/** Each world's radius, and half the gap between them. */
const R = 4400, GAP = 1300, BLUE = MID.clone().addScaledVector(A, -R - GAP), RED = MID.clone().addScaledVector(A, R + GAP);
const SUN = V(0.16, 0.8, 0.58).normalize();
/** The ring's own way through it: near the rope's, leant toward you, so that one sees through it. */
const RING_UP = A.clone().add(V(0, 0.03, -0.14)).normalize(), RING_X = V().crossVectors(RING_UP, V(0, 0, 1)).normalize(), RING_Z = V().crossVectors(RING_X, RING_UP).normalize();
const IVORY = 0xd9cdb4, PALE = 0xa99f8d, COPPER = 0x3f8577, GOLD = 0xc8912f, IRON = 0x2c323c, STEEL = 0x69727c, WARM = 0xffb964, COOL = 0x8fd4ff, RED_LAMP = 0xff4a22;

// ---- light and air, the same for all: the sun, each world's shine on what faces it, and each world's shadow.
const AIR = /* glsl */ `
#define BLUE_AT ${glsl(BLUE)}
#define RED_AT ${glsl(RED)}
#define ALONG ${glsl(A)}
const vec3 SUNLIGHT = vec3(3.7, 3.35, 2.9), BLUE_SHINE = vec3(0.1, 0.26, 0.46), RED_SHINE = vec3(0.3, 0.16, 0.1);
float past(vec3 at, vec3 ball) { vec3 to = ball - at; float l = dot(to, uSunWay); return l < 0.0 ? 1.0 : smoothstep(${num(R * 0.97)}, ${num(R * 1.05)}, length(to - uSunWay * l)); }
vec3 lightOn(vec3 c, float sun, vec3 f) { float red = max(0.5 + 0.5 * dot(f, ALONG), 0.0), blue = max(0.5 - 0.5 * dot(f, ALONG), 0.0); return c * (SUNLIGHT * sun + RED_SHINE * red * red * 0.9 + BLUE_SHINE * blue * blue * 1.3 + vec3(0.02, 0.03, 0.05)); }
vec3 hazed(vec3 lit, vec3 at) { float l = distance(at, cameraPosition); return mix(lit, vec3(0.2, 0.3, 0.42), 0.3 * (1.0 - exp(-l / 6500.0))); }`;
/** Turned about `pole`, the more the nearer to it: what the rope's foot winds up. */
const WOUND = /* glsl */ `
float far(vec3 d, vec3 pole) { return acos(clamp(dot(d, pole), -1.0, 1.0)); }
vec3 wound(vec3 d, vec3 pole, float by) { float a = by * exp(-far(d, pole) / 0.24), s = sin(a), c = cos(a); return d * c + cross(pole, d) * s + pole * dot(pole, d) * (1.0 - c); }
float arms(vec3 d, vec3 pole, float n) { float off = far(d, pole), turn = atan(dot(d, ${glsl(C)}), dot(d, ${glsl(B)})); return 0.5 + 0.5 * sin(n * turn + 6.0 * log(off + 0.03)); }
vec3 towns(vec3 d, float where, float seed) {
  float some = smoothstep(0.42, 0.56, many(d * 5.0 + seed)) * where, core = smoothstep(0.48, 0.64, many(d * 17.0 + seed)) * some; if (some < 0.01) return vec3(0.0);
  float web = smoothstep(0.022, 0.0, abs(many(d * 11.0 + seed + 4.0) - 0.5)) + smoothstep(0.03, 0.0, abs(many(d * 23.0 + seed + 9.0) - 0.5)) * 0.8;
  vec3 dots = stars(d, 130.0, 0.5, seed) + stars(d, 260.0, 0.6, seed + 3.0) * 0.8;
  return vec3(1.6, 0.9, 0.36) * (some * 0.03 + core * 0.16 + web * some * (0.16 + 0.8 * core) + dot(dots, vec3(0.3)) * (some * 0.5 + core * 1.4));
}`;
const WORLD = (ground, at, toOther, shine, air) => /* glsl */ `
varying vec3 vAt, vFace;
${PARS}
${STARS}
${AIR}
${WOUND}
const vec3 POLE = ${glsl(toOther)};
${ground}
void main() {
  vec3 d = normalize(vAt - ${glsl(at)}), to = normalize(cameraPosition - vAt), side = normalize(uSunWay - d * dot(d, uSunWay) + 1e-4), rough = vec3(0.0), glint, night;
  float sun = dot(d, uSunWay), cover = cloud(d), lee = cloud(normalize(d + side * 0.0045)), over = cloud(normalize(d + side * 0.009));
  vec3 c = ground(d, rough, glint, night), f = normalize(d + rough);
  float day = smoothstep(-0.06, 0.22, sun) * past(vAt, ${glsl(at.clone().addScaledVector(toOther, 2 * (R + GAP)))}), on = max(dot(f, uSunWay), 0.0) * day, near = max(dot(f, POLE), 0.0); near = near * near * ${shine};
  float gold = exp(-max(sun, 0.0) * 6.0); vec3 light = SUNLIGHT * 0.62 * mix(vec3(1.0), vec3(1.15, 0.62, 0.36), gold);
  vec3 lit = c * (light * on * (1.0 - 0.72 * over) + ${shine === '1.0' ? 'RED_SHINE' : 'vec3(0.14, 0.15, 0.3)'} * near * 0.9 + vec3(0.006, 0.01, 0.02));
  float shape = clamp(0.72 + (cover - lee) * 2.4, 0.25, 1.5), low = max(sun + 0.08, 0.0);
  vec3 top = CLOUDS * (light * min(low * 1.25, 1.0) * day * shape * 0.8 + ${shine === '1.0' ? 'RED_SHINE' : 'vec3(0.14, 0.15, 0.3)'} * near * 0.8 * (0.6 + 0.4 * cover) + vec3(0.006, 0.01, 0.02));
  float dark = smoothstep(0.12, -0.04, sun), edge = max(dot(d, to), 0.0), thick = 1.0 - exp(-0.13 / (edge + 0.07));
  lit += glint * on * (1.0 - cover) + night * dark * (1.0 - 0.85 * cover) * (1.0 - 0.6 * near);
  lit = mix(lit, top, cover * 0.96);
  lit = lit * (1.0 - 0.75 * thick) + ${air} * thick * (1.25 * day * (0.25 + max(sun, 0.0)) + 0.1 * near);
  gl_FragColor = vec4(held(lit), 1.0);
  ${OUT}
}`;
const BLUE_GROUND = /* glsl */ `
const vec3 CLOUDS = vec3(0.93, 0.95, 1.0);
float high(vec3 d) { float off = far(d, POLE); return many(d * 1.3 + 4.2) * 0.8 + 0.2 * many(d * 5.3 + 1.0) - 0.16 * exp(-off * off / 0.05); }
float cloud(vec3 d) {
  float off = far(d, POLE), eye = smoothstep(0.034, 0.06, off), near = exp(-off * off / 0.16); vec3 q = wound(d, POLE, 2.6); float warp = many(q * 1.5 + 8.0);
  float c = many(vec3(q.x, q.y * 1.7, q.z) * 4.2 + warp * 2.6) * 0.58 + 0.3 * many(q * 13.0 + warp * 4.0) + 0.16 * many(q * 46.0 + warp * 9.0) - 0.02 + near * (arms(d, POLE, 2.0) - 0.5) * 0.17;
  return smoothstep(0.465, 0.62, c) * eye;
}
vec3 ground(vec3 d, out vec3 rough, out vec3 glint, out vec3 night) {
  float h = high(d), e = 0.004, land = smoothstep(0.435, 0.441, h), up = smoothstep(0.45, 0.58, h), wet = many(d * 3.1 + 17.0), pole = smoothstep(0.72, 0.86, abs(dot(d, normalize(vec3(-0.5, 0.2, 0.85)))) + 0.2 * (wet - 0.5));
  vec3 slope = vec3(high(d + vec3(e, 0.0, 0.0)), high(d + vec3(0.0, e, 0.0)), high(d + vec3(0.0, 0.0, e))) - h; rough = -slope * land * 26.0;
  vec3 sea = mix(vec3(0.006, 0.05, 0.13), vec3(0.03, 0.3, 0.36), smoothstep(0.38, 0.44, h)); sea *= 0.85 + 0.3 * many(d * 30.0);
  vec3 soil = mix(mix(vec3(0.045, 0.17, 0.03), vec3(0.34, 0.27, 0.12), smoothstep(0.52, 0.64, wet)), vec3(0.34, 0.31, 0.28), up * up); soil *= 0.7 + 0.6 * many(d * 19.0 + 2.0);
  vec3 c = mix(mix(sea, soil, land), vec3(0.8, 0.86, 0.92), pole * (0.5 + 0.5 * land));
  vec3 to = normalize(cameraPosition - vAt), wave = normalize(d + 0.05 * (vec3(n3(d * 900.0), n3(d * 900.0 + 7.0), n3(d * 900.0 + 13.0)) - 0.5)); float half_ = max(dot(wave, normalize(to + uSunWay)), 0.0);
  glint = vec3(1.0, 0.86, 0.62) * (1.0 - land) * (pow(max(half_, 0.0), 420.0) * 1.1 + pow(max(half_, 0.0), 40.0) * 0.22);
  night = towns(d, land * smoothstep(0.58, 0.5, h) * (1.0 - pole), 3.0);
  return c;
}`;
const RED_GROUND = /* glsl */ `
const vec3 CLOUDS = vec3(0.98, 0.83, 0.66);
float high(vec3 d) { float n = many(d * 2.2 + 31.0), a = 1.0 - abs(2.0 * many(d * 3.7 + 5.0) - 1.0), b = 1.0 - abs(2.0 * many(d * 8.1 + 12.0) - 1.0); return n * 0.55 + 0.3 * a * a + 0.15 * b * b; }
float cloud(vec3 d) {
  float off = far(d, POLE), eye = smoothstep(0.02, 0.05, off), near = exp(-off * off / 0.14); vec3 q = wound(d, POLE, -2.6), axis = normalize(vec3(-0.35, 0.9, 0.2)); float lat = dot(q, axis), warp = many(q * 1.3 + 3.0);
  float c = fbm(vec3(q.x * 0.7, lat * 5.0, q.z * 0.7) + warp * 1.1) * 0.8 + 0.2 * many(q * 5.0 + vec3(0.0, lat * 9.0, 0.0) + warp * 2.0) + near * (arms(d, POLE, -2.0) - 0.4) * 0.22;
  return smoothstep(0.535, 0.72, c) * 0.9 * eye;
}
vec3 ground(vec3 d, out vec3 rough, out vec3 glint, out vec3 night) {
  float h = high(d), e = 0.004; vec3 axis = normalize(vec3(-0.35, 0.9, 0.2)); rough = -(vec3(high(d + vec3(e, 0.0, 0.0)), high(d + vec3(0.0, e, 0.0)), high(d + vec3(0.0, 0.0, e))) - h) * 17.0;
  float warp = many(d * 1.9 + 21.0), belt = 0.5 + 0.17 * sin(dot(d, axis) * 15.0 + warp * 7.0) + 0.5 * (fbm(d * 1.7 + 50.0 + warp) - 0.5) + 0.3 * (many(vec3(d.x * 3.0, dot(d, axis) * 26.0, d.z * 3.0) + warp) - 0.5), low = smoothstep(0.56, 0.44, h), vein = smoothstep(0.03, 0.0, abs(many(d * 4.3 + 77.0) - 0.5));
  vec3 c = mix(vec3(0.5, 0.11, 0.03), vec3(0.74, 0.27, 0.08), smoothstep(0.4, 0.58, belt)); c = mix(c, vec3(0.95, 0.64, 0.4), smoothstep(0.58, 0.7, belt)); c = mix(c, vec3(0.2, 0.07, 0.24), smoothstep(0.42, 0.33, belt) * 0.9);
  c = mix(c, vec3(0.2, 0.07, 0.24), low * 0.3) * (0.8 + 0.4 * many(d * 21.0 + 3.0)) * (1.0 - 0.25 * vein);
  glint = vec3(0.0); night = towns(d, smoothstep(0.62, 0.5, h), 40.0) * vec3(1.0, 0.95, 1.1);
  return c;
}`;
/** The thin bright air about a world, seen at its edge: how much of it a look goes through, by how near it comes to the ground. */
const RIM = (at, air, low) => /* glsl */ `
varying vec3 vAt;
${PARS}
${AIR}
void main() {
  vec3 d = normalize(vAt - cameraPosition), to = ${glsl(at)} - cameraPosition; float l = max(dot(to, d), 0.0); vec3 p = d * l - to; float h = max(length(p) - ${num(R)}, 0.0), sun = dot(normalize(p), uSunWay), day = smoothstep(-0.28, 0.3, sun);
  vec3 c = (${air} * (0.95 * exp(-h / 34.0) + 0.42 * exp(-h / 120.0) + 0.09 * exp(-h / 420.0)) + vec3(1.0, 0.95, 0.9) * 0.55 * exp(-h / 11.0)) * day + ${low} * exp(-h / 60.0) * exp(-sun * sun * 26.0) * 0.6;
  c += ${air} * 0.03 * exp(-h / 50.0);
  gl_FragColor = vec4(c * smoothstep(${num(R * 0.3)}, ${num(R * 0.2)}, h), 1.0);
  ${OUT}
}`;

const SKY = /* glsl */ `
varying vec3 vDir;
${PARS}
${STARS}
void main() {
  vec3 d = normalize(vDir), pole = normalize(vec3(0.62, -0.5, 0.35)); float w = many(d * 1.5 + 2.0), river = dot(d, pole) + 0.34 * (w - 0.5), milk = exp(-river * river * 9.0), fine = many(d * 4.0 + 1.5 * w), lane = smoothstep(0.48, 0.62, many(d * 3.1 + 25.0)) * exp(-river * river * 40.0);
  vec3 c = vec3(0.004, 0.008, 0.022) + vec3(0.01, 0.022, 0.06) * smoothstep(0.34, 0.72, w) + milk * smoothstep(0.3, 0.7, fine) * mix(vec3(0.08, 0.16, 0.38), vec3(0.42, 0.2, 0.34), smoothstep(0.42, 0.66, many(d * 2.1 + 40.0))) * 0.42;
  c *= 1.0 - 0.82 * lane; c += (stars(d, 38.0, 0.16, 1.0) * 1.3 + stars(d, 95.0, 0.15 + 0.3 * milk, 5.0) * 0.6 + stars(d, 190.0, 0.13 + 0.4 * milk, 11.0) * 0.3) * (1.0 - 0.8 * lane);
  float off = far_(d); c += vec3(1.0, 0.93, 0.8) * (14.0 * smoothstep(0.026, 0.021, off) + 0.9 * exp(-off / 0.035) + 0.16 * exp(-off / 0.16));
  gl_FragColor = vec4(c, 1.0);
}`.replace('void main', 'float far_(vec3 d) { return acos(clamp(dot(d, uSunWay), -1.0, 1.0)); }\nvoid main');

// ---- the rope: where a place lies in it is told by its height between the two grounds (0 the blue, 1 the red) and how far it is off the middle.
const ROPE = /* glsl */ `
varying vec2 vUv; uniform sampler2D uSeen; uniform mat4 uBack; uniform vec3 uEye; uniform vec4 uFlash[4];
${PARS}
${AIR}
const vec3 MID = ${glsl(MID)}, ACROSS = ${glsl(B)}, UPON = ${glsl(C)};
const float WIDE = 1250.0;
/** x: how deep within the rope's strands (0 none, 1 their middle), y: how high between the grounds. */
vec2 rope(vec3 p, out vec3 q) {
  vec3 h = p - MID; float l = dot(h, ALONG), x = dot(h, ACROSS), y = dot(h, UPON), r = length(vec2(x, y)), a = max(length(p - BLUE_AT) - ${num(R)}, 0.0), b = max(length(p - RED_AT) - ${num(R)}, 0.0), up = a / (a + b + 1.0), e = abs(2.0 * up - 1.0), wide = 180.0 + 130.0 * e * e + 820.0 * pow(max(e, 0.0), 9.0);
  float turn = l * 0.0042 + 1.5 * log(r / wide + 0.25) * smoothstep(0.55, 1.0, e) * sign(l) - uTime * 0.03, s = sin(turn), c = cos(turn); vec2 m = vec2(x * c - y * s, x * s + y * c) / wide; q = vec3(m * 2.2, l / 260.0);
  float loose = smoothstep(0.55, 0.78, 1.0 - up), in_ = -9.0, off = length(m), sheet = 1.0 - abs(off - 0.95) / 0.5 + 0.42 * sin(atan(m.y, m.x) * 2.0) - 0.3;
  for (int i = 0; i < 3; i++) { float t = float(i) * 2.0944; in_ = max(in_, 1.0 - length(m - 0.5 * vec2(cos(t), sin(t))) / 0.56); }
  in_ = max(mix(max(in_, 1.0 - off / 0.55), sheet, loose), 1.1 * exp(-up * 30.0) - off * 0.35);
  return vec2(in_ - 1.6 * smoothstep(WIDE * 0.55, WIDE * 0.97, r + 260.0 * (fbm(p / 420.0) - 0.5)), up);
}
float dense(vec3 p, float fine, out float up) {
  vec3 q; vec2 k = rope(p, q); up = k.y; if (k.x < -0.55) return 0.0;
  float n = fbm(vec3(q.xy * 1.15, q.z * 0.9 + uTime * 0.03)); if (fine > 0.5) n = n * 0.62 + 0.26 * fbm(vec3(q.xy * 3.3, q.z * 2.2) + 5.0) + 0.2 * fbm(p / 42.0) - 0.04 + 0.1 * (fbm(p / 13.0) - 0.5);
  return smoothstep(0.0, 0.42, k.x * 0.8 + (n - 0.5) * 2.9 - 0.06) * smoothstep(0.0, 0.012, up) * smoothstep(1.0, 0.988, up);
}
void main() {
  vec4 a = uBack * vec4(vUv * 2.0 - 1.0, 1.0, 1.0), b = uBack * vec4(vUv * 2.0 - 1.0, texture2D(uSeen, vUv).r * 2.0 - 1.0, 1.0);
  vec3 d = normalize(a.xyz / a.w - uEye), o = uEye - MID; float end = length(b.xyz / b.w - uEye), grain = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(0.0671, 0.00584))));
  // only the part of the look that is within a drum about the rope
  vec3 dx = d - ALONG * dot(d, ALONG), ox = o - ALONG * dot(o, ALONG); float aa = max(dot(dx, dx), 1e-5), bb = dot(dx, ox), cc = dot(ox, ox) - WIDE * WIDE, disc = bb * bb - aa * cc; vec3 c = vec3(0.0); float through = 1.0;
  if (disc > 0.0) {
    float s = sqrt(disc), from = max((-bb - s) / aa, 0.0), till = min((-bb + s) / aa, end), m = (till - from) / 110.0;
    if (till > from) for (int i = 0; i < 110; i++) {
      if (through < 0.01) break; float t = from + (float(i) + grain) * m, up; vec3 p = uEye + d * t; float k = dense(p, 1.0, up); if (k < 0.004) continue;
      float u1, u2, u3, s1 = dense(p + uSunWay * 38.0, 1.0, u1), s2 = dense(p + uSunWay * 95.0, 0.0, u2), s3 = dense(p + uSunWay * 190.0, 0.0, u3), sun = exp(-(s1 * 2.2 + s2 * 2.0 + s3 * 1.4)) * past(p, BLUE_AT);
      vec3 own = mix(mix(vec3(0.7, 0.9, 1.0), vec3(1.0, 0.95, 0.9), smoothstep(0.2, 0.55, up)), vec3(0.95, 0.64, 0.42), smoothstep(0.5, 0.95, up));
      vec3 lit = own * (vec3(1.15, 1.0, 0.82) * sun * (1.0 - 0.5 * exp(-k * 3.0)) + vec3(0.04, 0.12, 0.24) * (1.1 - up) + vec3(0.24, 0.08, 0.06) * (0.1 + up) + vec3(0.02, 0.03, 0.05));
      for (int j = 0; j < 4; j++) { vec3 g = p - uFlash[j].xyz; lit += vec3(0.16, 0.34, 1.0) * uFlash[j].w * (0.5 * exp(-dot(g, g) / 36000.0) + 0.9 * exp(-dot(g, g) / 3500.0)) * (1.25 - k); }
      float gone = 1.0 - exp(-k * m * 0.016); c += through * gone * lit; through *= 1.0 - gone;
    }
  }
  gl_FragColor = vec4(c / (1.0 + 0.4 * max(c.r, max(c.g, c.b))), through);
}`;

/** The sea drawn up: a tube from the water to within the ring, its skin running upward, torn to rags at its top. */
function column(uniforms) {
  const N = 120, M = 220, at = [], index = [];
  for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { at.push(i / N, j / M, 0); if (i < N && j < M) { const k = j * (N + 1) + i; index.push(k, k + 1, k + N + 1, k + 1, k + N + 2, k + N + 1); } }
  const g = new THREE.BufferGeometry(); g.setIndex(index); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  const tube = /* glsl */ `
vec3 tube(float turn, float u) {
  float rise = -60.0 + u * ${num(GAP * 1.02)}, wide = 78.0 + 50.0 * (1.0 - u) + 300.0 * exp(-u * 15.0), a = turn * 6.28318 + u * 3.2 - uTime * 0.05; vec3 way = ${glsl(B)} * cos(a) + ${glsl(C)} * sin(a);
  float n = textureLod(uNoise, vec3(way.xy * 0.22, u * 0.5 - uTime * 0.012) + way.z * 0.1, 0.0).g - 0.5; vec3 bow = (${glsl(B)} * sin(u * 5.0 + uTime * 0.05) + ${glsl(C)} * cos(u * 4.0)) * 26.0 * u * (1.2 - u);
  return ${glsl(MID.clone().addScaledVector(A, -GAP))} + ALONG * rise + bow + way * wide * (1.0 + 1.5 * n);
}`;
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms, side: THREE.DoubleSide,
    vertexShader: `varying vec3 vAt, vFace; varying vec2 vOn; uniform float uTime;\nprecision highp sampler3D; uniform sampler3D uNoise;\n#define ALONG ${glsl(A)}\n${tube}\nvoid main() { vOn = position.xy; vAt = tube(position.x, position.y); vFace = normalize(cross(tube(position.x + 0.004, position.y) - vAt, tube(position.x, position.y + 0.004) - vAt)); gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }`,
    fragmentShader: /* glsl */ `
varying vec3 vAt, vFace; varying vec2 vOn;
${PARS}
${AIR}
float run(vec2 o) { float a = o.x * 6.28318; vec2 w = vec2(cos(a), sin(a)); return fbm(vec3(w * 2.6, o.y * 2.6 - uTime * 0.05 + o.x * 0.0)) * 0.5 + 0.33 * fbm(vec3(w * 7.5, o.y * 5.0 - uTime * 0.11) + 4.0) + 0.17 * fbm(vec3(w * 17.0, o.y * 11.0 - uTime * 0.2)); }
void main() {
  float n = run(vOn), rag = smoothstep(0.62, 1.0, vOn.y); if (n < 0.3 + 0.36 * rag) discard;
  vec3 f = normalize(vFace), to = normalize(cameraPosition - vAt), t = normalize(cross(f, ALONG)); if (dot(f, to) < 0.0) f = -f; t = normalize(cross(f, ALONG));
  f = normalize(f + t * (run(vOn + vec2(0.006, 0.0)) - n) * 9.0 - ALONG * (run(vOn + vec2(0.0, 0.006)) - n) * 5.0);
  float foam = smoothstep(0.47, 0.66, n + 0.2 * exp(-vOn.y * 22.0) + 0.1 * vOn.y), rim = pow(1.0 - clamp(abs(dot(f, to)), 0.0, 1.0), 4.0), sun = max(dot(f, uSunWay), 0.0), wrap = max(0.5 + 0.5 * dot(f, uSunWay), 0.0);
  vec3 c = mix(vec3(0.03, 0.24, 0.3), vec3(0.72, 0.84, 0.86), foam), lit = lightOn(c, sun * 0.42, f) + c * vec3(0.3, 0.6, 0.66) * wrap * wrap * 0.7;
  lit += textureCube(uSky, reflect(-to, f)).rgb * rim + vec3(0.5, 0.72, 0.8) * rim * 0.35 + vec3(1.0, 0.94, 0.84) * pow(max(dot(f, normalize(to + uSunWay)), 0.0), 70.0) * 0.9 * (1.0 - foam);
  gl_FragColor = vec4(held(hazed(lit, vAt)), 1.0);
  ${OUT}
}` }));
  mesh.frustumCulled = false;
  return mesh;
}

// ---- the ring, in its own ways: y the way through it, each part set down at an angle round it, z outward.
const RING = 540, COLLAR = 262, CONE = new THREE.ConeGeometry(1, 1, 12).toNonIndexed(), DOME = new THREE.SphereGeometry(1, 18, 8, 0, 6.28319, 0, 1.5708).toNonIndexed(), PRISM = new THREE.CylinderGeometry(1, 1, 1, 3, 1).toNonIndexed(), BELL = new THREE.CylinderGeometry(0.55, 1, 1, 20, 1, true).toNonIndexed();
const stretch = (x, y, z, w, h, d, turn = 0) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(turn, 0, 0)), V(w, h, d));
function station(b, r) {
  const lamps = [], burners = [], berths = [], round = (n, at, fn, from = 0) => { for (let i = 0; i < n; i++) { const a = from + (i / n) * 6.28319; b.at(Math.sin(a) * at, 0, Math.cos(a) * at, a); fn(i, (x, y, z) => V(Math.sin(a) * (at + z) + Math.cos(a) * x, y, Math.cos(a) * (at + z) - Math.sin(a) * x), a); } };
  const cone = (x, y, z, w, h, color, down = false) => b.part(CONE, stretch(x, y + (down ? -h : h) / 2, z, w, h, w, down ? 3.14159 : 0), color), dome = (x, y, z, w, h, color, down = false) => b.part(DOME, stretch(x, y, z, w, h, w, down ? 3.14159 : 0), color);
  // the great ring: a hall all the way round, its roof of green copper above and below, ribs and pinnacles, lit lancets in two rows
  const N = 108, w = (6.28319 * (RING + 30)) / N;
  round(N, RING, (i) => {
    b.box([0, 0, 0], [w, 84, 46], IVORY).box([0, 0, 0], [w, 20, 54], PALE).box([0, 0, 27.5], [w, 3, 2], GOLD).box([0, 0, -27.5], [w, 3, 2], GOLD);
    for (const e of [-1, 1]) { b.box([0, e * 43, 0], [w, 5, 56], GOLD).box([0, e * 48, 0], [w, 6, 50], PALE); b.part(BOXY, stretch(0, e * 60, 13, w, 4, 36, e * 0.72), COPPER).part(BOXY, stretch(0, e * 60, -13, w, 4, 36, -e * 0.72), COPPER).box([0, e * 72, 0], [w, 4, 5], GOLD).box([0, e * 56, 0], [w, 12, 30], IRON); }
    for (const z of [-23.6, 23.6]) for (const e of [-1, 1]) for (const x of [-10.5, -3.5, 3.5, 10.5]) { const on = r.next() < 0.86 ? 0.95 : 0.14; b.box([x, e * 24, z], [3, 17, 1.2], WARM, on).box([x, e * 24 + 9.6, z], [1.8, 2.6, 1.2], WARM, on).box([x + 3.5, e * 24, z * 1.02], [1, 24, 2], PALE); }
    b.box([w / 2, 0, 26], [4, 92, 13], PALE).box([w / 2, 0, -26], [4, 92, 11], PALE); for (const e of [-1, 1]) { b.box([w / 2, e * 52, 28], [5, 12, 9], IVORY); cone(w / 2, e * 57, 28, 3.6, 20, GOLD, e < 0); }
  });
  // twelve towers on it, every third the greatest: drums, galleries, a copper dome, a lantern and its spire, above and below
  round(12, RING, (i, out) => {
    const great = i % 3 === 0, s = great ? 1.5 : 1;
    b.drum([0, 0, 0], 38 * s, 104, IVORY); for (let k = 0; k < 14; k++) { const a = k * 0.4488; for (const y of [-34, -12, 12, 34]) b.box([Math.sin(a) * 38 * s, y, Math.cos(a) * 38 * s], [4, 12, 4], WARM, 0.95); b.box([Math.sin(a + 0.22) * 38.5 * s, 0, Math.cos(a + 0.22) * 38.5 * s], [4, 112, 4], PALE); }
    for (const e of [-1, 1]) {
      const d = e < 0; let y = 52; const up = (h) => { y += h; return e * (y - h / 2); };
      b.drum([0, up(8), 0], 42 * s, 8, GOLD).drum([0, up(34 * s), 0], 29 * s, 34 * s, IVORY); for (let k = 0; k < 12; k++) { const a = k * 0.5236; b.box([Math.sin(a) * 29 * s, e * (y - 17 * s), Math.cos(a) * 29 * s], [4 * s, 20 * s, 4 * s], WARM, 0.95); cone(Math.sin(a) * 38 * s, e * 60, Math.cos(a) * 38 * s, 3, 18, GOLD, d); }
      b.drum([0, up(6), 0], 33 * s, 6, GOLD); dome(0, e * y, 0, 29 * s, 32 * s, COPPER, d); y += 30 * s; b.drum([0, up(20 * s), 0], 9 * s, 20 * s, COOL, 0.9); for (let k = 0; k < 6; k++) b.box([Math.sin(k * 1.0472) * 10 * s, e * (y - 10 * s), Math.cos(k * 1.0472) * 10 * s], [2, 22 * s, 2], GOLD);
      lamps.push([out(0, e * (y - 10 * s), 0), 60 * s, COOL]); dome(0, e * y, 0, 12 * s, 12 * s, COPPER, d); cone(0, e * (y + 8 * s), 0, 4 * s, 74 * s, GOLD, d); lamps.push([out(0, e * (y + 84 * s), 0), 34, RED_LAMP]);
    }
  });
  // the collar about the rope: iron and gold, a band of blue light on its inner side, and blades that guide the cloud
  const M = 72, cw = (6.28319 * (COLLAR + 14)) / M;
  round(M, COLLAR, (i) => { b.box([0, 0, 0], [cw, 46, 22], STEEL).box([0, 24, 0], [cw, 4, 28], GOLD).box([0, -24, 0], [cw, 4, 28], GOLD).box([0, 0, -11.6], [cw, 8, 1.4], COOL, 1.1).box([0, 0, 11.6], [cw, 5, 1.4], i % 3 ? WARM : IRON, i % 3 ? 0.9 : 0); if (i % 3 === 0) { b.box([0, 0, 0], [6, 62, 32], PALE); for (const e of [-1, 1]) b.part(BOXY, stretch(0, e * 42, -14, 3, 64, 22, e * 0.34), GOLD); } });
  // twelve bridges between the two, each on a long arch
  round(12, 0, (i, out) => {
    const from = COLLAR + 12, to = RING - 30, n = 12; b.box([0, 4, (from + to) / 2], [16, 5, to - from], IVORY).box([0, 7.5, (from + to) / 2], [18, 2, to - from], GOLD); b.truss([0, -7, from], [0, -7, to], 11, 16, STEEL, 0.9);
    for (let k = 0; k < n; k++) { const at = (q) => [0, -12 - 44 * (2 * q - 1) ** 2, from + (to - from) * q], u = k / n, v = (k + 1) / n; for (const x of [-6, 6]) b.beam([x, ...at(u).slice(1)], [x, ...at(v).slice(1)], 2.8, PALE, { square: true }).beam([x, ...at(v).slice(1)], [x, 2, at(v)[2]], 1.2, PALE, { square: true }); for (const x of [-9, 9]) b.box([x, 10, from + (to - from) * (u + 0.04)], [1.6, 1.8, 1.6], WARM, 1); }
  });
  // six engines at the ring's foot, between the towers, each in its cradle, burning against the pull
  round(6, RING, (i, out) => {
    b.drum([0, -96, 0], 27, 60, IVORY).drum([0, -70, 0], 31, 8, GOLD).drum([0, -122, 0], 31, 8, IRON); for (let k = 0; k < 8; k++) { const a = k * 0.7854; b.beam([Math.sin(a) * 46, -50, Math.cos(a) * 30], [Math.sin(a) * 28, -124, Math.cos(a) * 28], 3, STEEL); b.box([Math.sin(a + 0.39) * 27.5, -96, Math.cos(a + 0.39) * 27.5], [5, 34, 5], COPPER); }
    b.part(BELL, stretch(0, -152, 0, 44, 56, 44), IRON).rim([0, -180, 0], 44, GOLD).drum([0, -140, 0], 23, 3, COOL, 1.6); burners.push({ root: out(0, -150, 0), way: V(0, -1, 0), long: 430, wide: 40, strength: 1 }); lamps.push([out(0, -176, 0), 230, 0x4f9cff]);
  }, 0.2618);
  // ten docks along the rim: a pier on girders, a crane, lamps down both edges, a berth on either hand
  round(12, RING, (i, out, a) => {
    const from = 26, long = 250, mid = from + long / 2; b.box([0, -20, mid], [34, 7, long], PALE).box([0, -24.5, mid], [24, 4, long], IRON).box([0, -16, mid], [38, 1.6, long], GOLD); b.truss([0, -38, from], [0, -32, from + long], 20, 14, STEEL, 1.3);
    b.drum([0, -14, from + long], 27, 26, IVORY).drum([0, 1, from + long], 30, 4, GOLD); dome(0, 3, from + long, 24, 20, COPPER); cone(0, 20, from + long, 3, 40, GOLD); lamps.push([out(0, 64, from + long), 40, RED_LAMP]);
    for (let k = 0; k < 12; k++) for (const x of [-18, 18]) b.ball([x, -12, from + 10 + k * 20], 1.7, WARM, 1.1); for (let k = 0; k < 9; k++) b.box([r.range(-10, 10), -11, from + 20 + k * 22], [r.range(6, 13), r.range(6, 15), r.range(7, 14)], r.pick([COPPER, GOLD, STEEL, 0x8a4a2c, PALE]));
    for (const z of [80, 190]) { b.truss([0, -14, from + z], [0, 42, from + z], 8, 7, GOLD, 0.9).truss([-46, 42, from + z], [46, 42, from + z], 6, 11, GOLD, 0.8); for (const x of [-42, 42]) b.beam([x, 40, from + z], [x, 2, from + z], 0.7, IRON); }
    for (const x of [-1, 1]) { for (const z of [60, 130, 200]) b.beam([x * 16, -20, from + z], [x * 36, -20, from + z], 3.4, STEEL).box([x * 38, -20, from + z], [5, 14, 12], GOLD); if (r.next() < 0.72) berths.push([a, x, RING + mid]); }
  }, 0.2618 * 0.5 + 0.13);
  return { lamps, burners, berths };
}
const BOXY = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();

/** Engines' fire: each a few soft blades from `root` along `way`, white at the mouth and blue beyond. */
function flames(list, uniforms) {
  const at = [], way = [], on = [], index = [], N = 16;
  for (const { root, way: to, long, wide, strength } of list) for (let i = 0; i <= N; i++) {
    const u = i / N, p = root.clone().addScaledVector(to, long * u); for (const e of [-1, 1]) { at.push(p.x, p.y, p.z); way.push(to.x, to.y, to.z); on.push(e * wide, u, e, strength); }
    if (i) { const k = at.length / 3 - 4; index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setIndex(index); for (const [name, l, n] of [['position', at, 3], ['aWay', way, 3], ['aOn', on, 4]]) g.setAttribute(name, new THREE.Float32BufferAttribute(l, n));
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute vec3 aWay; attribute vec4 aOn; varying vec4 vOn; void main() { vOn = aOn; vec3 p = (modelMatrix * vec4(position, 1.0)).xyz, to = p - cameraPosition; float big = length(modelMatrix[0].xyz); gl_Position = projectionMatrix * viewMatrix * vec4(p + normalize(cross(mat3(modelMatrix) * aWay, to) + 1e-4) * aOn.x * big, 1.0); }',
    fragmentShader: `varying vec4 vOn;\n${PARS}\nvoid main() { float u = vOn.y, x = vOn.z, thin = mix(1.0, 0.25, u), q = x / thin, n = fbm(vec3(x * 2.0, u * 3.0 - uTime * 3.0, vOn.x * 0.01)); float body = exp(-q * q * 4.0), core = exp(-q * q * 26.0) * exp(-u * 5.0), a = body * exp(-u * 3.4) * smoothstep(1.0, 0.7, u) * (0.6 + 0.8 * n); gl_FragColor = vec4((vec3(0.1, 0.38, 1.0) * a * 1.3 + vec3(0.7, 0.9, 1.0) * core * 1.5) * vOn.w * smoothstep(1.0, 0.8, abs(x)), 1.0);\n${OUT} }` }));
  mesh.frustumCulled = false; mesh.renderOrder = 51;
  return mesh;
}

/** A bolt from `a` to `b`, broken smaller and smaller, and its branches: lines for `strands`. */
function bolt(a, b, wide, r, out = []) {
  let points = [a, b]; for (let k = 0; k < 5; k++) { const next = [points[0]]; for (let i = 1; i < points.length; i++) { const p = points[i - 1], q = points[i], l = p.distanceTo(q) * 0.2; next.push(p.clone().lerp(q, 0.5).add(V(r.range(-l, l), r.range(-l, l), r.range(-l, l))), q); } points = next; }
  out.push({ points, wide, color: 0xcfe2ff, strength: 1.5 }, { points, wide: wide * 5, color: 0x5f8fff, strength: 0.22 });
  if (wide > 1.2) for (let i = 0; i < 4; i++) { const p = points[Math.floor(r.range(5, points.length - 6))], l = a.distanceTo(b) * r.range(0.2, 0.42); bolt(p, p.clone().addScaledVector(b.clone().sub(a).normalize(), l * 0.6).add(V(r.range(-l, l), r.range(-l, l), r.range(-l, l)).multiplyScalar(0.6)), wide * 0.45, r, out); }
  return out;
}

/** Where a lane runs: from high over one world (`from` -1 the blue, 1 the red) round to the docks, `u` 0 to 1. */
function laneOf(side, turn, far) {
  const out = V().addScaledVector(B, Math.cos(turn)).addScaledVector(C, Math.sin(turn));
  return new THREE.CatmullRomCurve3([MID.clone().addScaledVector(A, side * (GAP + 330)).addScaledVector(out, far * 1.7), MID.clone().addScaledVector(A, side * GAP * 0.72).addScaledVector(out, far * 1.25), MID.clone().addScaledVector(A, side * GAP * 0.4).addScaledVector(out, far), MID.clone().addScaledVector(A, side * 210).addScaledVector(out, 900), MID.clone().addScaledVector(out, 860)]);
}

export function createTwins() {
  const r = createRng(31).fork('draft twins'), object = new THREE.Group(), sun = sunPicture(SUN, MID, 900), sky = paintedSky(SKY, { uSunWay: { value: SUN } });
  const uniforms = { uNoise, uSky: { value: sky.texture }, uSunWay: { value: SUN }, uTime: { value: 0 }, uFlash: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) }, ...sun.uniforms };
  const blueAir = 'vec3(0.2, 0.52, 1.0)', redAir = 'vec3(0.95, 0.52, 0.34)', ball = new THREE.SphereGeometry(R, 320, 200), AWAY = A.clone().negate();
  const world = (at, ground, to, shine, air) => { const m = new THREE.Mesh(ball, new THREE.ShaderMaterial({ uniforms, vertexShader: STAND, fragmentShader: WORLD(ground, at, to, shine, air) })); m.position.copy(at); m.frustumCulled = false; return m; };
  const rim = (at, air, low) => { const m = new THREE.Mesh(new THREE.SphereGeometry(R * 1.3, 96, 64), new THREE.ShaderMaterial({ uniforms, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: STAND, fragmentShader: RIM(at, air, low) })); m.position.copy(at); m.frustumCulled = false; m.renderOrder = 1; return m; };
  const worlds = [world(BLUE, BLUE_GROUND, A, '1.0', blueAir), world(RED, RED_GROUND, AWAY, '1.01', redAir)], rims = [rim(BLUE, blueAir, 'vec3(1.0, 0.45, 0.16)'), rim(RED, redAir, 'vec3(0.8, 0.25, 0.5)')];

  const set = new THREE.Matrix4().makeBasis(RING_X, RING_UP, RING_Z).setPosition(MID), paint = builtPaint(AIR, uniforms, null, {
    stain: 'c = mix(c, c * vec3(0.6, 0.66, 0.62), smoothstep(0.52, 0.7, streak * 0.6 + wear * 0.5) * 0.5);',
    size: 0.3, lamps: `vec3 lampOn(vec3 at, vec3 f) { vec3 h = at - ${glsl(MID)}; float y = dot(h, ${glsl(RING_UP)}), off = length(h - ${glsl(RING_UP)} * y); return vec3(0.12, 0.4, 1.0) * (max(-dot(f, ${glsl(RING_UP)}), 0.0) * 0.9 * exp(-max(off - ${num(RING)}, 0.0) / 120.0) + 0.5 * exp(-abs(off - ${num(COLLAR)}) / 40.0)) + vec3(0.9, 0.5, 0.2) * 0.1 * exp(-abs(off - ${num(RING)}) / 60.0); }` });
  const b = builder(), { lamps, burners, berths } = station(b, r);

  // freighters, at the docks and on their way
  const made = [['tanker', hullPalette()], ['train', tenderPalette()], ['train', hullPalette()]].map(([kind, palette], i) => { const own = builder(); own.at(0, 0, 0).ship(buildShipMesh(planShip(createRng(3 + i), 'freighter', null, null, 1, kind), { ...palette }), palette, 1); const m = own.mesh(paint), g = m.geometry; g.computeBoundingBox(); const s = g.boundingBox.getSize(V()), k = 165 / s.z; g.translate(...g.boundingBox.getCenter(V()).negate().toArray()).scale(k, k, k); return m; });
  const ships = [], fleet = (place, size) => { const m = new THREE.Group(), hull = made[ships.length % made.length].clone(); m.add(hull); place(m); m.scale.setScalar(size); ships.push(hull); object.add(m); return m; };
  for (const [a, x, out] of berths) fleet((m) => { m.applyMatrix4(new THREE.Matrix4().multiplyMatrices(set, new THREE.Matrix4().makeRotationY(a).setPosition(Math.sin(a) * out + Math.cos(a) * x * 66, -18, Math.cos(a) * out - Math.sin(a) * x * 66))); }, 1);
  const lanes = [], burning = [], look = new THREE.Matrix4(); for (const [side, turn, far] of [[-1, 2.5, 980], [-1, 3.7, 1150], [1, 2.9, 1050], [1, 4.2, 950], [-1, 5.4, 1200], [1, 0.9, 1100]]) { const lane = laneOf(side, turn, far); for (let i = 0; i < 3; i++) { const m = fleet(() => {}, 1), fire = flames([-12, 12].map((x) => ({ root: V(x, 0, 78), way: V(0, 0, 1), long: 210, wide: 12, strength: 1 })), uniforms); m.add(fire); lanes.push({ m, lane, from: (i + 0.5 * r.next()) / 3, home: i % 2 > 0 }); } }

  const built = b.mesh(paint); built.applyMatrix4(set);
  const water = column(uniforms), solids = [...worlds, built, water];
  const gas = gasWalk({ side: 2, uniforms, walk: ROPE, bake: 'void main() { gl_FragColor = vec4(0.0); }' });
  // lightning: four places in the rope, a bolt by each
  const spots = [[-620, 1.1], [-60, 4.4], [430, 2.3], [800, 5.3]].map(([l, a]) => MID.clone().addScaledVector(A, l).addScaledVector(B, Math.cos(a) * 170).addScaledVector(C, Math.sin(a) * 170)), bolts = spots.map((p, i) => { const way = V().addScaledVector(A, 210).addScaledVector(B, r.range(-120, 120)).addScaledVector(C, r.range(-120, 120)), m = strands(bolt(p.clone().sub(way), p.clone().add(way), 2.6, r), uniforms); m.renderOrder = 51; return m; });
  object.add(sky.mesh, ...rims, ...solids, ...bolts, flames(burners.map((o) => ({ ...o, root: o.root.applyMatrix4(set), way: o.way.transformDirection(set) })), uniforms), glows(lamps.map(([p, s, c]) => [p.applyMatrix4(set), s, c])), gas.mesh);
  const at = V(), on = V();
  return {
    object, sun: SUN,
    bake(renderer) { sky.bake(renderer); gas.bake(renderer); object.updateMatrixWorld(true); sun.draw(renderer, [built]); },
    update(time, camera, renderer) {
      uniforms.uTime.value = time;
      for (const { m, lane, from, home } of lanes) { const u = (from + time * 0.006) % 1, k = home ? 1 - u : u; lane.getPointAt(k, at); lane.getPointAt(Math.min(1, Math.max(0, k + (home ? -0.01 : 0.01))), on); if (on.distanceTo(at) > 1) m.quaternion.setFromRotationMatrix(look.lookAt(at, on, C)); m.position.copy(at); m.scale.setScalar(Math.max(0.001, ease(0, 0.06, k) * ease(1, 0.95, k))); }
      spots.forEach((p, i) => { const beat = time * 1.7 + i * 0.61, k = Math.floor(beat), live = hash(k, i * 7 + 2) > 0.3 ? Math.exp(-2 * (beat - k)) * (0.7 + 0.3 * Math.sin(beat * 90)) : 0; uniforms.uFlash.value[i].set(p.x, p.y, p.z, live * 2.4); bolts[i].visible = live > 0.25; });
      object.updateMatrixWorld(true);
      gas.update(camera, renderer, solids);
    },
  };
}
