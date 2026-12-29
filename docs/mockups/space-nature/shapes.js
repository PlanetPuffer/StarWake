// What nature put in space, sculpted in GLSL and baked once: `shape(d, h, look)` gives how far out the stone lies in
// direction `d` (about 1) and what its skin is there: look.x its tone, .y a mask of its own (what is bare, or the heart
// under the crust), .z how near a crack is (0 in one). Each choice (A, B, C) has all four stuffs and a comet's core.
import * as THREE from 'three';
import { NOISE_GLSL } from '../../../src/render/glsl.js';

const HELP = /* glsl */ `
uniform vec3 uS; // this shape's own place in the noise
${NOISE_GLSL}
float h1(vec3 p) { p = fract(p * 0.3183099 + vec3(0.11, 0.17, 0.13)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
vec3 h3(vec3 p) { return vec3(h1(p), h1(p + 17.3), h1(p + 41.7)); }
vec3 hdir(float i) { vec3 r = h3(vec3(i, i * 1.7 + uS.x, uS.y + i * 0.31)); float z = r.x * 2.0 - 1.0, a = r.y * 6.2832, s = sqrt(1.0 - z * z); return vec3(s * cos(a), z, s * sin(a)); }
/** Cells: the way to the nearest and the next (x, y), and the nearest's own number (z). */
vec3 cells(vec3 p) {
  vec3 b = floor(p); float f1 = 9.0, f2 = 9.0, id = 0.0;
  for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) for (int k = -1; k <= 1; k++) {
    vec3 c = b + vec3(i, j, k); float d = distance(p, c + h3(c + uS) * 0.9);
    if (d < f1) { f2 = f1; f1 = d; id = h1(c + 5.1); } else if (d < f2) f2 = d;
  }
  return vec3(f1, f2, id);
}
/** Craters at one scale, a share of the places having one: x their depth (bowl and rim), y the floor, z the rim. */
vec3 craters(vec3 p, float share) {
  vec3 b = floor(p), o = vec3(0.0);
  for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) for (int k = -1; k <= 1; k++) {
    vec3 c = b + vec3(i, j, k); vec3 r = h3(c + uS + 2.2);
    if (h1(c + 9.9 + uS) > share) continue;
    float R = 0.28 + 0.42 * r.x * r.x, d = distance(p, c + r) / R;
    if (d < 1.6) {
      float bowl = d < 1.0 ? (d * d - 1.0) * R : 0.0, lip = exp(-pow((d - 1.0) * (d < 1.0 ? 7.0 : 3.2), 2.0)) * R;
      o.x = min(o.x, bowl * 0.9) + lip * 0.28; o.y = max(o.y, smoothstep(0.75, 0.3, d)); o.z = max(o.z, lip / R);
    }
  }
  return o;
}
float egg(vec3 d, vec3 a) { return 1.0 / length(d / a); }
vec3 axes(float lo, float hi) { return mix(vec3(lo), vec3(hi), h3(uS + 3.3)); }
float ridge(vec3 p, int n) { return 1.0 - abs(fbm(p, n)) * 2.0; }
/** A body cut by n planes: x how far out, y how far that is under the next face (0 at an edge), z which face. */
vec3 cut(vec3 d, int n, float lo, float hi, float from) {
  float r = 9.0, r2 = 9.0, id = 0.0;
  for (int i = 0; i < 26; i++) {
    if (i >= n) break;
    // (spread over the ball, each off its place a little, so no side is left open)
    float k = float(i) + 0.5, z = 1.0 - 2.0 * k / float(n), a = k * 2.39996 + uS.z, s = sqrt(1.0 - z * z);
    vec3 nn = normalize(vec3(s * cos(a), z, s * sin(a)) + (h3(vec3(k + from, uS.xy)) - 0.5) * 0.7);
    float c = dot(d, nn);
    if (c < 0.08) continue;
    float t = mix(lo, hi, h1(vec3(k + from, uS.yz))) / c;
    if (t < r) { r2 = r; r = t; id = k; } else r2 = min(r2, t);
  }
  return vec3(r, r2 - r, id);
}
/** Cracks by the edges between cells: 0 in one, 1 well away. */
float cracks(vec3 p, float wide) { vec3 c = cells(p + 0.18 * vec3(snoise(p * 1.7), snoise(p * 1.7 + 9.0), snoise(p * 1.7 + 21.0))); return smoothstep(0.0, wide, c.y - c.x); }
`;

