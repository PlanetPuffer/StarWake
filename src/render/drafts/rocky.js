// Draft: the rocky planet. Sharp high land in coloured bands of ore under a thin violet sky with two moons; on the floor of a
// wide crater a listening post: white dishes in ranks, all turned to one star, and one vast dish hung in a crater of its own.
import * as THREE from 'three';
import { createRng } from '../../core/rng.js';
import { DROPSHIP_PAINTS } from '../../gen/palettes.js';
import { planLander } from '../../gen/shipplan.js';
import { uNoise } from '../roguenoise.js';
import { buildShipMesh } from '../ships.js';
import { OUT, PARS, SHADOW_TWO, builder, builtPaint, paintedSky, sunPicture } from './kit.js';
import { V, ease, folds, groundOf, groundPicture, hash, noise, pool, reliefOf } from './shapes.js';

const glsl = (v) => `vec3(${v.toArray().map((n) => n.toFixed(5)).join(',')})`;
const SUN = V(0.82, 0.44, 0.1).normalize(), WIDE = 1900, WHITE = 0xe4e2da, PALE = 0xbfc0bc, STEEL = 0x7d848d, DARK = 0x343a43, RED = 0xb8432a, WARM = 0xffb45a, COOL = 0xa8dcff;
/** The star they all listen to. */
const HEARD = V(0.56, 0.5, 0.66).normalize(), AZIMUTH = Math.atan2(HEARD.x, HEARD.z), TIP = Math.acos(HEARD.y);
/** The vast dish: its middle, the way it faces, its half width and depth. */
const MID = V(30, 92, -640), FACE = V(0.1, 0.95, 0.3).normalize(), R = 320, DEEP = 88;
const planeAt = (x, z) => MID.y - (FACE.x * (x - MID.x) + FACE.z * (z - MID.z)) / FACE.y;
/** The ranks: [x, z, size], along the line `turn`, none on the avenue to the vast dish nor about it. */
const TURN = 0.3, RANKS = [];
for (let j = -5; j <= 5; j++) for (let i = -8; i <= 8; i++) {
  const u = (i + (j % 2 ? 0.5 : 0)) * 112, v = j * 128, x = u * Math.cos(TURN) - v * Math.sin(TURN) - 30, z = u * Math.sin(TURN) + v * Math.cos(TURN) + 130;
  if (Math.abs(x + 40 - (z + 300) * 0.06) > 88 && Math.hypot(x - MID.x, z - MID.z) > 540 && Math.hypot(x, z + 60) < 800) RANKS.push([x, z, 1, i, j]);
}
const HOUSE = [-292, -388], ROADS = [[[-40, 520], [-52, -230]], [[-52, -230], [-210, -330]], [[-40, 180], [-620, 20]], [[-40, 180], [620, 380]], [[-44, 60], [560, 240]], [[-36, 330], [-560, 170]]];

const ridge = (x, z) => 1 - Math.abs(2 * noise(x, z) - 1);
/** Sharp high land, 0 to about 1. */
function crags(x, z) {
  const wx = x + 300 * (folds(x * 0.0011 + 2, z * 0.0011) - 0.5), wz = z + 300 * (folds(x * 0.0011, z * 0.0011 + 9) - 0.5);
  let h = 0, by = 1, a = 0.52, k = 0.00125;
  for (let i = 0; i < 5; i++) { const s = ridge(wx * k + i * 7.3, wz * k + i * 3.1) ** 2; h += a * s * by; by = Math.min(1, 0.25 + s * 1.3); a *= 0.52; k *= 2.17; }
  return h;
}
/** The ground: the wide crater's floor and its wall in ledges, the high land past it, and the small crater that holds the vast dish. */
function heightAt(x, z) {
  const d = Math.hypot(x, z + 60), a = Math.atan2(z + 60, x), r = d * (1 + 0.26 * (folds(Math.cos(a) * 1.9 + 5, Math.sin(a) * 1.9 + 9) - 0.5));
  const up = ease(880, 1260, r), lump = folds(x * 0.006 + 3, z * 0.006);
  let h = up * (70 + 880 * crags(x, z)) * (0.72 + 0.5 * ease(1200, 2600, d)) + ease(2400, 6000, d) * 900 * crags(x * 0.35 + 900, z * 0.35);
  const s = h / 62 + 1.3 * (lump - 0.5), k = Math.floor(s); h += 0.34 * up * ((k + ease(0.22, 0.72, s - k)) - s) * 62;
  h += (1 - up) * (16 * (lump - 0.45) * ease(0, 200, d) + 5 * (folds(x * 0.021, z * 0.021) - 0.5));
  const q = Math.hypot(x - MID.x, (z - MID.z) * 1.03), plane = planeAt(x, z);
  if (q < R * 2.1) {
    const lip = plane + 10 + 26 * (folds(x * 0.012 + 8, z * 0.012) - 0.4) * ease(R * 1.02, R * 1.25, q), bowl = plane - DEEP * Math.sqrt(Math.max(0, 1 - (q / (R * 1.03)) ** 2)) - 12;
    const near = q < R * 1.03 ? bowl : plane - 12 + (lip - plane + 12) * ease(R * 1.03, R * 1.1, q);
    h += (near - h) * ease(R * 2.1, R * 1.16, q + 40 * (lump - 0.5));
  }
  const [hx, hz] = HOUSE, e = ease(96, 52, Math.hypot(x - hx, z - hz)); h += (planeAt(hx, hz) + 14 - h) * e;
  return h - (x * x + z * z) / 60000;
}

