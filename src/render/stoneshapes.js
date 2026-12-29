// The stones of space, sculpted in GLSL: a dull cratered crust, broken open to its heart by up to three great faces.
// `shape(d, h, look)` gives how far out a stone lies in direction `d` (about 1) and what its skin is there: look.x its
// tone, .y how much of the heart shows, .z how near a crack is (0 in one). Drawn into maps and corners once by stones.js.
import { NOISE_GLSL } from './glsl.js';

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
      float bowl = d < 1.0 ? (d * d - 1.0) * R : 0.0, off = (d - 1.0) * (d < 1.0 ? 7.0 : 3.2), lip = exp(-off * off) * R;
      o.x = min(o.x, bowl * 0.9) + lip * 0.28; o.y = max(o.y, smoothstep(0.75, 0.3, d)); o.z = max(o.z, lip / R);
    }
  }
  return o;
}
float egg(vec3 d, vec3 a) { return 1.0 / length(d / a); }
vec3 axes(float lo, float hi) { return mix(vec3(lo), vec3(hi), h3(uS + 3.3)); }
/** Cracks by the edges between cells: 0 in one, 1 well away. */
float cracks(vec3 p, float wide) { vec3 c = cells(p + 0.18 * vec3(snoise(p * 1.7), snoise(p * 1.7 + 9.0), snoise(p * 1.7 + 21.0))); return smoothstep(0.0, wide, c.y - c.x); }
`;

const STONES = /* glsl */ `
/** Cuts h by the breaks; how far under the crust the break lies. */
float broken(vec3 d, inout float h, float rough) {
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
  float t; h = crust(d, t);
  float bands = fbm(vec3(length(d * h + hdir(8.0) * 0.5) * 9.0, 0.0, 0.0) + uS + 0.35 * fbm(d * 3.0, 3), 3), rough = 0.03 * fbm(d * 3.4 + uS, 5) + 0.018 * bands;
  float u = broken(d, h, rough), open = smoothstep(0.0, 0.02, u);
  h += 0.015 * open * smoothstep(0.06, 0.0, u);
  look = vec3(mix(t, 0.5 + 0.75 * bands, open), open, cracks(d * 2.1 + uS, 0.2));
}
void ice(vec3 d, out float h, out vec3 look) {
  float t; h = crust(d, t);
  vec3 c = cells(d * 2.3 + uS + 3.0); float facet = (c.z - 0.5) * 0.13 + dot(d, h3(vec3(c.z * 77.0)) - 0.5) * 0.3, u = broken(d, h, facet * 0.5), open = smoothstep(0.0, 0.025, u), fine = cracks(d * 4.0 + uS, 0.08);
  look = vec3(mix(t, 0.4 + 0.6 * fine, open), open, min(cracks(d * 1.7 + uS, 0.12), 1.0));
}
void metal(vec3 d, out float h, out vec3 look) {
  float t; h = crust(d, t); vec3 c = cells(d * 3.1 + uS);
  float dents = c.x * c.x * 0.075, u = broken(d, h, dents - 0.02), open = smoothstep(0.0, 0.02, u);
  vec3 p = d * h; float bars = 0.0; for (int i = 0; i < 3; i++) { vec3 n = i == 0 ? vec3(0.8, 0.6, 0.0) : i == 1 ? vec3(-0.3, 0.75, 0.6) : vec3(0.35, -0.2, 0.9); float s = dot(p, n) * 15.0; bars = max(bars, smoothstep(0.1, 0.03, abs(fract(s) - 0.5)) * step(0.4, h1(vec3(floor(s), float(i), uS.x)))); }
  look = vec3(mix(t, 0.5 + 0.35 * bars + 0.25 * snoise(d * 2.0 + uS), open), open, cracks(d * 1.9 + uS, 0.2));
}
void carbon(vec3 d, out float h, out vec3 look) {
  float t; h = crust(d, t); vec3 a = cells(d * 3.2 + uS), b = cells(d * 8.0 + uS);
  float g = smoothstep(0.0, 0.16, a.y - a.x), gb = smoothstep(0.0, 0.2, b.y - b.x), u = broken(d, h, 0.05 * g * (0.4 + a.z) + 0.018 * gb), open = smoothstep(0.0, 0.02, u);
  look = vec3(mix(t, 0.3 + 0.5 * a.z + 0.2 * b.z, open), open, mix(cracks(d * 2.1 + uS, 0.2), min(g, 0.4 + 0.6 * gb), open));
}`;

/** The GLSL of a stone of `stuff` (one of scene.js's ROCK_MATERIALS), its place in the noise the uniform `uS`. */
export const shapeGlsl = (stuff) => `${HELP}
${STONES}
void shape(vec3 d, out float h, out vec3 look) { ${stuff}(d, h, look); }`;