const WEATHERED = /* glsl */ `
void rock(vec3 d, out float h, out vec3 look) {
  h = egg(d, axes(0.82, 1.14)) * (1.0 + 0.15 * fbm(d * 1.15 + uS, 3));
  vec3 a = craters(d * 1.7 + uS, 0.55), b = craters(d * 4.2 + uS, 0.5), c = craters(d * 9.5 + uS, 0.55);
  float rough = fbm(d * 7.0 + uS, 5), layer = fbm(vec3(dot(d, hdir(2.0)) * 9.0, d.x * 0.8, d.z * 0.8) + uS, 3);
  h += a.x * 0.3 + b.x * 0.115 + c.x * 0.045 + rough * 0.022 + layer * 0.02 * (1.0 - a.y);
  vec3 s = cells(d * 15.0 + uS); h += max(0.0, 0.42 - s.x) * 0.09 * step(0.62, s.z);
  look = vec3(0.5 + 0.3 * rough + 0.25 * layer + 0.28 * (a.z + b.z * 0.6) - 0.28 * a.y - 0.14 * b.y, smoothstep(0.0, 0.5, fbm(d * 2.0 + uS + 7.0, 3)), cracks(d * 2.1 + uS, 0.22));
}
void ice(vec3 d, out float h, out vec3 look) {
  vec3 f = cut(d, 16, 0.8, 1.02, 0.0);
  float soft = fbm(d * 1.3 + uS, 3), big = cracks(d * 1.25 + uS, 0.13), small = cracks(d * 3.4 + uS + 4.0, 0.07), frost = smoothstep(-0.12, 0.4, fbm(d * 2.4 + uS + 3.0, 5) + 0.3 * d.y);
  h = mix(f.x, 1.0, 0.3) * (1.0 + 0.09 * soft) - 0.055 * (1.0 - big) - 0.006 * (1.0 - small) + frost * 0.014 + 0.004 * fbm(d * 12.0, 3);
  look = vec3(small, frost * big, big);
}
void metal(vec3 d, out float h, out vec3 look) {
  h = egg(d, axes(0.8, 1.12)) * (1.0 + 0.16 * fbm(d * 1.2 + uS, 2));
  vec3 a = cells(d * 2.7 + uS + 0.25 * snoise(d * 2.0)), b = cells(d * 6.2 + uS);
  h += (a.x * a.x - 0.25) * 0.24 + (b.x * b.x - 0.2) * 0.055 + fbm(d * 14.0 + uS, 3) * 0.004;
  vec3 pit = craters(d * 7.0 + uS, 0.18); h += pit.x * 0.09;
  float bare = smoothstep(0.42, 0.85, a.x + 0.25 * b.x + 0.2 * fbm(d * 5.0 + uS, 4));
  look = vec3(0.5 + 0.5 * fbm(d * 3.0 + uS, 4) - 0.3 * pit.y, bare, cracks(d * 1.9 + uS, 0.2));
}
void carbon(vec3 d, out float h, out vec3 look) {
  vec3 q = d + 0.035 * vec3(snoise(d * 2.0 + uS), snoise(d * 2.0 + uS + 8.0), snoise(d * 2.0 + uS + 15.0));
  vec3 a = cells(q * 1.9 + uS), b = cells(q * 4.6 + uS), c = cells(q * 11.0 + uS);
  float ga = smoothstep(0.0, 0.3, a.y - a.x), gb = smoothstep(0.0, 0.3, b.y - b.x), gc = smoothstep(0.0, 0.35, c.y - c.x);
  h = egg(d, axes(0.88, 1.1)) * (0.84 + 0.2 * max(0.0, 1.0 - a.x * a.x * 1.5) * (0.7 + 0.6 * a.z)) + 0.085 * max(0.0, 1.0 - b.x * b.x * 1.8) * (0.3 + b.z) + 0.03 * max(0.0, 1.0 - c.x * c.x * 1.8) + 0.01 * fbm(d * 14.0 + uS, 3);
  look = vec3(0.35 + 0.4 * b.z + 0.2 * c.z, 1.0 - ga * (0.5 + 0.5 * gb), min(ga, 0.3 + 0.7 * gb));
}`;