const SKYWARD = /* glsl */ `
varying vec3 vDir;
${PARS}
float many(vec3 p) { return fbm(p) * 0.78 + 0.16 * fbm(p * 5.3 + 3.0) + 0.06 * fbm(p * 21.0 + 1.0); }
vec3 stars(vec3 d, float size, float share, float seed) { vec3 p = d * size, i = floor(p), o = vec3(n3(i + seed), n3(i.zxy + seed + 9.0), n3(i.yzx + seed + 21.0)); float w = n3(i.yxz + seed + 33.0), q = length(cross(normalize(i + 0.2 + 0.6 * o), d)) * size; return step(1.0 - share, w) * smoothstep(0.1, 0.0, q) * (0.35 + 4.0 * pow(max(o.x, 0.0), 4.0)) * mix(vec3(0.7, 0.82, 1.0), vec3(1.0, 0.82, 0.62), o.y); }
vec3 moon(vec3 c, vec3 air, vec3 d, vec3 to, float r, vec3 dark, vec3 pale, float seed) {
  float off = length(d - to) / r; if (off > 1.0) return c;
  vec3 n = normalize((d - to) / r - to * sqrt(max(1.0 - off * off, 0.0))); float m = many(n * 1.9 + seed), pits = many(n * 6.0 + seed), day = max(dot(n, ${glsl(SUN)}) + 0.1 * (pits - 0.5), 0.0);
  return mix(c, air + mix(dark, pale, smoothstep(0.35, 0.62, m * 0.7 + pits * 0.35)) * pow(max(day, 0.0), 0.7) * (0.6 + 0.7 * pits), smoothstep(1.0, 0.985, off));
}
void main() {
  vec3 d = normalize(vDir), sun = ${glsl(SUN)}; float up = max(d.y, 0.0), s = max(dot(d, sun), 0.0);
  vec3 c = mix(vec3(0.27, 0.2, 0.42), vec3(0.055, 0.06, 0.22), smoothstep(0.0, 0.28, up)); c = mix(c, vec3(0.012, 0.014, 0.06), smoothstep(0.18, 0.95, up));
  c += vec3(0.36, 0.2, 0.2) * exp(-up * 9.0) * (0.25 + 0.75 * s * s);
  float thin = smoothstep(0.05, 0.6, up); vec3 pole = normalize(vec3(0.75, 0.42, -0.6)); float river = dot(d, pole) + 0.1 * (many(d * 3.0) - 0.5), milk = exp(-river * river * 16.0);
  c += milk * thin * (0.15 + 1.5 * many(d * 4.0)) * mix(vec3(0.05, 0.05, 0.13), vec3(0.12, 0.06, 0.12), many(d * 2.0 + 7.0)) * (1.0 - 0.8 * smoothstep(0.46, 0.64, many(d * 6.0 + 4.0)));
  vec3 air = c;
  c += (stars(d, 46.0, 0.16, 1.0) * 0.8 + stars(d, 110.0, 0.14 + 0.25 * milk, 5.0) * 0.4 + stars(d, 210.0, 0.1 + 0.3 * milk, 11.0) * 0.2) * smoothstep(0.02, 0.4, up);
  // ice cloud, high and thin, drawn out along the wind
  vec2 on = d.xz / (up + 0.16); on = mat2(0.9, 0.44, -0.44, 0.9) * on; float w = many(vec3(on * vec2(0.5, 2.1), 2.0)), w2 = many(vec3(on * vec2(1.3, 6.5) + w * 2.0, 6.0));
  c = mix(c, vec3(0.62, 0.54, 0.74) + vec3(0.3, 0.2, 0.1) * s, smoothstep(0.5, 0.78, w * 0.62 + w2 * 0.45) * smoothstep(0.0, 0.16, up) * 0.28);
  c = moon(c, air, d, normalize(vec3(-0.4, 0.235, -0.85)), 0.1, vec3(0.3, 0.26, 0.3), vec3(0.72, 0.66, 0.62), 3.0);
  c = moon(c, air, d, normalize(vec3(0.36, 0.3, -0.88)), 0.05, vec3(0.3, 0.16, 0.1), vec3(0.66, 0.42, 0.28), 9.0);
  // the star they listen to, and the two shells it has thrown off
  vec3 to = ${glsl(HEARD)}, side = normalize(cross(to, vec3(0.3, 1.0, 0.1))), over = cross(side, to); vec2 q = vec2(dot(d, side), dot(d, over)); float l = length(q), ahead = step(0.0, dot(d, to)), lumps = many(d * 9.0);
  float shell = exp(-pow(max(abs(l - 0.095 - 0.03 * (lumps - 0.5)) / 0.013, 0.0), 2.0)) + 0.5 * exp(-pow(max(abs(l - 0.16 - 0.06 * (lumps - 0.5)) / 0.03, 0.0), 2.0));
  c += ahead * (vec3(0.16, 0.5, 0.62) * shell * (0.3 + 1.1 * many(d * 22.0)) * 0.8 + vec3(0.1, 0.12, 0.3) * exp(-l * l * 60.0) + vec3(0.7, 0.86, 1.0) * (6.0 * smoothstep(0.0075, 0.003, l) + 0.02 / (1.0 + 9000.0 * l * l) * 20.0 + 0.9 * exp(-abs(q.x) * 1100.0) * exp(-abs(q.y) * 26.0) + 0.9 * exp(-abs(q.y) * 1100.0) * exp(-abs(q.x) * 26.0)));
  c += vec3(1.0, 0.9, 0.8) * (0.12 * pow(max(s, 0.0), 14.0) + 0.4 * pow(max(s, 0.0), 300.0) + 8.0 * smoothstep(0.9996, 0.9998, s));
  gl_FragColor = vec4(c, 1.0);
}`;
const AIR = /* glsl */ `
vec3 hazed(vec3 lit, vec3 at) {
  vec3 d = at - cameraPosition; float l = length(d), s = max(dot(d / max(l, 0.001), uSunWay), 0.0);
  return mix(lit, mix(vec3(0.17, 0.145, 0.33), vec3(0.55, 0.36, 0.4), 0.06 + 0.94 * s * s), (1.0 - exp(-l / 6400.0)) * mix(1.0, 0.66, smoothstep(0.0, 900.0, at.y)));
}
vec3 lightOn(vec3 c, float sun, vec3 f) { return c * (vec3(2.15, 1.72, 1.24) * pow(max(sun, 0.0), 0.95) + vec3(0.13, 0.135, 0.31) * (0.12 + 0.88 * pow(max(0.5 + 0.5 * dot(f, vec3(-0.62, 0.66, 0.42)), 0.0), 1.6)) + vec3(0.1, 0.07, 0.06) * (0.5 - 0.5 * f.y)); }`;
const LAMPS = /* glsl */ `
uniform sampler2D uLamps;
vec3 lampOn(vec3 at, vec3 f) { vec3 l = texture2D(uLamps, at.xz / 2000.0 + 0.5).rgb; return l * l * 1.1; }`;
const ORE = /* glsl */ `
vec3 ore(vec3 at) {
  float warp = fbm(at * vec3(0.0016, 0.0009, 0.0016) + 2.0), h = at.y + 210.0 * (warp - 0.5) + 0.11 * at.x - 0.07 * at.z + 26.0 * (fbm(at * 0.011) - 0.5) + 7.0 * (fbm(at * 0.09) - 0.5), rich = fbm(at * vec3(0.0034, 0.0012, 0.0034) + 7.0);
  float a = n3(vec3(h * 0.017, 1.0, 4.0)), b = n3(vec3(h * 0.034, 6.0, 2.0)), e = n3(vec3(h * 0.19, 3.0, 9.0)), g = n3(vec3(h * 0.8, 8.0, 1.0)), worn = fbm(at * 0.045 + 3.0);
  vec3 k = mix(vec3(0.115, 0.092, 0.105), vec3(0.265, 0.205, 0.185), smoothstep(0.25, 0.75, a * 0.7 + e * 0.3 + 0.3 * (worn - 0.5)));
  k = mix(k, vec3(0.34, 0.1, 0.045), smoothstep(0.57, 0.64, b + 0.2 * (worn - 0.5)) * smoothstep(0.4, 0.56, rich) * 0.9); k = mix(k, vec3(0.5, 0.3, 0.1), smoothstep(0.66, 0.72, n3(vec3(h * 0.041, 2.0, 7.0))) * smoothstep(0.42, 0.56, rich) * 0.85);
  k = mix(k, vec3(0.095, 0.15, 0.225), smoothstep(0.38, 0.3, n3(vec3(h * 0.027, 5.0, 3.0))) * smoothstep(0.5, 0.4, rich) * 0.9);
  return k * (0.62 + 0.36 * e + 0.2 * g) * (0.7 + 0.6 * worn);
}`;
const LAND = (rock) => /* glsl */ `
varying vec3 vAt, vFace;
uniform sampler2D uRelief, uScree, uMarks;
${PARS}
${SHADOW_TWO}
${AIR}
${LAMPS}
${ORE}
void main() {
  float l = distance(vAt, cameraPosition), mid = fbm(vAt * 0.021), fine = fbm(vAt * 0.33); vec2 p = vAt.xz, on = p / ${(WIDE * 2).toFixed(1)} + 0.5; vec3 f = normalize(vFace), g = f;
  ${rock ? '' : 'vec2 r = texture2D(uRelief, on).xy; f = normalize(mix(f, vec3(r.x, sqrt(max(1.0 - dot(r, r), 0.0)), r.y), smoothstep(0.5, 0.48, max(abs(on.x - 0.5), abs(on.y - 0.5)))));'}
  float flat_ = smoothstep(0.72, 0.93, f.y + 0.12 * (mid - 0.5)), floor_ = flat_ * smoothstep(60.0, 20.0, vAt.y);
  // on what stands steep: cracks down it and the layers' own edges
  vec3 side = vec3(fbm(vec3(vAt.xz * 0.11, vAt.y * 0.02)), fbm(vec3(vAt.xz * 0.02, vAt.y * 0.34)), fbm(vec3(vAt.zx * 0.11, vAt.y * 0.02 + 5.0))) - 0.48, close = vec3(fbm(vAt * 0.6), fbm(vAt * vec3(0.3, 1.9, 0.3) + 4.0), fbm(vAt.zxy * 0.6 + 9.0)) - 0.48;
  f = normalize(f + (1.0 - flat_) * (side * vec3(2.4, 2.0, 2.4) + close * 1.5 * smoothstep(900.0, 150.0, l)));
  // on the level: scree, laid at three sizes
  vec4 a = texture2D(uScree, p / 420.0), b = texture2D(uScree, mat2(0.8, 0.6, -0.6, 0.8) * p / 117.0 + 0.3), e = texture2D(uScree, mat2(0.28, -0.96, 0.96, 0.28) * p / 27.0);
  float strewn = 0.25 + 0.75 * smoothstep(0.42, 0.6, fbm(vec3(p * 0.012, 3.0)));
  vec2 bump = (a.xy - 0.5) * 0.8 + (b.xy - 0.5) * mat2(0.8, 0.6, -0.6, 0.8) * 1.1 * strewn + (e.xy - 0.5) * mat2(0.28, -0.96, 0.96, 0.28) * 0.9 * smoothstep(700.0, 120.0, l); f = normalize(f + flat_ * vec3(bump.x, 0.0, bump.y));
  vec3 band = ore(vAt), c = band;
  vec3 dust = mix(vec3(0.17, 0.13, 0.125), vec3(0.29, 0.175, 0.1), smoothstep(0.35, 0.62, fbm(vec3(p * 0.0031, 1.0)))); dust = mix(dust, vec3(0.115, 0.13, 0.18), smoothstep(0.5, 0.66, fbm(vec3(p * 0.0042 + 9.0, 4.0))) * 0.8);
  c = mix(c, dust * (0.66 + 0.5 * (a.b - 0.3) + 0.6 * b.b * strewn + 0.35 * e.b), flat_ * 0.86);
  c *= 0.84 + 0.4 * (mid - 0.45) + 0.4 * (fine - 0.45);
  // lichen where it is level, or faces away from the sun
  float grown = smoothstep(0.53, 0.63, fbm(vAt * 0.0085 + 11.0) * 0.72 + fbm(vAt * 0.09 + 2.0) * 0.36) * smoothstep(0.3, 0.75, f.y + 0.25) * smoothstep(0.35, 0.55, fbm(vAt * 0.7));
  c = mix(c, vec3(0.27, 0.36, 0.19) * (0.7 + 0.6 * fine), grown * ${rock ? '0.75' : '0.7'});
  ${rock ? '' : 'vec3 m = texture2D(uMarks, p / 2000.0 + 0.5).rgb; c = mix(c, vec3(0.27, 0.245, 0.235) * (0.85 + 0.3 * fine), m.g * 0.85); c *= 1.0 - 0.6 * m.r;'}
  float sun = max(dot(f, uSunWay), 0.0) * smoothstep(-0.02, 0.1, dot(g, uSunWay)); if (sun > 0.0) sun *= sunAt(vAt + g * 1.6);
  gl_FragColor = vec4(held(hazed(lightOn(c, sun, f) + c * lampOn(vAt, f), vAt)), 1.0);
  ${OUT}
}`;
const STAND = 'varying vec3 vAt, vFace; void main() { mat4 m = modelMatrix;\n#ifdef USE_INSTANCING\nm = m * instanceMatrix;\n#endif\nvAt = (m * vec4(position, 1.0)).xyz; vFace = normalize(mat3(m) * normal); gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }';
// A dish's skin, both sides of it: panels in rings, white within, ribbed grey behind. `aOn`: how far out (0 to 1), round (0 to 1), metres across.
const SKIN = (rings, round, soiled) => /* glsl */ `
varying vec3 vAt, vFace, vOn;
${PARS}
${SHADOW_TWO}
${AIR}
${LAMPS}
void main() {
  vec3 eye = normalize(cameraPosition - vAt), f = normalize(vFace); float front = step(0.0, dot(f, eye)); f *= front * 2.0 - 1.0; vec3 whole = f;
  float ring = vOn.x * ${rings.toFixed(1)}, n = ${round.toFixed(1)} * (vOn.x > 0.5 ? 1.0 : vOn.x > 0.25 ? 0.5 : 0.25), turn = vOn.y * n + 0.5 * mod(floor(ring), 2.0); vec2 cell = vec2(ring, turn), w = vec2(fwidth(ring), fwidth(ring) * n / max(vOn.x * ${(rings * 6.283).toFixed(3)}, 0.5)) * 1.1, line = abs(fract(cell) - 0.5);
  float seam = max(smoothstep(0.5 - w.x - 0.03, 0.5, line.x), smoothstep(0.5 - w.y - 0.03, 0.5, line.y)) * smoothstep(0.5, 0.1, max(w.x, w.y)), plate = n3(vec3(floor(cell), 5.0 + floor(n)));
  f = normalize(f + ${soiled > 0.5 ? '0.16' : '0.05'} * (vec3(n3(vec3(floor(cell), 11.0)), n3(vec3(floor(cell), 17.0)), n3(vec3(floor(cell), 23.0))) - 0.5));
  float wear = fbm(vAt * 0.05 + 3.0), fine = fbm(vAt * 0.5);
  vec3 c = vec3(0.56, 0.555, 0.55) * (0.78 + 0.32 * plate); c = mix(c, vec3(0.5, 0.42, 0.36), smoothstep(0.5, 0.72, wear * 0.75 + fine * 0.3) * ${soiled.toFixed(2)}); c = mix(c, vec3(0.44, 0.27, 0.17), step(0.93, plate) * ${soiled.toFixed(2)});
  c = mix(vec3(0.34, 0.35, 0.38) * (0.8 + 0.3 * plate), c, front); c *= 1.0 - 0.5 * seam; c = mix(c, vec3(0.62, 0.2, 0.12), smoothstep(0.965, 0.97, vOn.x) * ${soiled > 0.5 ? '0.0' : '0.9'});
  float sun = max(dot(f, uSunWay), 0.0); if (sun > 0.0) sun *= sunAt(vAt + whole * 1.3);
  c *= mix(1.0, 0.62 + 0.38 * vOn.x * vOn.x, front); vec3 lit = lightOn(c, sun, f) + c * front * vec3(0.1, 0.09, 0.12) + c * vec3(0.26, 0.22, 0.2) * front * pow(max(dot(reflect(-eye, f), uSunWay), 0.0), 9.0) * step(0.001, sun);
  gl_FragColor = vec4(held(hazed(lit + c * lampOn(vAt, f) * (1.0 - front * 0.6), vAt)), 1.0);
  ${OUT}
}`;
const SKIN_STAND = STAND.replace('varying vec3 vAt, vFace;', 'attribute vec3 aOn; varying vec3 vAt, vFace, vOn;').replace('void main() {', 'void main() { vOn = aOn;');

