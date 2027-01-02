// Draft only (see index.js): the mirror flats. Salt under a thin sheet of still water, so the sky stands below you as well as above:
// far towers of cloud in the last light, a great pale moon, the first stars. Half a ring of stone stands in the water, and its own
// mirror makes it whole. Old ships lie stranded. Every shape comes from the numbers below and the noise, so a seed can move them.
import * as THREE from 'three';
import { createRng } from '../../core/rng.js';
import { OUT, PARS, SHADOW_TWO, builder, builtPaint } from '../places/kit.js';
import { V, ease, folds } from '../places/shapes.js';
import { AT, stage } from '../places/stage.js';

const SUN = V(-0.9, 0.1, 0.3).normalize(), MOON = V(0.5, 0.4, -0.77).normalize();
/** The gate: where the middle of its ring lies on the water, and how far in and out its stone goes. */
const GATE = { x: 0, z: -820, inner: 560, outer: 690 };
/** Far clouds, in thousands: [way round from ahead (to the right), how far, how wide, how high]. */
const TOWERS = [[-0.72, 21, 5.2, 8.6], [-0.47, 27, 4.6, 7.2], [-0.2, 38, 6, 7], [0.1, 36, 6.5, 8.2], [0.36, 30, 5, 6.2], [0.68, 23, 4.8, 5.6], [0.98, 20, 5.4, 8.8], [1.36, 29, 6.5, 8.4], [1.9, 33, 6, 6], [-1.15, 30, 6, 7.4], [-1.75, 42, 7, 5], [-2.5, 34, 7, 7], [2.7, 32, 7, 7.5]];
/** Low islands: [x, z, how wide, how high]. */
const ISLES = [[-980, -520, 190, 44], [-1500, -1500, 330, 90], [1180, -1750, 300, 74], [-420, -2100, 260, 58], [620, 260, 86, 20], [-560, 330, 70, 17], [2500, -2300, 460, 120], [1750, 250, 170, 38], [-2400, -300, 380, 96], [330, -3300, 520, 130], [-2600, -3000, 600, 170]];
/** Stranded ships: [x, z, the way it points, how long, roll, pitch, its paint, how much of its plating is gone]. */
const SHIPS = [[1210, -560, 0.5, 430, 0.13, -0.05, 0, 0.1], [1660, -1150, -0.75, 560, -0.1, 0.05, 1, 0.16], [1560, -190, 2.3, 300, -0.2, 0.07, 2, 0.3], [2500, -900, 0.2, 620, 0.09, 0.03, 2, 0.1], [-1500, -900, 1.1, 470, -0.12, -0.05, 1, 0.14], [2250, -1900, -1.3, 560, 0.1, -0.05, 0, 0.1], [-900, -2300, -0.5, 520, 0.14, 0.04, 2, 0.1]];