const CUT = /* glsl */ `
void rock(vec3 d, out float h, out vec3 look) {
  vec3 f = cut(d, 14, 0.84, 1.0, 0.0), ax = normalize(hdir(3.0) + vec3(0.0, 0.6, 0.0));
  float y = dot(d * f.x, ax) + 0.05 * fbm(d * 1.4 + uS, 3), l = y * 7.5 + uS.x, i = floor(l), t = fract(l);
  float in0 = h1(vec3(i, uS.xy)), in1 = h1(vec3(i + 1.0, uS.xy)), step_ = mix(in0, in1, smoothstep(0.8, 1.0, t));
  h = f.x - 0.085 * step_ + 0.012 * fbm(d * vec3(5.0) + uS, 5) + craters(d * 5.0 + uS, 0.12).x * 0.06;
  float fine = 0.5 + 0.5 * sin(y * 130.0 + 4.0 * fbm(d * 3.0, 2));
  h -= 0.006 * fine;
  look = vec3(0.25 + 0.55 * step_ + 0.16 * fine + 0.2 * fbm(d * 6.0 + uS, 4) + 0.3 * smoothstep(0.05, 0.0, f.y), h1(vec3(i, 7.0, uS.z)), cracks(d * 2.0 + uS, 0.2));
}
void ice(vec3 d, out float h, out vec3 look) {
  vec3 f = cut(d, 13, 0.82, 1.0, 5.0), g = cut(d, 26, 0.9, 1.0, 40.0); float r = min(f.x, g.x), edge = f.x < g.x ? min(f.y, g.x - f.x) : g.y;
  vec3 n = hdir(4.0), m = normalize(cross(n, hdir(9.0))); vec3 p = d * r;
  float a = abs(dot(p, n) - 0.16 + 0.05 * snoise(p * 1.6 + uS)), b = abs(dot(p, m) + 0.24 + 0.05 * snoise(p * 1.8 + uS)) + step(dot(p, n), 0.16) * 9.0;
  float split = min(smoothstep(0.015, 0.075, a), smoothstep(0.01, 0.05, b)), small = cracks(d * 2.2 + uS, 0.08);
  float frost = smoothstep(0.12, 0.6, fbm(d * 1.7 + uS, 5) + 0.3 * d.y);
  h = r - 0.17 * (1.0 - split) - 0.004 * (1.0 - small) + 0.01 * frost + 0.004 * fbm(d * 7.0 + uS, 4);
  look = vec3(smoothstep(0.0, 0.03, edge) * (0.55 + 0.45 * small), frost, min(split, 0.25 + 0.75 * small));
}
void metal(vec3 d, out float h, out vec3 look) {
  vec3 a = normalize(hdir(1.0)), u = normalize(cross(a, vec3(0.3, 0.7, 0.6))), w = cross(a, u), l = vec3(dot(d, a), dot(d, u), dot(d, w));
  vec3 half_ = mix(vec3(0.74, 0.8, 0.84), vec3(0.84, 0.92, 0.98), h3(uS)), q = half_ / max(abs(l), 1e-3);
  float box = min(q.x, min(q.y, q.z)); vec3 f = cut(d, 12, 0.92, 1.06, 2.0);
  float r = min(box, f.x); vec3 p = l * r;
  // stairs where it broke along its grain
  vec3 g = floor(p * 5.0 + uS); float stair = h1(g) * smoothstep(0.35, 0.75, 0.5 + 0.5 * snoise(d * 1.6 + uS));
  float bars = 0.0; for (int i = 0; i < 3; i++) { vec3 n = i == 0 ? vec3(0.8, 0.6, 0.0) : i == 1 ? vec3(-0.3, 0.75, 0.6) : vec3(0.35, -0.2, 0.9); float s = dot(p, n) * 17.0 + 0.3 * snoise(p * 3.0); bars = max(bars, smoothstep(0.1, 0.02, abs(fract(s) - 0.5)) * step(0.45, h1(vec3(floor(s), float(i), uS.x)))); }
  vec3 pit = craters(d * 4.5 + uS, 0.2);
  h = r - 0.075 * stair + pit.x * 0.09 + 0.004 * bars + 0.005 * fbm(d * 9.0 + uS, 3);
  look = vec3(0.45 + 0.3 * bars + 0.3 * fbm(d * 2.4 + uS, 4) - 0.25 * pit.y, clamp(smoothstep(-0.35, 0.2, fbm(d * 1.5 + uS + 4.0, 3)) + bars * 0.4, 0.0, 1.0), cracks(d * 1.8 + uS, 0.2));
}
void carbon(vec3 d, out float h, out vec3 look) {
  vec3 a = cells(d * 2.0 + uS), b = cells(d * 4.4 + uS); vec3 f = cut(d, 14, 0.9, 1.02, 8.0);
  vec3 lean = h3(vec3(a.z * 91.0)) - 0.5, lean2 = h3(vec3(b.z * 71.0)) - 0.5;
  float ga = smoothstep(0.0, 0.1, a.y - a.x), gb = smoothstep(0.0, 0.07, b.y - b.x);
  h = f.x * 0.98 + (a.z - 0.5) * 0.12 + dot(d, lean) * 0.13 + dot(d, lean2) * 0.07 - 0.13 * (1.0 - ga) - 0.035 * (1.0 - gb) + 0.004 * fbm(d * 12.0, 3);
  look = vec3(0.25 + 0.6 * b.z, 1.0 - ga, min(ga, 0.35 + 0.65 * gb));
}`;