/** A dish's skin `half` wide, its rim `deep` above its middle (at the origin), facing up: a parabola, or part of a ball. */
function skin(half, deep, rows, columns, ball = false) {
  const g = new THREE.BufferGeometry(), position = [], on = [], index = [], big = (half * half + deep * deep) / (2 * deep);
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= columns; j++) { const t = i / rows, a = (j / columns) * Math.PI * 2, r = t * half; position.push(Math.cos(a) * r, ball ? big - Math.sqrt(big * big - r * r) : deep * t * t, Math.sin(a) * r); on.push(t, j / columns, half); }
  for (let i = 0; i < rows; i++) for (let j = 0; j < columns; j++) { const a = i * (columns + 1) + j, b = a + columns + 1; index.push(a, a + 1, b, b, a + 1, b + 1); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('aOn', new THREE.Float32BufferAttribute(on, 3)); g.setIndex(index); g.computeVertexNormals();
  return g;
}
const ring = (n, r, each, from = 0) => { for (let i = 0; i < n; i++) { const a = from + (i / n) * Math.PI * 2; each(Math.cos(a) * r, Math.sin(a) * r, a, i); } };
const AXLE = 37, HALF = 31, CUP = 9.5;

/** What one dish of the ranks stands on and carries, its foot at the origin; `fine` the near ones. */
function stand(b, fine) {
  b.at(0, 0, 0, AZIMUTH).drum([0, 0, 0], 17, 5, PALE).drum([0, 2.8, 0], 13.4, 0.9, DARK).rim([0, 3.4, 0], 12.6, STEEL);
  ring(4, 12, (x, z) => b.beam([x, 3, z], [x * 0.42, 20, z * 0.42], 0.95, WHITE, { square: true }), Math.PI / 4);
  ring(4, 12, (x, z, a) => { const c = Math.cos(a + Math.PI / 2), s = Math.sin(a + Math.PI / 2); b.beam([x, 3.4, z], [c * 12 * 0.72, 11, s * 12 * 0.72], 0.4, STEEL).beam([c * 12, 3.4, s * 12], [x * 0.72, 11, z * 0.72], 0.4, STEEL); }, Math.PI / 4);
  b.drum([0, 20.8, 0], 7.6, 3, STEEL).drum([0, 23, 0], 6.4, 2, WHITE).box([0, 26.5, -1], [13, 6, 9], WHITE).box([0, 27, 3.6], [8, 1.6, 0.4], WARM, 0.9);
  for (const e of [-1, 1]) b.beam([e * 6.4, 25, 0], [e * 9.4, AXLE, 0], 2.7, WHITE, { square: true }).drum([e * 9.4, AXLE, 0], 2.4, 2.4, RED);
  b.box([14.4, 5.4, 0], [3.4, 5.5, 5], WHITE).box([16.2, 6, 0], [0.3, 1.3, 3], WARM, 0.9);
  // what turns: a hub, ribs out under the skin with three hoops, the weight behind, the legs to the small mirror
  const tipped = b.at(0, AXLE, 0, AZIMUTH, TIP), foot = 4.2, under = (r) => foot + CUP * (r / HALF) ** 2 - 0.5, n = fine ? 20 : 10;
  tipped.drum([0, 1.4, 0], 8.6, 5, STEEL).beam([-9.4, 0, 0], [9.4, 0, 0], 1.5, STEEL).box([0, -5.5, 0], [9, 6, 6.5], RED).box([0, -2, 0], [5, 4, 4], STEEL);
  ring(n, 1, (c, s) => { b.beam([c * 8, 2.6, s * 8], [c * (HALF - 1), under(HALF - 1), s * (HALF - 1)], 0.5, PALE, { square: true }).beam([c * 7.5, -0.8, s * 7.5], [c * 22, under(22) - 0.6, s * 22], 0.42, PALE, { square: true }); if (fine) b.beam([c * 15, under(15), s * 15], [c * 15, under(15) - 3.6, s * 15], 0.34, STEEL); });
  for (const r of fine ? [15, 22, HALF - 0.4] : [HALF - 0.4]) ring(fine ? 28 : 18, r, (x, z, a) => { const c = a + (Math.PI * 2) / (fine ? 28 : 18); b.beam([x, under(r), z], [Math.cos(c) * r, under(r), Math.sin(c) * r], r > 30 ? 0.55 : 0.36, r > 30 ? RED : STEEL, { square: true }); });
  ring(4, 21, (x, z) => b.beam([x, under(21) + 0.6, z], [x * 0.11, 30, z * 0.11], 0.4, WHITE), Math.PI / 4);
  b.drum([0, 30.5, 0], 3.4, 1.4, WHITE).drum([0, 32.2, 0], 1.7, 3, STEEL).ball([0, 34.2, 0], 0.75, 0xff5a3a, 1).drum([0, 8, 0], 2, 8, PALE).drum([0, 12.4, 0], 2.5, 1, DARK);
}