const f3 = (n) => n.toFixed(3);
const SKY = /* glsl */ `
varying vec3 vDir;
${PARS}
const vec4 T[${TOWERS.length}] = vec4[${TOWERS.length}](${TOWERS.map(([a, d, w, h]) => `vec4(${f3(Math.sin(a) * d)}, ${f3(-Math.cos(a) * d)}, ${f3(w)}, ${f3(h)})`).join(', ')});
/** How deep p is in the far cloud, in thousands: domes, then puffs on puffs with sharp creases between. */
float cloud(vec3 p, bool fine) {
  vec2 bend = vec2(fbm(vec3(p.xz * 0.16, p.y * 0.12 + 1.0)), fbm(vec3(p.xz * 0.16 + 5.0, p.y * 0.12 + 4.0))) - 0.5; float d = 0.5 + 1.9 * (fbm(vec3(p.xz * 0.1, 3.0)) - 0.42) - p.y;
  for (int i = 0; i < ${TOWERS.length}; i++) { vec3 q = vec3((p.xz + bend * 7.0 - T[i].xy) / T[i].z, max(p.y, 0.0) / T[i].w); q.xz *= 1.0 + 0.75 * q.y; d = max(d, (1.0 - length(q)) * T[i].z * 0.8); }
  if (d < -2.0) return d; float puff = abs(2.0 * n3(p * 0.62) - 1.0) * 1.15 + abs(2.0 * n3(p * 1.37 + 7.0) - 1.0) * 0.62; if (fine) puff += abs(2.0 * n3(p * 3.1 + 3.0) - 1.0) * 0.3 + abs(2.0 * n3(p * 6.7) - 1.0) * 0.15 + 0.2 * fbm(p * 2.6); else puff += 0.32; return min(d + puff - 1.25, d + 0.3);
}
void main() {
  vec3 d = normalize(vDir); float s = dot(d, uSunWay), up = max(d.y, 0.0), to = 0.5 + 0.5 * dot(normalize(d.xz + 1e-5), normalize(uSunWay.xz));
  // the last light on one side; on the other the world's own shadow rising, rose above it, then violet
  vec3 low = mix(vec3(0.27, 0.17, 0.34), vec3(0.7, 0.33, 0.14), smoothstep(0.42, 1.0, to)), belt = mix(vec3(0.46, 0.2, 0.31), vec3(0.58, 0.27, 0.22), smoothstep(0.4, 1.0, to)), mid = mix(vec3(0.15, 0.085, 0.3), vec3(0.22, 0.11, 0.27), to), high = vec3(0.02, 0.018, 0.115);
  vec3 c = mix(mix(mix(low, belt, smoothstep(0.0, 0.11, up)), mid, smoothstep(0.1, 0.36, up)), high, smoothstep(0.3, 0.9, up));
  vec3 m = vec3(${MOON.toArray().map(f3).join(', ')}), side = normalize(cross(m, vec3(0.0, 1.0, 0.0))); vec2 q = vec2(dot(d, side), dot(d, cross(side, m))) / 0.125; float r = length(q), disc = smoothstep(1.0, 0.985, r) * step(0.0, dot(d, m));
  vec3 g = d * 190.0, i = floor(g), f = fract(g) - 0.5; float k = fract(sin(dot(i, vec3(12.9898, 78.233, 37.719))) * 43758.5453); c += smoothstep(0.34, 0.0, length(f)) * smoothstep(0.972, 1.0, k) * smoothstep(0.2, 0.55, up) * (1.0 - disc) * mix(vec3(0.9, 0.75, 0.7), vec3(0.6, 0.72, 1.0), fract(k * 91.0)) * 0.95;
  // thin high feathers, still alight
  vec2 w = d.xz / (up + 0.14); w = vec2(w.x * 0.8 + w.y * 0.6, w.y * 0.8 - w.x * 0.6); w += (vec2(fbm(vec3(w * 0.5, 1.0)), fbm(vec3(w * 0.5, 5.0))) - 0.5) * 1.8;
  float comb = fbm(vec3(w.x * 0.42, w.y * 2.3, 2.0)) * 0.6 + 0.4 * fbm(vec3(w.x * 1.3, w.y * 7.0, 7.0)), thin = smoothstep(0.4, 0.74, comb) * smoothstep(0.43, 0.66, fbm(vec3(w * vec2(0.3, 0.55), 9.0))) * smoothstep(0.03, 0.2, up); c = mix(c, mix(vec3(0.48, 0.19, 0.28), vec3(0.66, 0.3, 0.18), to), thin * 0.55 * (1.0 - disc));
  // the moon: seas and bright rays, a soft ring of light about it
  if (disc > 0.0) { vec3 b = vec3(q, sqrt(max(1.0 - r * r, 0.0))); float sea = smoothstep(0.46, 0.56, fbm(b * 1.5 + 2.3) * 0.75 + 0.25 * fbm(b * 5.0)), pit = 0.0; for (int j = 0; j < 14; j++) { float a = float(j) * 2.399, l = 0.2 + 0.74 * fract(float(j) * 0.618), z = 0.035 + 0.09 * fract(float(j) * 0.37); float e = length((q - l * vec2(cos(a), sin(a)))) / z; pit += smoothstep(0.35, 0.0, abs(e - 1.0)) * 0.12 - smoothstep(1.0, 0.7, e) * 0.08 + 0.05 * smoothstep(5.0, 1.0, e) * fbm(vec3(atan(q.y - l * sin(a), q.x - l * cos(a)) * 3.0, 1.0, float(j))); }
    c = mix(c, mix(vec3(0.6, 0.5, 0.47), vec3(0.36, 0.28, 0.34), sea) * (0.88 + 0.24 * fbm(b * 9.0) + pit) * (0.78 + 0.22 * b.z), disc * 0.96); } else c += vec3(0.11, 0.075, 0.09) * exp(-max(r - 1.0, 0.0) * 2.6) * step(0.0, dot(d, m));
  c += vec3(1.1, 0.5, 0.2) * (0.16 * pow(max(s, 0.0), 14.0) + 0.4 * pow(max(s, 0.0), 300.0)); c = mix(c, vec3(3.4, 1.9, 0.9), smoothstep(0.99935, 0.9996, dot(d, uSunWay)));
  // the far towers, walked through once as the sky is baked
  if (d.y > -0.01 && d.y < 0.56) {
    vec3 sum = vec3(0.0), flat2 = normalize(vec3(d.xz, 1e-4)).xyz; float through = 1.0, t = 13.0 + 0.3 * fract(sin(dot(d.xy, vec2(912.9, 78.2))) * 4375.5), first = 0.0; vec3 to2 = normalize(uSunWay + vec3(0.0, 0.16, 0.0));
    for (int n = 0; n < 110 && t < 52.0 && through > 0.02; n++) {
      vec3 p = d * t; if (p.y > 11.5) break; float a = cloud(p, true); if (a < 0.0) { t += max(0.09, -a * 0.5); continue; }
      if (first == 0.0) first = t; float deep = 0.0; deep += max(cloud(p + to2 * 0.35, false), 0.0) * 0.5; deep += max(cloud(p + to2 * 0.95, false), 0.0) * 0.8; deep += max(cloud(p + to2 * 2.1, false), 0.0) * 1.1;
      float sun = exp(-deep * 2.3) * smoothstep(0.1, 2.6, p.y), sky = 0.45 + 0.55 * exp(-max(cloud(p + vec3(0.0, 0.7, 0.0), false), 0.0) * 1.3);
      vec3 lit = mix(vec3(0.19, 0.14, 0.33), vec3(0.33, 0.24, 0.47), clamp(p.y / 7.0, 0.0, 1.0)) * sky + mix(vec3(0.56, 0.2, 0.14), vec3(0.78, 0.4, 0.17), smoothstep(1.0, 7.0, p.y)) * sun; lit *= vec3(0.88, 0.74, 0.6); lit += vec3(0.5, 0.2, 0.08) * pow(max(s, 0.0), 6.0) * exp(-a * 3.0);
      lit = mix(lit, mix(low, belt, 0.4), (1.0 - exp(-t / 75.0)) * (0.55 + 0.45 * exp(-p.y * 0.8))); float step2 = 0.13 + 0.05 * a, o = 1.0 - exp(-min(a * 9.0, 7.0) * step2 * 2.0); sum += through * o * lit; through *= 1.0 - o; t += step2;
    }
    c = c * through + sum;
  }
  c = mix(c, low, smoothstep(0.022, -0.002, d.y) * 0.9); gl_FragColor = vec4(c, 1.0);
}`;
const AIR = /* glsl */ `
vec3 airOf(vec3 w) { return min(textureLod(uSky, normalize(vec3(w.x, 0.03 + max(w.y, 0.0) * 0.5, w.z)), 5.0).rgb, vec3(0.5, 0.27, 0.34)); }
vec3 hazed(vec3 lit, vec3 at) { vec3 w = at - cameraPosition; float l = length(w); w /= l; return mix(lit, airOf(w), (1.0 - exp(-max(l - 250.0, 0.0) * (0.45 + 0.55 * exp(-max(at.y, 0.0) / 240.0)) / 6800.0)) * 0.96); }
vec3 lightOn(vec3 c, float sun, vec3 f) { return c * (vec3(2.9, 1.5, 0.82) * sun + mix(vec3(0.34, 0.2, 0.3), vec3(0.2, 0.16, 0.38), 0.5 + 0.5 * f.y) * (0.85 + 0.25 * dot(f, uSunWay)) + vec3(0.16, 0.15, 0.2) * max(dot(f, vec3(${MOON.toArray().map(f3).join(', ')})), 0.0)); }`;
const HEAD = `varying vec3 vAt, vFace; varying vec4 vOn;\n${PARS}\n${SHADOW_TWO}\n${AIR}\n`;
/** The flat: dry crust, ridges round cells of salt, and the water between them that gives back `uMirror`. */
const FLAT = /* glsl */ `
${HEAD}
varying vec4 vClip; uniform sampler2D uMirror;
vec2 own(vec2 c) { return fract(sin(vec2(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)))) * 43758.5453); }
vec2 seat(vec2 c) { return c + vec2(0.5 + 0.5 * mod(c.y, 2.0), 0.5) + (own(c) - 0.5) * 0.42; }
/** Cells like honeycomb, a little uneven: how far to the nearest wall, and the way to it. */
vec3 cells(vec2 p) {
  p.y /= 0.866; vec2 i = floor(p), a = vec2(0.0), b; float best = 9.0, edge = 9.0; vec2 way = vec2(1.0, 0.0); const vec2 S = vec2(1.0, 0.866);
  for (int y = -1; y <= 1; y++) for (int x = -2; x <= 1; x++) { b = (seat(i + vec2(float(x), float(y))) - p) * S; float l = dot(b, b); if (l < best) { best = l; a = b; } }
  for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { b = (seat(i + vec2(float(x), float(y))) - p) * S; vec2 e = b - a; float l = dot(e, e); if (l > 1e-4) { e /= sqrt(l); l = dot(0.5 * (a + b), e); if (l < edge) { edge = l; way = e; } } }
  return vec3(edge, way);
}
/** Rings spreading from drops, each in its own square of \`size\`, at its own time: the slope they give the water. */
vec2 drops(vec2 p, float size, float every) {
  vec2 sum = vec2(0.0), i = floor(p / size); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 c = i + vec2(float(x), float(y)), o = own(c); float t = uTime / every + o.x * 7.0, n = floor(t); t -= n; o = own(c + n * 3.7); if (o.x > 0.62) continue; vec2 d = p - (c + 0.15 + 0.7 * own(c + n * 1.3)) * size; float l = length(d), far = t * size * 0.85, w = (l - far) / (size * 0.085); sum += d / max(l, 0.1) * cos(w * 3.1416 * 1.5) * exp(-w * w * 0.8) * smoothstep(0.0, 0.06, t) * (1.0 - t) * (1.0 - t); }
  return sum;
}
void main() {
  vec3 e = vAt - cameraPosition; float l = length(e); e /= l; vec2 p = vAt.xz; float px = max(fwidth(p.x), fwidth(p.y));
  // how high the salt lies: dry in great slow patches, and never before the gate
  float gate = length((p - vec2(${f3(GATE.x)}, ${f3(GATE.z + 700)})) / vec2(540.0, 1250.0)), lie = fbm(vec3(p * 0.0013, 2.0)) + 0.24 * (fbm(vec3(p * 0.007, 5.0)) - 0.5) - 0.3 * exp(-gate * gate * gate * gate), grain = fbm(vec3(p * 0.23, 1.0)), fine = fbm(vec3(p * 1.1, 4.0));
  vec3 cell = cells(p / 27.0 + 0.35 * (vec2(fbm(vec3(p * 0.03, 3.0)), fbm(vec3(p * 0.03, 8.0))) - 0.5)); float wall = cell.x * 27.0, wide = 1.15 + 1.3 * grain + 2.2 * smoothstep(0.5, 0.64, lie), blur = smoothstep(4.0, 22.0, px);
  float rise = smoothstep(wide + px * 0.7, wide * 0.25, wall), there = smoothstep(0.435, 0.475, lie + 0.05 * (grain - 0.5)), crust = smoothstep(0.545, 0.575, lie + 0.1 * (grain - 0.5) + 0.03 * rise), dry = max(mix(rise, 0.2, blur) * there, crust);
  vec2 slope = cell.yz * rise * (1.0 - rise) * 3.4 * (1.0 - blur) * there + (vec2(grain, fbm(vec3(p * 0.23, 6.0))) - 0.5) * 0.9 * smoothstep(9.0, 1.0, px) + (vec2(fine, fbm(vec3(p * 1.1, 9.0))) - 0.5) * 0.8 * smoothstep(2.0, 0.2, px);
  vec3 f = normalize(vec3(-slope.x, 1.0, -slope.y)); float sun = max(dot(f, uSunWay), 0.0); if (sun > 0.0) sun *= sunAt(vAt + vec3(0.0, 1.0, 0.0));
  vec3 salt = vec3(0.8, 0.76, 0.78) * (0.66 + 0.3 * grain + 0.24 * fine); salt = mix(salt, vec3(0.62, 0.5, 0.52), 0.5 * smoothstep(0.5, 0.7, fbm(vec3(p * 0.012, 7.0)))); vec3 land = lightOn(salt, sun * 1.25, f) * 1.12;
  // the water: what stands over it, shaken a little where drops fell, and at your feet the pale bed through it
  float calm = smoothstep(14.0, 2.0, px); vec2 shake = (drops(p, 74.0, 5.5) * 0.05 + drops(p + 31.0, 31.0, 3.6) * 0.035 * smoothstep(5.0, 1.0, px)) * calm + (vec2(fbm(vec3(p * 0.02, uTime * 0.1)), fbm(vec3(p * 0.02 + 9.0, uTime * 0.1))) - 0.5) * 0.006;
  vec2 uv = vClip.xy / vClip.w * 0.5 + 0.5; uv.y = 1.0 - uv.y; vec3 right = normalize(cross(e, vec3(0.0, 1.0, 0.0))); vec2 ahead = normalize(e.xz + 1e-5); uv += vec2(dot(shake, right.xz), dot(shake, ahead)) * vec2(0.5, -0.8);
  vec3 back = texture2D(uMirror, clamp(uv, 0.001, 0.999)).rgb; float steep = max(-e.y, 0.0), give = mix(0.97, 0.66, smoothstep(0.08, 0.75, steep)); vec3 bed = lightOn(vec3(0.36, 0.42, 0.5) * (0.7 + 0.5 * grain) * (1.0 + 0.5 * smoothstep(3.6, 0.6, wall) * (1.0 - blur)), 0.05, vec3(0.0, 1.0, 0.0));
  vec3 water = back * give + bed * (1.0 - give); float shore = smoothstep(0.0, 0.5, dry) * smoothstep(1.0, 0.5, dry); land *= 1.0 - 0.3 * shore;
  gl_FragColor = vec4(mix(water, held(hazed(land, vAt)), dry * smoothstep(9000.0, 3500.0, l)), 1.0); ${OUT}
}`;
/** Pale rock in beds, salt at its foot. `vOn.x` its own number. */
const ROCK = /* glsl */ `
${HEAD}
void main() {
  vec3 plain = normalize(vFace), f = plain; float l = distance(vAt, cameraPosition), near = smoothstep(900.0, 120.0, l), fine = fbm(vAt * 0.07), grit = fbm(vAt * 0.4); f = normalize(f + 0.8 * (vec3(fine, 0.5, fbm(vAt * 0.07 + 7.0)) - 0.5) + near * 0.8 * (vec3(grit, 0.5, fbm(vAt * 0.4 + 4.0)) - 0.5));
  float bed = fbm(vec3(vAt.xz * 0.003, vAt.y * 0.17 + 0.5 * fine + vOn.x * 5.0)), thin = fbm(vec3(vAt.xz * 0.006, vAt.y * 0.6)); vec3 c = mix(vec3(0.42, 0.35, 0.36), vec3(0.68, 0.6, 0.56), smoothstep(0.36, 0.62, bed)) * (0.66 + 0.4 * thin + 0.3 * grit * near); c *= 1.0 - 0.4 * smoothstep(0.55, 0.75, fbm(vec3(vAt.xz * 0.06, vAt.y * 0.01))) * (1.0 - smoothstep(0.6, 0.9, plain.y));
  c = mix(c, vec3(0.82, 0.78, 0.8) * (0.75 + 0.4 * grit), smoothstep(9.0, 2.0, vAt.y + 9.0 * (fine - 0.5))); float sun = max(dot(f, uSunWay), 0.0); if (sun > 0.0) sun *= sunAt(vAt + plain * 2.5 + uSunWay * 2.0); gl_FragColor = vec4(held(hazed(lightOn(c, sun, f), vAt)), 1.0); ${OUT}
}`;
/** The gate's stone: vOn.x the way round it, y how far out, z how far from its middle plane, w what it is (0 stone, 1 bronze, 2 light). */
const RING = /* glsl */ `
${HEAD}
void main() {
  vec3 plain = normalize(vFace), f = plain; if (vOn.w > 1.5) { gl_FragColor = vec4(hazed(vec3(0.62, 0.98, 1.15), vAt), 1.0); ${OUT} return; }
  float l = distance(vAt, cameraPosition), near = smoothstep(1100.0, 150.0, l), fine = fbm(vAt * 0.06), grit = fbm(vAt * 0.37), front = smoothstep(0.5, 0.8, abs(plain.z)), round = vOn.x * ${f3(GATE.inner + 60)}; f = normalize(f + 0.45 * (vec3(fine, fbm(vAt * 0.06 + 3.0), fbm(vAt * 0.06 + 7.0)) - 0.5) + near * 0.5 * (vec3(grit, fbm(vAt * 0.37 + 4.0), fbm(vAt * 0.37 + 8.0)) - 0.5));
  vec3 c = mix(vec3(0.5, 0.43, 0.42), vec3(0.68, 0.61, 0.57), smoothstep(0.35, 0.65, fbm(vec3(floor(round / 24.0) * 0.7, floor(vOn.y / 22.0) * 1.3, 2.0)) + 0.5 * (fine - 0.5))) * (0.74 + 0.5 * grit * near + 0.25 * (1.0 - near));
  // courses of cut stone, staggered; then on the front long panels with a field of narrow flutes
  float row = vOn.y / 11.0, lay = round / 30.0 + 0.5 * mod(floor(row), 2.0); vec2 g = vec2(abs(fract(lay) - 0.5) * 30.0, abs(fract(row) - 0.5) * 11.0); float px = fwidth(vOn.y) + 0.05, cut = max(smoothstep(14.2 - px, 15.0, g.x), smoothstep(4.9 - px, 5.5, g.y)) * smoothstep(5.0, 1.0, px);
  float band = step(600.5, vOn.y) * step(vOn.y, 634.0) * front, p = fract(round / 97.35) * 97.35, in1 = band * step(7.0, min(p, 97.35 - p)) * step(4.5, min(vOn.y - 600.0, 634.0 - vOn.y)), flute = abs(fract(round / 4.4) - 0.5) * 2.0; cut *= 1.0 - in1; c *= 1.0 - 0.45 * cut; c *= mix(1.0, mix(0.42 + 0.7 * flute, 0.74, smoothstep(1.2, 4.0, px)), in1);
  // where rain has run down it, and the salt that has climbed it
  float run = fbm(vec3(vAt.xz * 0.06, vAt.y * 0.006)); c *= 1.0 - 0.5 * smoothstep(0.5, 0.7, run); if (vOn.w > 0.5) { c = mix(vec3(0.42, 0.24, 0.13), vec3(0.16, 0.34, 0.31), smoothstep(0.42, 0.6, run * 0.6 + 0.4 * fine + 0.1 * (grit - 0.5))) * (0.7 + 0.5 * grit); }
  c = mix(c, vec3(0.82, 0.78, 0.8) * (0.75 + 0.4 * grit), smoothstep(34.0, 6.0, vAt.y + 46.0 * (run - 0.5) + 14.0 * (grit - 0.5)) * 0.9);
  float sun = max(dot(f, uSunWay), 0.0); if (sun > 0.0) sun *= sunAt(vAt + plain * 2.5 + uSunWay * 2.0); vec3 lit = lightOn(c, sun, f);
  // what the line of light throws on the stone beside it
  float off = vOn.y < 575.0 ? 3.0 + min(vOn.z, abs(44.0 - vOn.z)) : max(vOn.y - 577.0, 0.0); lit += c * vec3(0.42, 0.78, 0.95) * (exp(-off / 7.0) * 0.5 + 0.07 * exp(-off / 40.0)); gl_FragColor = vec4(held(hazed(lit, vAt)), 1.0); ${OUT}
}`;