// A dull crust, broken open to its heart by one, two or three great faces: look.y is how much of the heart shows.
const SPLIT = /* glsl */ `
float open_(vec3 d, inout float h, float rough) { // cuts h by the breaks; how far under the crust the break lies
  float best = 9.0;
  for (int i = 0; i < 3; i++) {
    vec3 n = hdir(float(i) + 11.0); if (i > 0) { vec3 o = hdir(11.0), s = normalize(cross(o, hdir(12.0))); n = normalize(-0.5 * o + (i == 1 ? 0.87 : -0.87) * s + 0.35 * (h3(uS + float(i)) - 0.5)); } // (one break to each side of it, so some of the heart is always seen)
    float c = dot(d, n), depth = mix(0.74, 0.86, h1(vec3(float(i), uS.xz))); if (c < 0.05) continue;
    best = min(best, (depth + rough) / c);
  }
  float under = h - best; h = min(h, best); return under;
}
float crust(vec3 d, out float tone) {
  vec3 a = craters(d * 1.9 + uS, 0.5), b = craters(d * 4.8 + uS, 0.5); float r = fbm(d * 7.0 + uS, 5);
  tone = 0.45 + 0.4 * r + 0.22 * a.z - 0.25 * a.y - 0.12 * b.y;
  return egg(d, axes(0.92, 1.14)) * (1.0 + 0.12 * fbm(d * 1.2 + uS, 3)) + a.x * 0.22 + b.x * 0.09 + r * 0.024;
}
void rock(vec3 d, out float h, out vec3 look) {
  float t; h = crust(d, t); vec3 ax = hdir(5.0);
  float y = dot(d, ax) * h, bands = fbm(vec3(length(d * h + hdir(8.0) * 0.5) * 9.0, 0.0, 0.0) + uS + 0.35 * fbm(d * 3.0, 3), 3), rough = 0.03 * fbm(d * 3.4 + uS, 5) + 0.018 * bands;
  float u = open_(d, h, rough), in_ = smoothstep(0.0, 0.02, u);
  h += 0.015 * in_ * smoothstep(0.06, 0.0, u);
  look = vec3(mix(t, 0.5 + 0.75 * bands, in_), in_, cracks(d * 2.1 + uS, 0.2));
}
void ice(vec3 d, out float h, out vec3 look) {
  float t; h = crust(d, t);
  vec3 c = cells(d * 2.3 + uS + 3.0); float facet = (c.z - 0.5) * 0.13 + dot(d, h3(vec3(c.z * 77.0)) - 0.5) * 0.3, u = open_(d, h, facet * 0.5), in_ = smoothstep(0.0, 0.025, u), fine = cracks(d * 4.0 + uS, 0.08);
  look = vec3(mix(t, 0.4 + 0.6 * fine, in_), in_, min(cracks(d * 1.7 + uS, 0.12), 1.0));
}
void metal(vec3 d, out float h, out vec3 look) {
  float t; h = crust(d, t); vec3 c = cells(d * 3.1 + uS);
  float dents = c.x * c.x * 0.075, u = open_(d, h, dents - 0.02), in_ = smoothstep(0.0, 0.02, u);
  vec3 p = d * h; float bars = 0.0; for (int i = 0; i < 3; i++) { vec3 n = i == 0 ? vec3(0.8, 0.6, 0.0) : i == 1 ? vec3(-0.3, 0.75, 0.6) : vec3(0.35, -0.2, 0.9); float s = dot(p, n) * 15.0; bars = max(bars, smoothstep(0.1, 0.03, abs(fract(s) - 0.5)) * step(0.4, h1(vec3(floor(s), float(i), uS.x)))); }
  look = vec3(mix(t, 0.5 + 0.35 * bars + 0.25 * snoise(d * 2.0 + uS), in_), in_, cracks(d * 1.9 + uS, 0.2));
}
void carbon(vec3 d, out float h, out vec3 look) {
  float t; h = crust(d, t); vec3 a = cells(d * 3.2 + uS), b = cells(d * 8.0 + uS);
  float g = smoothstep(0.0, 0.16, a.y - a.x), gb = smoothstep(0.0, 0.2, b.y - b.x), u = open_(d, h, 0.05 * g * (0.4 + a.z) + 0.018 * gb), in_ = smoothstep(0.0, 0.02, u);
  look = vec3(mix(t, 0.3 + 0.5 * a.z + 0.2 * b.z, in_), in_, mix(cracks(d * 2.1 + uS, 0.2), min(g, 0.4 + 0.6 * gb), in_));
}`;