/** The vast dish's works: its rim and walk, three masts, the cables, what hangs over the middle. */
function vast(b, lights) {
  const turn = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), FACE), put = (x, y, z) => V(x, y, z).applyQuaternion(turn).add(MID), P = (v) => v.toArray(), line = (a, c, r, color, o) => b.beam(P(a), P(c), r, color, o);
  b.at(0, 0, 0);
  const N = 96, on = (i, r, y) => put(Math.cos((i / N) * Math.PI * 2) * r, y, Math.sin((i / N) * Math.PI * 2) * r);
  for (let i = 0; i < N; i++) {
    line(on(i, R + 1, 0), on(i + 1, R + 1, 0), 2.4, WHITE, { square: true }); line(on(i, R + 11, -1), on(i + 1, R + 11, -1), 1.4, STEEL, { square: true }); line(on(i, R + 6, 0.4), on(i + 1, R + 6, 0.4), 4.5, DARK, { square: true });
    line(on(i, R + 11, 3.4), on(i + 1, R + 11, 3.4), 0.28, PALE); line(on(i, R + 11, -1), on(i, R + 11, 3.4), 0.28, PALE); line(on(i, R + 1, -1), on(i, R + 11, -2), 0.9, STEEL, { square: true });
    const foot = on(i, R + 11, -1); if (i % 2 === 0) b.beam(P(foot), [foot.x, heightAt(foot.x, foot.z) - 3, foot.z], 1.3, PALE, { square: true });
    if (i % 4 === 0) { const l = on(i, R + 11, 6); line(on(i, R + 11, 0), l, 0.4, STEEL); b.ball(P(l), 1.5, WARM, 1); lights.push([l.x, l.z, 30]); }
  }
  // what hangs: a three-cornered lattice, the curved track under it, the closed horn it carries, its small house
  const H = 196, hub = put(0, H, 0), corner = [0, 1, 2].map((k) => { const a = k * 2.0944 + 0.92; return put(Math.cos(a) * 84, H, Math.sin(a) * 84); }), low = [0, 1, 2].map((k) => { const a = k * 2.0944 + 0.92; return put(Math.cos(a) * 62, H - 24, Math.sin(a) * 62); });
  for (let k = 0; k < 3; k++) { b.truss(P(corner[k]), P(corner[(k + 1) % 3]), 10, 9, RED, 1).truss(P(corner[k]), P(hub), 8, 5, DARK, 0.8); line(corner[k], low[k], 0.9, WHITE, { square: true }); line(low[k], low[(k + 1) % 3], 0.9, WHITE, { square: true }); line(corner[k], low[(k + 1) % 3], 0.6, PALE); line(corner[(k + 1) % 3], low[k], 0.6, PALE); b.ball(P(corner[k].clone().addScaledVector(FACE, 9)), 2.6, 0xff5a3a, 1); }
  const track = (t) => put(Math.sin(t) * 92, H - 12 - Math.cos(t) * 50, 0); for (let i = 0; i < 16; i++) { const t = (i / 16) * 2.5 - 1.25; b.truss(P(track(t)), P(track(t + 2.5 / 16)), 8, 2, DARK, 0.9); } for (const t of [-1.2, -0.5, 0.5, 1.2]) line(track(t), put(Math.sin(t) * 62, H - 1, 0), 1.3, WHITE, { square: true });
  const horn = track(0.42); b.ball(P(horn.clone().addScaledVector(FACE, -19)), 23, 0xc07a2c).drum(P(horn.clone().addScaledVector(FACE, -3)), 12, 12, PALE).ball(P(horn.clone().addScaledVector(FACE, -42)), 5, COOL, 0.9);
  const other = track(-0.6); b.beam(P(other), P(other.clone().addScaledVector(FACE, -40)), 3.4, WHITE).beam(P(other.clone().addScaledVector(FACE, -40)), P(other.clone().addScaledVector(FACE, -60)), 1.5, STEEL);
  b.box(P(hub.clone().addScaledVector(FACE, 7)), [28, 12, 20], WHITE).box(P(hub.clone().addScaledVector(FACE, 7.5)), [28.5, 3, 16], WARM, 0.85).box(P(hub.clone().addScaledVector(FACE, 7.5)), [24, 3, 20.5], WARM, 0.85).beam(P(hub), P(hub.clone().addScaledVector(FACE, 38)), 0.6, STEEL).ball(P(hub.clone().addScaledVector(FACE, 38)), 1.4, 0xff5a3a, 1);
  // three masts on the ground outside, each four legs drawing together, its cables in to a corner and back to the rock
  for (let k = 0; k < 3; k++) {
    const a = k * 2.0944 + 0.92, out = put(Math.cos(a) * (R + 78), 0, Math.sin(a) * (R + 78)), x = out.x, z = out.z, y = heightAt(x, z), top = put(Math.cos(a) * (R + 70), H + 52, Math.sin(a) * (R + 70)), T = V(x, top.y, z);
    b.at(x, y, z, -a).box([0, 2, 0], [40, 9, 40], PALE).at(0, 0, 0);
    for (const [p, q] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) for (let i = 0; i < 10; i++) { const w = (t) => 16 - 11.5 * t ** 0.8, t = i / 10, u = (i + 1) / 10, at = (s, t) => [x + s[0] * w(t), y + 5 + (T.y - y - 5) * t, z + s[1] * w(t)], s = [p, q], nxt = p === q ? [p, -q] : [-p, q]; b.beam(at(s, t), at(s, u), 1.7, i % 3 === 2 ? RED : WHITE, { square: true }).beam(at(s, u), at(nxt, u), 0.8, WHITE, { square: true }).beam(at(s, t), at(nxt, u), 0.6, PALE).beam(at(nxt, t), at(s, u), 0.6, PALE); }
    b.at(x, T.y, z, -a).box([0, 2, 0], [14, 5, 14], STEEL).box([0, 5.5, 0], [17, 1.2, 17], WHITE).at(0, 0, 0).beam([x, T.y, z], [x, T.y + 26, z], 0.6, STEEL).ball([x, T.y + 27, z], 1.8, 0xff5a3a, 1);
    const sag = (p, q, r, drop) => { let was = p; for (let i = 1; i <= 12; i++) { const t = i / 12, now = p.clone().lerp(q, t); now.y -= drop * 4 * t * (1 - t); line(was, now, r, DARK); was = now; } };
    const side = V(-Math.sin(a), 0, Math.cos(a)); for (const e of [-1.5, -0.5, 0.5, 1.5]) sag(T.clone().addScaledVector(side, e * 4).add(V(0, 4, 0)), corner[k].clone().addScaledVector(side, e * 2.4), 0.95, 9);
    for (const e of [-1, 1]) { const back = V(x + Math.cos(a + e * 0.28) * 190, 0, z + Math.sin(a + e * 0.28) * 190); back.y = heightAt(back.x, back.z); for (const o of [-2, 2]) sag(T.clone().addScaledVector(side, e * 4 + o).add(V(0, 4, 0)), back.clone().addScaledVector(side, o), 0.55, 5); b.at(...P(back), -a).box([0, 0, 0], [16, 12, 16], PALE).at(0, 0, 0); }
    lights.push([x, z, 60]);
  }
}