const STONE = 0x9a8c86, PALE = 0xb8aaa2, BRONZE = 0x7a5636, DARK = 0x2a2624, WARM = 0xffb469, PAINTS = [[0x6e3328, 0xa89a88], [0x2f5358, 0xa08f78], [0x8d8375, 0x6a3a2a]];

/** The gate: blocks of stone round half a ring, bronze collars over them, a line of light inside. Some of its outer stone has gone. */
function gateOf(r) {
  const position = [], on = [], tri = (a, b, c, kind) => { for (const [t, q, w] of [a, b, c]) { position.push(GATE.x + Math.cos(t) * q, Math.sin(t) * q, GATE.z + w); on.push(t, q, Math.abs(w), kind); } };
  const sweep = (half, t0, t1, n, kind) => {
    const line = [...half, ...half.slice().reverse().map(([q, w]) => [q, -w])], flat = THREE.ShapeUtils.triangulateShape(line.map(([q, w]) => new THREE.Vector2(q, w)), []);
    for (let i = 0; i < n; i++) { const a = t0 + ((t1 - t0) * i) / n, b = t0 + ((t1 - t0) * (i + 1)) / n; line.forEach(([q, w], k) => { const [s, v] = line[(k + 1) % line.length]; tri([a, q, w], [a, s, v], [b, q, w], kind); tri([b, q, w], [a, s, v], [b, s, v], kind); }); }
    for (const [t, turn] of [[t0, 1], [t1, 0]]) for (const [a, b, c] of flat) { const [p, q, s] = [line[a], line[b], line[c]].map(([x, w]) => [t, x, w]); if (turn) tri(p, s, q, kind); else tri(p, q, s, kind); }
  };
  const inner = [[562, 20], [574, 20], [574, 42], [598, 47], [600, 60], [634, 60]], whole = [[637, 50], [660, 46], [664, 36], [684, 32], [690, 24]], n = 40, gone = new Map([[12, 0], [13, 0], [14, 1], [27, 1], [28, 0], [29, 0], [30, 0], [31, 1], [35, 1]]);
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI, b = ((i + 1) / n) * Math.PI, left = gone.get(i), by = r.range(-1.6, 1.6); sweep([...inner.map(([q, w]) => [q, w + (q > 590 ? by : 0)]), ...whole.slice(0, left === undefined ? 5 : left ? 2 + Math.floor(r.range(0, 1.9)) : 1)], a + 0.0011, b - 0.0011, 5, 0); }
  for (let i = 0; i <= 10; i++) { const t = Math.min(Math.PI - 0.02, Math.max(0.02, (i / 10) * Math.PI)); sweep([[557, 24], [570, 47], [596, 54], [598, 69], [638, 69], [641, 57], [i === 3 || i === 7 ? 650 : 699, 40]], t - 0.017, t + 0.017, 2, 0); sweep([[556, 12], [566, 50], [594, 57], [596, 73], [643, 73], [645, 50]], t - 0.0055, t + 0.0055, 1, 1); }
  for (const w of [-1, 1]) sweep([[576, 43.2], [579.5, 43.2]].map(([q, s]) => [q, s]), 0, Math.PI, 160, 2); sweep([[560.5, 1.6], [562.5, 1.6]], 0, Math.PI, 160, 2);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('aOn', new THREE.Float32BufferAttribute(on, 4)); g.computeVertexNormals(); return g;
}
/** Low islands in one mesh: steep shelves round a worn top. */
function islesOf(list) {
  const position = [], on = [], index = [];
  for (const [i, [x, z, wide, high, n, m]] of list.entries()) { const base = position.length / 3; for (let j = 0; j <= m; j++) for (let k = 0; k < n; k++) { const t = (k / n) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), q = 1.08 * (1 - (j / m) ** 1.5), rim = wide * (0.55 + 0.95 * folds(c * 1.4 + i * 7 + 20, s * 1.4 + i * 3 + 20) + 0.16 * (folds(c * 6 + i + 30, s * 6 + 30) - 0.5)), px = x + c * rim * q, pz = z + s * rim * q, bed = folds(px * 0.011 + 90, pz * 0.011 + 90), lump = high * (0.25 + 1.3 * bed) * ease(1.02, 0.45, q + 0.35 * (bed - 0.5)), shelf = high / 4.5, at = lump / shelf, step = Math.floor(at) + ease(0.45, 1, at - Math.floor(at)); position.push(px, step * shelf - 5 * ease(0.96, 1.06, q), pz); on.push(hashOf(i), 0, 0, 0); }
    for (let j = 0; j < m; j++) for (let k = 0; k < n; k++) { const a = base + j * n + k, b = base + j * n + ((k + 1) % n); index.push(a, a + n, b, b, a + n, b + n); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('aOn', new THREE.Float32BufferAttribute(on, 4)); g.setIndex(index); g.computeVertexNormals(); return g;
}
const hashOf = (i) => (i * 0.618) % 1, lamp = (b, x, y, z, h = 9, size = 1.3) => b.box([x, y + h / 2, z], [0.8, h, 0.8], DARK).box([x, y + h, z], [2.2, 0.5, 2.2], DARK).ball([x, y + h + size, z], size, WARM, 2.6);

/** One foot of the gate: a stepped base, a stair down to the water on its inner side, lamps. */
function foot(b, side) {
  const x0 = GATE.x + side * 625, rise = 3.2, tiers = 15; b.at(x0, 0, GATE.z, side > 0 ? Math.PI : 0);
  for (let i = 0; i < tiers; i++) { const big = i % 5 === 0; b.box([0, i * rise + rise / 2 - (i ? 0 : 2), 0], [330 - i * 11 + (big ? 6 : 0), rise + (i ? 0 : 4), 300 - i * 10 + (big ? 6 : 0)], big ? PALE : STONE); }
  // the long stair toward the middle of the ring, and its landing
  for (let i = 0; i < 24; i++) b.box([112 + i * 5.2, (48 - i * 2) / 2 - 1, 0], [5.4, 48 - i * 2 + 2, 74], i % 8 === 0 ? PALE : STONE); for (const e of [-1, 1]) { b.box([172, 13, e * 42], [136, 30, 9], PALE); for (let i = 0; i < 5; i++) lamp(b, 116 + i * 29, 28, e * 42, 7, 1.5); b.box([246, 10, e * 46], [20, 24, 20], PALE).box([246, 23, e * 46], [24, 3, 24], BRONZE).box([246, 46, e * 46], [11, 44, 11], STONE).box([246, 69, e * 46], [15, 3, 15], BRONZE).ball([246, 75, e * 46], 4.2, WARM, 2.2); }
  b.box([262, 0.5, 0], [60, 5, 120], PALE); for (let i = 0; i < 4; i++) for (const e of [-1, 1]) lamp(b, -118 + i * 62, 16, e * 139, 8, 1.4);
  for (const e of [-1, 1]) for (const k of [-1, 1]) b.box([k * 152, 22, e * 136], [24, 48, 24], PALE).box([k * 152, 47, e * 136], [29, 3.5, 29], BRONZE).box([k * 152, 70, e * 136], [13, 46, 13], STONE).box([k * 152, 94, e * 136], [18, 3, 18], BRONZE).box([k * 152, 100, e * 136], [7, 9, 7], STONE);
}
const QUAD = (a, b, c, d) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...c, ...b, ...d], 3)); g.computeVertexNormals(); return g; }, ONE = new THREE.Matrix4();
/** An old ship, aground: a plated hull with a high bow, its frames showing where plates have gone, decks and engines aft. */
function hulk(b, r, [x, z, yaw, long, roll, pitch, paint, gone]) {
  const L = long / 2, W = long * 0.105, H = long * 0.13, [coat, deck] = PAINTS[paint], n = 30; b.at(x, H * 0.18, z, yaw, pitch, roll);
  const wide = (s) => W * (1 - 0.95 * Math.max(0, (s - 0.25) / 0.75) ** 2.3) * (s < -0.7 ? 1 - 0.9 * (-0.7 - s) : 1), top = (s) => H * (0.5 + 0.5 * Math.max(0, (s - 0.45) / 0.55) ** 1.6 + (s < -0.45 ? 0.16 : 0)), keel = (s) => -H * (0.62 - 0.75 * Math.max(0, (s - 0.5) / 0.5) ** 2.2 - 0.3 * Math.max(0, (-0.75 - s) / 0.25) ** 2);
  const ring = (s, e, k = 1) => { const w = wide(s) * k, t = top(s), q = keel(s); return [[e * w * 0.86, t, s * L], [e * w, t * 0.55 + q * 0.1, s * L], [e * w * 0.97, q * 0.35, s * L], [e * w * 0.7, q * 0.85, s * L], [0, q, s * L]]; };
  for (let i = 0; i < n; i++) { const s0 = -1 + (2 * i) / n, s1 = s0 + 2 / n; for (const e of [-1, 1]) { const p = ring(s0, e), q = ring(s1, e), u = ring(s0, e, 0.96), v = ring(s1, e, 0.96); for (let k = 0; k < 4; k++) { const torn = folds(i * 0.31 + x, k * 0.8 + e * 3 + 40) < 0.24 + gone * 0.75 && k < 3 && i > 2 && i < n - 3, c = k === 0 && i > 4 ? deck : k === 3 ? 0x4a2a22 : coat; if (!torn) b.part(e > 0 ? QUAD(p[k], p[k + 1], q[k], q[k + 1]) : QUAD(p[k + 1], p[k], q[k + 1], q[k]), ONE, c); b.part(e > 0 ? QUAD(u[k + 1], u[k], v[k + 1], v[k]) : QUAD(u[k], u[k + 1], v[k], v[k + 1]), ONE, 0x1c1614); if (torn) { b.beam(p[k], p[k + 1], long * 0.0036, BRONZE, { square: true }); b.beam(p[k + 1], q[k + 1], long * 0.0028, BRONZE, { square: true }); } } if (i % 5 === 0 && i > 1) for (let k = 0; k < 3; k++) b.beam(p[k], p[k + 1], long * 0.005, coat, { square: true }); b.beam(p[0], q[0], long * 0.0045, deck, { square: true }); }
    const a = ring(s0, -1, 1), c = ring(s0, 1, 1), d = ring(s1, -1, 1), f = ring(s1, 1, 1); b.part(QUAD(a[0], d[0], c[0], f[0]).translate(0, -H * 0.05, 0), ONE, deck); }
  { const p = ring(-1, -1), q = ring(-1, 1); for (let k = 0; k < 4; k++) b.part(QUAD(p[k], q[k], p[k + 1], q[k + 1]), ONE, coat); }
  const u = long / 100, aft = top(-0.7); // aft: a block of decks, its bridge, a mast and two tall fins
  b.box([0, aft + 3 * u, -66 * u / 2 - 4 * u], [15 * u, 7 * u, 20 * u], deck).box([0, aft + 8.5 * u, -37 * u], [12 * u, 5 * u, 14 * u], deck).box([0, aft + 12.6 * u, -35 * u], [17 * u, 3.4 * u, 7 * u], PALE).box([0, aft + 12.8 * u, -31.4 * u], [15.6 * u, 1.5 * u, 0.5 * u], DARK).box([0, aft + 15 * u, -36 * u], [8 * u, 1.6 * u, 6 * u], coat);
  for (let k = 0; k < 3; k++) for (const e of [-1, 1]) b.box([e * 7.55 * u, aft + (1.4 + 2 * k) * u, -37 * u], [0.3 * u, 0.7 * u, 17 * u], DARK); b.truss([0, aft + 15 * u, -38 * u], [0, aft + 34 * u, -38 * u], 1.8 * u, 7, BRONZE).beam([-6 * u, aft + 28 * u, -38 * u], [6 * u, aft + 28 * u, -38 * u], 0.3 * u, BRONZE).beam([-4 * u, aft + 32 * u, -38 * u], [4 * u, aft + 32 * u, -38 * u], 0.24 * u, BRONZE);
  for (const e of [-1, 1]) { b.part(QUAD([e * 7 * u, aft, -46 * u], [e * 7 * u, aft, -36 * u], [e * 10 * u, aft + 19 * u, -50 * u], [e * 10 * u, aft + 17 * u, -45 * u]), ONE, coat).part(QUAD([e * 7.6 * u, aft, -36 * u], [e * 7.6 * u, aft, -46 * u], [e * 10.5 * u, aft + 17 * u, -45 * u], [e * 10.5 * u, aft + 19 * u, -50 * u]), ONE, coat); for (const y of [0.3, -3.4]) b.beam([e * 4.3 * u, y * u, -49 * u], [e * 4.3 * u, y * u, -55 * u], 2.3 * u, DARK).beam([e * 4.3 * u, y * u, -54 * u], [e * 4.3 * u, y * u, -56 * u], 2.9 * u, BRONZE); }
  // amidships: hatches, a few boxes of cargo still lashed down, and a crane or two
  const mid = top(0) - 0.6 * u; for (let i = 0; i < 6; i++) { const s = (-17 + i * 8.6) * u; b.box([0, mid + 0.6 * u, s], [13 * u, 1.3 * u, 7 * u], i % 2 ? coat : deck); for (const e of [-1, 0, 1]) if (r.next() < 0.45) b.box([e * 4.3 * u, mid + 2.7 * u, s], [3.9 * u, 3 * u, 6.6 * u], [coat, deck, 0x38545a, 0x8a5a30][Math.floor(r.range(0, 4))]); }
  for (const s of [-13, 12.5]) { const t = r.range(-0.7, 0.7); b.truss([0, mid, s * u], [0, mid + 17 * u, s * u], 2 * u, 5, BRONZE).truss([0, mid + 16 * u, s * u], [Math.sin(t) * 17 * u, mid + (16 + 9 * Math.cos(t * 2)) * u, (s + 13) * u], 1.3 * u, 7, BRONZE).beam([0, mid + 21 * u, s * u], [Math.sin(t) * 17 * u, mid + (16 + 9 * Math.cos(t * 2)) * u, (s + 13) * u], 0.14 * u, DARK).beam([0, mid + 16 * u, s * u], [0, mid + 21.5 * u, s * u], 0.4 * u, BRONZE); }
  b.beam([0, top(0.9), 45 * u], [0, top(0.9) + 9 * u, 46 * u], 0.3 * u, BRONZE);
}