/** A comet's core, three ways: a lump split to its clear ice, a dirty mountain in terraces, two lobes in contact. */
const COMETS = {
  B: /* glsl */ `
void stone(vec3 d, out float h, out vec3 look) {
  h = egg(d, vec3(1.12, 0.84, 1.0)) * (1.0 + 0.2 * fbm(d * 1.2 + uS, 3));
  float mesa = fbm(d * 1.1 + uS, 3) * 4.0, i = floor(mesa), t = fract(mesa); h += 0.09 * (i + smoothstep(0.4, 0.6, t));
  vec3 a = craters(d * 2.6 + uS, 0.4), b = craters(d * 6.0 + uS, 0.4), s = cells(d * 13.0 + uS); h += a.x * 0.22 + b.x * 0.05 + max(0.0, 0.45 - s.x) * 0.06 * step(0.7, s.z) + 0.014 * fbm(d * 9.0 + uS, 4);
  float bare = max(smoothstep(0.34, 0.44, t) * smoothstep(0.68, 0.58, t), a.y * 0.9) * smoothstep(-0.02, 0.35, fbm(d * 1.3 + uS + 2.0, 4) + 0.25 * d.y);
  look = vec3(0.5 + 0.35 * fbm(d * 6.0 + uS, 4), clamp(bare, 0.0, 1.0), cracks(d * 2.0 + uS, 0.12));
}`,
  C: /* glsl */ `
float ball(vec3 d, vec3 c, float r) { float b = dot(d, c), q = b * b - dot(c, c) + r * r; return q > 0.0 ? b + sqrt(q) : 0.0; }
void stone(vec3 d, out float h, out vec3 look) {
  vec3 q = normalize(d + 0.12 * vec3(snoise(d * 1.6 + uS), snoise(d * 1.6 + uS + 9.0), snoise(d * 1.6 + uS + 21.0)));
  float a = ball(q, vec3(-0.38, 0.0, 0.0), 0.74), b = ball(q, vec3(0.56, 0.12, 0.0), 0.57), k = 0.09;
  h = log(exp(a / k) + exp(b / k)) * k; float neck = smoothstep(0.16, 0.0, abs(a - b));
  vec3 c = craters(d * 2.4 + uS, 0.5), e = craters(d * 5.5 + uS, 0.45), s = cells(d * 12.0 + uS); float r = fbm(d * 6.0 + uS, 5);
  h += c.x * 0.16 + e.x * 0.07 + r * 0.03 + max(0.0, 0.45 - s.x) * 0.07 * step(0.6, s.z);
  look = vec3(0.5 + 0.4 * r, clamp(neck * (0.75 + r) + 0.8 * c.y * step(0.0, snoise(d * 2.0 + uS)), 0.0, 1.0), cracks(d * 2.0 + uS, 0.12));
}`,
  A: /* glsl */ `${SPLIT}
void stone(vec3 d, out float h, out vec3 look) { ice(d, h, look); }`,
};