/** The house on the vast dish's rim: three floors stepped back, all glass toward the dish, a tower, a pad with a lander. */
function house(b, lights) {
  const [x, z] = HOUSE, y = heightAt(x, z), yaw = Math.atan2(MID.x - x, MID.z - z);
  const floor = (u, v, w, wide, high, deep, glow = WARM) => { b.box([u, v, w], [wide, high, deep], WHITE); for (const e of [-1, 1]) { b.box([u, v + 0.3, w + (e * deep) / 2], [wide * 0.93, high * 0.44, 0.8], glow, 0.85).box([u + (e * wide) / 2, v + 0.3, w], [0.8, high * 0.44, deep * 0.9], glow, 0.85); for (let i = -6; i <= 6; i++) b.box([u + (i * wide * 0.93) / 13, v, w + (e * deep) / 2], [0.55, high * 0.6, 1.5], WHITE); for (let i = -3; i <= 3; i++) b.box([u + (e * wide) / 2, v, w + (i * deep) / 7.5], [1.5, high * 0.6, 0.55], WHITE); } b.box([u, v + high / 2 + 0.5, w], [wide + 5, 1.2, deep + 5], STEEL); };
  b.at(x, y, z, yaw).box([0, 1, 0], [84, 8, 50], PALE).box([0, 4, 0], [88, 1, 54], DARK); floor(0, 10, 1, 74, 11, 38); floor(-10, 21.5, 3, 48, 9, 28); floor(-18, 31.5, 2, 26, 8, 20, COOL);
  b.drum([-18, 37.5, 2], 8, 3, RED).ball([-18, 39, 2], 7.4, WHITE).beam([20, 8, 18], [20, 11, 52], 2.2, STEEL, { square: true }).beam([2, 8, 18], [2, 11, 52], 2.2, STEEL, { square: true }); floor(11, 16, 46, 32, 8, 20, COOL);
  for (const [u, w, r] of [[26, -8, 5], [33, 6, 3.4]]) b.drum([u, 18, w], 1.2, 5, STEEL).drum([u, 21, w], r, 1, WHITE).ball([u, 21.6, w], r * 0.86, WHITE, 0, 0.5); for (let i = 0; i < 7; i++) b.box([-30 + i * 5, 17.4, -13], [3.4, 2.2, 5], i % 3 ? PALE : RED);
  b.truss([34, 4, -20], [34, 82, -20], 6, 12, WHITE, 0.5).ball([34, 85, -20], 1.3, 0xff5a3a, 1).drum([34, 66, -20], 5, 1.2, RED); for (const [u, w] of [[-38, 26], [-34, 18], [-26, 30]]) b.beam([u, 15, -12], [u, w + 14, -12], 0.35, STEEL);
  for (const u of [-38, -20, 38]) b.beam([u, 4, 27], [u, 13, 27], 0.35, STEEL).ball([u, 13.6, 27], 1, WARM, 1);
  lights.push([x, z, 110], [x + Math.sin(yaw) * 30, z + Math.cos(yaw) * 30, 60]);
}