export function createMirror() {
  const r = createRng(11).fork('draft mirror'), object = new THREE.Group(), s = stage({ sky: SKY, sun: SUN, near: [V(-60, 200, GATE.z + 60), 860], wide: [V(300, 100, -900), 3400] });
  const gate = new THREE.Mesh(gateOf(r), s.paint(RING)), list = ISLES.map((m, i) => [...m, m[2] > 250 ? 130 : 110, m[2] > 250 ? 34 : 28]);
  for (let i = 0; i < 26; i++) { const t = r.range(0, 6.283), d = r.range(4200, 13000); list.push([Math.sin(t) * d, -Math.cos(t) * d, r.range(260, 1100), r.range(60, 330), 64, 14]); }
  const isles = new THREE.Mesh(islesOf(list), s.paint(ROCK)), b = builder(); for (const e of [-1, 1]) foot(b, e);
  // a way of lamps through the gate, each on its own stone in the water
  for (let z = GATE.z - 700; z <= GATE.z + 1180; z += 94) for (const e of [-1, 1]) { b.at(GATE.x + e * 92, 0, z).box([0, 0, 0], [9, 3.4, 9], PALE).box([0, 1.9, 0], [6.4, 2, 6.4], STONE); lamp(b, 0, 2, 0, 13, 1.9); }
  for (const a of SHIPS) hulk(b, r, a);
  const built = b.mesh(builtPaint(AIR, s.uniforms, [0.5, 0.44, 0.46], { shadow: SHADOW_TWO, lamps: /* glsl */ `vec3 lampOn(vec3 at, vec3 f) { vec3 q = at - vec3(${f3(GATE.x)}, 0.0, ${f3(GATE.z)}); q.x = abs(q.x); float one = length(vec3(mod(510.0 - q.x + 0.5, 29.0) - 14.5, max(q.y - 34.0, 0.0), abs(q.z) - 42.0)) + max(q.x - 512.0, 0.0) + max(370.0 - q.x, 0.0); return vec3(1.5, 0.72, 0.26) * (exp(-one / 11.0) + 0.3 * exp(-one / 34.0)); }`,
    stain: 'c = mix(c, c * vec3(0.5, 0.34, 0.28) + vec3(0.05, 0.018, 0.008), smoothstep(0.46, 0.66, streak * 0.65 + wear * 0.5) * 0.6); c = mix(c, vec3(0.8, 0.76, 0.78) * (0.7 + 0.5 * wear), smoothstep(16.0, 2.0, vAt.y + 22.0 * (streak - 0.5)) * 0.85);' }));
  // the flat, and what it gives back: the same scene from as far under it, cut off at the water
  const mirror = new THREE.WebGLRenderTarget(1600, 900, { type: THREE.HalfFloatType, samples: 4 }), flat = new THREE.Mesh(new THREE.PlaneGeometry(60000, 60000).rotateX(-Math.PI / 2), s.paint(FLAT, 'varying vec3 vAt, vFace; varying vec4 vOn, vClip; void main() { vOn = vec4(0.0); vFace = normal; vAt = (modelMatrix * vec4(position, 1.0)).xyz; vClip = projectionMatrix * viewMatrix * vec4(vAt, 1.0); gl_Position = vClip; }', { uMirror: { value: mirror.texture } }));
  const eye = new THREE.PerspectiveCamera(), flip = new THREE.Matrix4().makeScale(1, -1, 1), cut = new THREE.Plane(), water = new THREE.Plane(V(0, 1, 0), 0.05), turned = new THREE.Matrix3(), q = new THREE.Vector4(); eye.matrixAutoUpdate = eye.matrixWorldAutoUpdate = false; let busy = false;
  flat.onBeforeRender = (renderer, scene, camera) => {
    if (busy) return; busy = true; const was = renderer.getRenderTarget(); eye.matrixWorld.multiplyMatrices(flip, camera.matrixWorld).multiply(flip); eye.matrixWorldInverse.copy(eye.matrixWorld).invert();
    // its near plane laid along the water (Lengyel's oblique near plane)
    cut.copy(water).applyMatrix4(eye.matrixWorldInverse, turned.getNormalMatrix(eye.matrixWorldInverse)); const m = eye.projectionMatrix.copy(camera.projectionMatrix).elements, c = new THREE.Vector4(...cut.normal.toArray(), cut.constant); q.set((Math.sign(c.x) + m[8]) / m[0], (Math.sign(c.y) + m[9]) / m[5], -1, (1 + m[10]) / m[14]); c.multiplyScalar(2 / c.dot(q)); m[2] = c.x; m[6] = c.y; m[10] = c.z + 1; m[14] = c.w; eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
    flat.visible = false; renderer.setRenderTarget(mirror); renderer.clear(); renderer.render(scene, eye); renderer.setRenderTarget(was); flat.visible = true; busy = false;
  };
  const casts = [gate, built, isles]; object.add(...casts, flat); return s.place(object, casts, casts);
}