const FAMILY = { A: SPLIT, B: WEATHERED, C: CUT };
export const shapeGlsl = (look, stuff) => `${HELP}
${stuff === 'comet' ? COMETS[look] : FAMILY[look]}
void shape(vec3 d, out float h, out vec3 look) { ${stuff === 'comet' ? 'stone' : stuff}(d, h, look); }`;

const FACE = 256, REACH = 0.006;
const quad = new THREE.PlaneGeometry(2, 2), flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const VERT = 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';

/** One shape baked by `renderer`: `skin` (its normals and how shut in each place is), `stuff` (its look), `geometries` (one for each of `details`), about 1 in radius as the sim's sphere is. */
export function bakeShape(renderer, look, stuff, seed, details, face = FACE) {
  const glsl = shapeGlsl(look, stuff), uS = { value: new THREE.Vector3((seed * 1.37) % 19, (seed * 2.11) % 23, (seed * 0.71) % 17) };
  const cube = (body) => {
    const map = new THREE.WebGLCubeRenderTarget(face, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 4 });
    const inside = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthTest: false, uniforms: { uS }, vertexShader: VERT, fragmentShader: `varying vec3 vDir; ${glsl} void main() { vec3 d = normalize(vDir), look; float h; shape(d, h, look); ${body} }` }));
    inside.frustumCulled = false;
    new THREE.CubeCamera(1, 100, map).update(renderer, inside);
    inside.geometry.dispose(); inside.material.dispose();
    return map;
  };
  const skin = cube(/* glsl */ `
    vec3 u = normalize(cross(d, abs(d.y) < 0.9 ? vec3(0, 1, 0) : vec3(1, 0, 0))), w = cross(u, d), l; float a, b, e = ${REACH.toFixed(4)};
    vec3 du = normalize(d + u * e), dw = normalize(d + w * e); shape(du, a, l); shape(dw, b, l);
    vec3 n = normalize(cross(du * a - d * h, dw * b - d * h)); n *= sign(dot(n, d));
    float shut = 0.0;
    for (int i = 0; i < 10; i++) { float k = float(i) * 2.39996, r = 0.03 + 0.022 * float(i); vec3 s = normalize(d + (u * cos(k) + w * sin(k)) * r); shape(s, a, l); shut += clamp((dot(s * a - d * h, n)) / r, 0.0, 1.2); }
    gl_FragColor = vec4(n * 0.5 + 0.5, clamp(1.0 - shut * 0.16, 0.0, 1.0));`);
  const looks = cube('gl_FragColor = vec4(clamp(look, 0.0, 1.0), 1.0);');
  const geometries = details.map((detail) => {
    const g = shared(detail), dirs = g.attributes.position, n = dirs.count, side = Math.ceil(Math.sqrt(n)), data = new Float32Array(side * side * 4);
    for (let i = 0; i < n; i++) data.set([dirs.getX(i), dirs.getY(i), dirs.getZ(i), 1], i * 4);
    const from = new THREE.DataTexture(data, side, side, THREE.RGBAFormat, THREE.FloatType); from.needsUpdate = true;
    const to = new THREE.WebGLRenderTarget(side, side, { type: THREE.FloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    const mesh = new THREE.Mesh(quad, new THREE.ShaderMaterial({ depthTest: false, uniforms: { uS, uDirs: { value: from } }, vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: `uniform sampler2D uDirs; ${glsl} void main() { vec3 d = normalize(texelFetch(uDirs, ivec2(gl_FragCoord.xy), 0).xyz), look; float h; shape(d, h, look); gl_FragColor = vec4(h); }` }));
    mesh.frustumCulled = false;
    const was = renderer.getRenderTarget(), out = new Float32Array(side * side * 4);
    renderer.setRenderTarget(to); renderer.render(mesh, flat); renderer.readRenderTargetPixels(to, 0, 0, side, side, out); renderer.setRenderTarget(was);
    from.dispose(); to.dispose(); mesh.material.dispose();
    const far = Float32Array.from({ length: n }, (_, i) => out[i * 4]);
    return { g, dirs, far };
  });
  // As today's: the sim's sphere lies on its outer surface, a tenth of it a little past.
  const sorted = geometries[0].far.slice().sort(), outer = sorted[Math.floor(sorted.length * 0.9)], share = (k) => sorted[Math.floor((sorted.length - 1) * k)] / outer;
  return {
    skin, looks, spread: { least: share(0), low: share(0.1), mid: share(0.5), most: share(1) },
    geometries: geometries.map(({ g, dirs, far }) => {
      const pos = new Float32Array(far.length * 3);
      for (let i = 0; i < far.length; i++) { const k = far[i] / outer; pos.set([dirs.getX(i) * k, dirs.getY(i) * k, dirs.getZ(i) * k], i * 3); }
      const made = new THREE.BufferGeometry();
      made.setIndex(g.index); made.setAttribute('position', new THREE.BufferAttribute(pos, 3)); made.setAttribute('normal', dirs);
      return made;
    }),
    dispose() { skin.dispose(); looks.dispose(); },
  };
}

const balls = new Map();
/** The ball of `detail` with each corner once, as directions. */
function shared(detail) {
  if (balls.has(detail)) return balls.get(detail);
  const g = new THREE.IcosahedronGeometry(1, detail), pos = g.attributes.position, at = new Map(), dirs = [], index = [];
  for (let i = 0; i < pos.count; i++) {
    const key = [pos.getX(i), pos.getY(i), pos.getZ(i)].map((v) => Math.round(v * 1e4)).join();
    if (!at.has(key)) { at.set(key, dirs.length / 3); dirs.push(pos.getX(i), pos.getY(i), pos.getZ(i)); }
    index.push(at.get(key));
  }
  const made = new THREE.BufferGeometry();
  made.setIndex(index); made.setAttribute('position', new THREE.BufferAttribute(new Float32Array(dirs), 3));
  balls.set(detail, made);
  return made;
}