/** Stones for the ground's own paint: a spire of jointed blocks (1 high, its foot at 0), `slim` its width, and a boulder (1 in radius). */
function spire(seed, slim, fine) {
  const g = new THREE.CylinderGeometry(1, 1, 1, fine ? 40 : 20, fine ? 52 : 26, true).translate(0, 0.5, 0), p = g.attributes.position, cut = [0]; while (cut.at(-1) < 1) cut.push(cut.at(-1) + 0.05 + 0.13 * hash(cut.length, seed));
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i)), c = Math.cos(a), s = Math.sin(a), bed = y + 0.03 * (noise(c * 1.3 + 4 + seed, s * 1.3 + 4) - 0.5) * 2; let k = 0; while (cut[k + 1] < bed) k++;
    let out = 1.25; for (let j = 0; j < 7; j++) { const t = j * 0.898 + 0.5 * hash(j, seed) + 0.5 * (hash(k, j + seed) - 0.5), q = c * Math.cos(t) + s * Math.sin(t); if (q > 0.2) out = Math.min(out, (0.66 + 0.34 * hash(j + 3, seed) + 0.3 * (hash(k + 5, j + seed * 2) - 0.5)) / q); }
    const edge = Math.min(bed - cut[k], cut[k + 1] - bed), w = (slim * (1 - 0.5 * y ** 1.4) + 0.3 * Math.max(0, 1 - y / 0.3) ** 2) * out * (0.84 + 0.16 * ease(0, 0.012, edge)) * (0.9 + 0.3 * (folds(c * 3 + 7 + seed, s * 3 + y * 9) - 0.5)) * (y > 0.99 ? 0.3 : 1), lean = 0.12 * (noise(y * 1.7 + seed, 3) - 0.5) * y;
    p.setXYZ(i, c * w + lean, y * 1.02 - 0.02, s * w - lean);
  }
  g.computeVertexNormals();
  return g;
}
function boulder(seed, detail) {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, v = V();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); let k = 0.62 + 0.62 * folds(v.x * 1.1 + 5 + seed, v.z * 1.1 + v.y * 0.9 + 5); for (let j = 0; j < 7; j++) { const n = V(hash(j, seed) - 0.5, hash(seed, j) - 0.5, hash(j + 9, seed) - 0.5).normalize(), q = v.dot(n); if (q > 0.55) k = Math.min(k, 0.66 / q); } p.setXYZ(i, v.x * k, v.y * k, v.z * k); }
  g.computeVertexNormals();
  return g;
}
/** A tile of broken stone: red and green its slopes, blue how bright. */
function scree(r, side = 1024) {
  const high = new Float32Array(side * side), pale = new Float32Array(side * side), data = new Uint8Array(side * side * 4);
  for (let k = 0; k < 15000; k++) {
    const size = 2 + 5 * r.next() ** 2 + 30 * r.next() ** 14, cx = Math.floor(r.next() * side), cy = Math.floor(r.next() * side), lean = [r.next() - 0.5, r.next() - 0.5], shade = r.next(), cuts = Array.from({ length: 6 }, (_, i) => { const a = i * 1.047 + r.next() * 0.9; return [Math.cos(a), Math.sin(a), 0.6 + 0.4 * r.next()]; }), m = Math.ceil(size);
    for (let j = -m; j <= m; j++) for (let i = -m; i <= m; i++) {
      let t = 0; for (const [c, s, w] of cuts) t = Math.max(t, (i * c + j * s) / (size * w)); if (t > 1) continue;
      const q = ((cy + j + side) % side) * side + ((cx + i + side) % side), h = size * (0.5 * Math.min(1, (1 - t) * 2.4) + 0.5 * (lean[0] * i + lean[1] * j) / size) + 0.5; if (h > high[q]) { high[q] = h; pale[q] = 0.35 + 0.65 * shade; }
    }
  }
  for (let j = 0; j < side; j++) for (let i = 0; i < side; i++) { const q = j * side + i, at = (a, b) => high[((b + side) % side) * side + ((a + side) % side)], x = at(i - 1, j) - at(i + 1, j), z = at(i, j - 1) - at(i, j + 1), l = Math.hypot(x, 2.4, z), k = q * 4; data[k] = 127.5 + 127.5 * (x / l); data[k + 1] = 127.5 + 127.5 * (z / l); data[k + 2] = 255 * pale[q]; data[k + 3] = 255; }
  return Object.assign(new THREE.DataTexture(data, side, side), { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: 8, needsUpdate: true });
}

export function createRocky() {
  const r = createRng(13).fork('draft rocky'), object = new THREE.Group(), lights = [], sky = paintedSky(SKYWARD, {}, '', 2048), near = sunPicture(SUN, V(0, 60, -120), 900), wide = sunPicture(SUN, V(0, 250, -500), 3000, 'Wide');
  const b = builder(), m = new THREE.Matrix4(), whole = new THREE.Quaternion();
  vast(b, lights); house(b, lights);
  const path = ROADS.map(([a, c]) => { const all = []; for (let i = 0; i <= 40; i++) { const t = i / 40; all.push([a[0] + (c[0] - a[0]) * t + 12 * Math.sin(t * 9 + a[1]) * Math.sin(t * Math.PI), a[1] + (c[1] - a[1]) * t]); } return all; });
  for (const line of path) line.forEach(([x, z], i) => { if (i % 3 || RANKS.some(([u, w]) => Math.hypot(u - x - 13, w - z) < 24)) return; const y = heightAt(x + 13, z); b.at(x + 13, y, z).beam([0, -1, 0], [0, 13, 0], 0.4, STEEL).beam([0, 13, 0], [-5, 14, 0], 0.3, STEEL).box([-5, 13.7, 0], [3, 0.6, 1.4], WARM, 1).at(0, 0, 0); lights.push([x + 6, z, 42]); });
  for (const [x, z] of RANKS) lights.push([x + 14 * Math.cos(AZIMUTH), z - 14 * Math.sin(AZIMUTH), 34]);
  // the cables' covered ways, from dish to dish along each rank
  for (const [x, z, , i, j] of RANKS) { const next = RANKS.find((o) => o[3] === i + 1 && o[4] === j); if (!next) continue; for (let k = 0; k < 6; k++) { const at = (t) => { const u = x + (next[0] - x) * t, w = z + (next[1] - z) * t; return [u, heightAt(u, w) + 0.9, w]; }; b.beam(at(k / 6), at((k + 1) / 6), 3, k % 2 ? PALE : STEEL, { square: true }); } }
  // a lander on its pad by the avenue, and two carts
  const [px, pz] = [-175, -215], py = heightAt(px, pz) + 2, lander = buildShipMesh(planLander(createRng(3), 'compact'), { ...DROPSHIP_PAINTS.compact }, { ground: true });
  b.at(px, py, pz).drum([0, -2, 0], 34, 5, PALE).drum([0, 0.7, 0], 31, 0.5, DARK).rim([0, 0.9, 0], 24, WARM); ring(12, 32.5, (x, z) => b.ball([x, 1.4, z], 0.8, COOL, 1)); b.at(px, py + 9, pz, 0.7).ship(lander, DROPSHIP_PAINTS.compact, 1, 1); lights.push([px, pz, 80]);

  const lamps = groundPicture(1024, 1000, (ctx) => { for (const [x, z, w] of lights) pool(ctx, x, z, w, [255, 190, 110], 0.85); });
  const marks = groundPicture(4096, 1000, (ctx) => {
    ctx.lineCap = ctx.lineJoin = 'round'; for (const [w, color] of [[17, 'rgba(0,90,0,0.5)'], [12, 'rgb(0,255,0)']]) for (const line of path) { ctx.strokeStyle = color; ctx.lineWidth = w; ctx.beginPath(); line.forEach(([x, z]) => ctx.lineTo(x, z)); ctx.stroke(); }
    for (const [x, z] of RANKS) { ctx.fillStyle = 'rgba(0,220,0,0.6)'; ctx.beginPath(); ctx.arc(x, z, 25, 0, 7); ctx.fill(); }
    ctx.globalCompositeOperation = 'lighter'; for (const line of path) for (const e of [-3, 3]) { ctx.strokeStyle = 'rgba(150,0,0,0.7)'; ctx.lineWidth = 1.6; ctx.beginPath(); line.forEach(([x, z]) => ctx.lineTo(x + e, z + e * 0.3)); ctx.stroke(); }
  });
  const uniforms = { uNoise, uSky: { value: sky.texture }, uSunWay: { value: SUN }, uTime: { value: 0 }, ...near.uniforms, ...wide.uniforms, uLamps: { value: lamps }, uMarks: { value: marks }, uRelief: { value: reliefOf(heightAt, 1024, WIDE) }, uScree: { value: scree(r) } };
  const land = new THREE.Mesh(groundOf(heightAt, 468, 1900, 9500, 8), new THREE.ShaderMaterial({ uniforms, vertexShader: STAND, fragmentShader: LAND(false) })), stone = new THREE.ShaderMaterial({ uniforms, vertexShader: STAND, fragmentShader: LAND(true) });

  // spires along the crater's edge and past it, some with a stone left balanced on top; boulders under the walls and among the ranks
  const tall = [0, 1, 2, 3, 4, 5, 6, 7].map(() => []), round = [0, 1, 2, 3].map(() => []), add = (list, x, y, z, sx, sy, yaw, tilt = 0) => list.push(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, yaw, tilt * 0.6)), V(sx, sy, sx)));
  const column = (x, z, h, capped) => { const k = Math.floor(hash(x, z) * 4), w = h * (0.8 + 0.35 * hash(z, x)), y = heightAt(x, z) - 6; add(tall[Math.hypot(x, z) > 1000 ? k + 4 : k], x, y, z, w, h, hash(x, 3) * 6); if (capped) { const s = h * (0.1 + 0.05 * hash(x, 8)); add(round[k % 3], x, y + h + s * 0.62, z, s * 1.15, s * 1.05, hash(z, 5) * 6, 0.16); } };
  for (const [x, z, h, capped] of [[-400, 250, 190, 1], [-455, 205, 120, 0], [-360, 300, 84, 1], [560, -260, 210, 1], [610, -330, 150, 0], [520, -330, 110, 1], [-640, -260, 230, 0], [-590, -330, 160, 1], [-700, -200, 130, 1], [330, 620, 170, 1], [390, 660, 110, 0], [-300, 680, 200, 1], [-380, 720, 130, 1]]) column(x, z, h, capped);
  for (let i = 0; i < 130; i++) { const a = r.next() * 6.283, d = 860 + 1500 * r.next() ** 1.5, x = Math.cos(a) * d, z = Math.sin(a) * d - 60; if (Math.hypot(x - MID.x, z - MID.z) > 560) column(x, z, r.range(60, 210) * (d > 1400 ? 1.3 : 1), r.next() > 0.6); }
  for (let i = 0; i < 900; i++) { const a = r.next() * 6.283, d = i < 260 ? 180 + 620 * r.next() : 700 + 800 * r.next(), x = Math.cos(a) * d, z = Math.sin(a) * d - 60, s = (1.4 + 20 * r.next() ** 6) * (d > 800 ? 1.4 : 1); if (RANKS.some(([u, w]) => Math.hypot(u - x, w - z) < 24 + s) || path.some((l) => l.some(([u, w]) => Math.hypot(u - x, w - z) < 15 + s)) || Math.hypot(x - MID.x, z - MID.z) < R + 20 || Math.hypot(x - px, z - pz) < 45) continue; add(round[s > 7 ? i % 3 : 3], x, heightAt(x, z) + s * 0.1, z, s, s * r.range(0.6, 1), a * 7, r.range(-0.4, 0.4)); }
  const many = (shape, paint, list) => { const mesh = new THREE.InstancedMesh(shape, paint, list.length); list.forEach((o, i) => mesh.setMatrixAt(i, o)); return mesh; };
  const stones = [...tall.map((l, k) => many(spire((k % 4) + 1, 0.085 + 0.022 * (k % 4), k < 4), stone, l)), ...round.map((l, k) => many(boulder(k + 1, k < 3 ? 5 : 2), stone, l))];

  const paint = builtPaint(AIR, uniforms, [0.3, 0.24, 0.2], { lamps: LAMPS, shadow: SHADOW_TWO, stain: 'c = mix(c, c * vec3(0.66, 0.5, 0.4), smoothstep(0.52, 0.7, streak * 0.6 + wear * 0.5) * 0.55);' }); paint.vertexShader = `attribute vec4 aPaint; varying vec4 vPaint; ${STAND.replace('void main() {', 'void main() { vPaint = aPaint;')}`;
  const built = b.mesh(paint), one = [true, false].map((fine) => { const s = builder(); stand(s, fine); return s.mesh(paint).geometry; });
  const cup = skin(HALF, CUP, 9, 96).applyMatrix4(m.compose(V(0, AXLE, 0), whole.setFromEuler(new THREE.Euler(TIP, AZIMUTH, 0, 'YXZ')), V(1, 1, 1))).translate(HEARD.x * 4.2, HEARD.y * 4.2, HEARD.z * 4.2);
  const skinned = (rings, round, soiled) => new THREE.ShaderMaterial({ uniforms, vertexShader: SKIN_STAND, fragmentShader: SKIN(rings, round, soiled), side: THREE.DoubleSide });
  const homes = RANKS.map(([x, z, s]) => new THREE.Matrix4().makeScale(s, s, s).setPosition(x, heightAt(x, z), z)), close = (o) => Math.hypot(o.elements[12], o.elements[14] - 150) < 420;
  const ranks = [many(one[0], paint, homes.filter(close)), many(one[1], paint, homes.filter((o) => !close(o))), many(cup, skinned(5, 32, 0.25), homes)];
  const hung = new THREE.Mesh(skin(R, DEEP, 40, 192, true).translate(0, -DEEP, 0), skinned(26, 128, 0.6)); hung.quaternion.setFromUnitVectors(V(0, 1, 0), FACE); hung.position.copy(MID);

  const solid = [land, ...stones, built, ...ranks, hung];
  object.add(sky.mesh, ...solid);
  object.traverse((o) => { o.frustumCulled = false; });
  return { object, sun: SUN, bake(renderer) { sky.bake(renderer); object.updateMatrixWorld(true); near.draw(renderer, solid); wide.draw(renderer, [land, ...stones]); }, update(time) { uniforms.uTime.value = time; } };
}
