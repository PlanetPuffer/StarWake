// Draft only (see index.js): the city planet at evening, after rain. Blocks stand in rings round one tower that goes up through
// the cloud; one avenue is left open to it. Every block, height and bridge comes from PLAN's numbers and one seed.
import * as THREE from 'three';
import { createCubeBake } from '../cubebake.js';
import { createRng } from '../../core/rng.js';
import { uNoise } from '../roguenoise.js';
import { OUT, PARS, SHADOW, sunPicture } from './kit.js';
import { V, ease, folds, groundPicture, pool } from './shapes.js';

const SUN = V(-0.72, 0.13, 0.5).normalize(), TAU = Math.PI * 2;
/** The tower's place; the rings of blocks: from where, how deep, the street between; the avenue's half width. */
const PLAN = { x: 30, z: -1250, first: 640, deep: 250, street: 96, avenue: 132, rings: 7, seed: 23 };
const polar = (r, a, y = 0) => V(PLAN.x + Math.sin(a) * r, y, PLAN.z + Math.cos(a) * r);
const CLOUD = [560, 850], DUSK = [760, 1020];

const SKY = /* glsl */ `
varying vec3 vDir;
${PARS}
float many(vec3 p) { return fbm(p) * 0.7 + 0.3 * fbm(p * 4.1 + 3.0); }
void main() {
  vec3 d = normalize(vDir); float up = max(d.y, 0.0), by = clamp(0.5 + 0.5 * dot(normalize(d.xz + 1e-5), normalize(uSunWay.xz)), 0.0, 1.0), s = max(dot(d, uSunWay), 0.0);
  vec3 low = mix(vec3(0.16, 0.19, 0.34), vec3(1.05, 0.42, 0.2), pow(max(by, 0.0), 3.0)), mid = mix(vec3(0.07, 0.11, 0.25), vec3(0.42, 0.24, 0.34), pow(max(by, 0.0), 2.5)), high = mix(vec3(0.014, 0.027, 0.085), vec3(0.03, 0.055, 0.15), by);
  vec3 c = mix(mix(low, mid, smoothstep(0.0, 0.16, up)), high, smoothstep(0.1, 0.62, up));
  // the rain's last clouds: long torn banks, their undersides still lit by the sun that has gone
  vec2 q = d.xz / (up + 0.2); vec3 p = vec3(q * vec2(0.62, 0.9), 2.0); p.xy += 1.1 * (vec2(fbm(p * 0.7 + 2.0), fbm(p * 0.7 + 7.0)) - 0.5); float a = many(p), b = many(p + vec3(uSunWay.xz * 0.16, 0.0)), body = smoothstep(0.5, 0.64, a) * smoothstep(0.03, 0.2, up), lit = smoothstep(-0.03, 0.09, a - b);
  vec3 cloud = mix(vec3(0.045, 0.06, 0.13), mix(vec3(0.16, 0.13, 0.26), vec3(1.1, 0.42, 0.26), pow(max(by, 0.0), 1.2)), lit * (0.35 + 0.65 * smoothstep(0.75, 0.2, up)));
  c = mix(c, cloud, body * 0.9);
  float bars = many(vec3(d.x * 1.5, d.y * 24.0, d.z * 1.5)); c = mix(c, mix(vec3(0.09, 0.09, 0.2), vec3(1.3, 0.5, 0.22), by * by), smoothstep(0.54, 0.66, bars) * smoothstep(0.02, 0.06, up) * smoothstep(0.34, 0.14, up) * 0.7);
  float star = n3(vec3(d * 260.0)); c += vec3(0.7, 0.8, 1.0) * smoothstep(0.93, 1.0, star) * smoothstep(0.35, 0.8, up) * (1.0 - body);
  c += vec3(1.0, 0.45, 0.16) * (0.5 * pow(max(s, 0.0), 9.0) + 0.9 * pow(max(s, 0.0), 90.0)) * (1.0 - 0.7 * body);
  c = mix(c, vec3(0.08, 0.08, 0.14), smoothstep(0.0, -0.06, d.y));
  gl_FragColor = vec4(c, 1.0);
}`;

/** The air: a blue distance, the streets' own shine in it, and one bank of cloud that the tower goes through, lit from beneath. */
const AIR = /* glsl */ `
const vec3 TOWER = vec3(${PLAN.x}.0, 0.0, ${PLAN.z}.0);
vec3 neon(vec2 p) { float a = n3(vec3(p * 0.0061, 3.0)), b = n3(vec3(p * 0.0083 + 5.0, 9.0)); return mix(mix(vec3(1.0, 0.5, 0.2), vec3(0.9, 0.2, 0.34), smoothstep(0.6, 0.8, a)), vec3(0.1, 0.55, 0.8), smoothstep(0.52, 0.7, b)); }
float cloudAt(vec3 p) {
  float h = (p.y - ${CLOUD[0]}.0) / ${CLOUD[1] - CLOUD[0]}.0; if (h < 0.0 || h > 1.0) return 0.0;
  float off = length(p.xz - TOWER.xz), cover = 0.1 * smoothstep(1000.0, 260.0, off) + 0.06 * smoothstep(1500.0, 3600.0, off); vec3 q = vec3(p.x + uTime * 5.0, p.y * 1.5, p.z) * 0.0031;
  return smoothstep(0.0, 0.1, cover - 0.06 - 0.16 * abs(h - 0.3) + fbm(q) * 0.66 + 0.34 * fbm(q * 3.7) - 0.5) * smoothstep(0.0, 0.12, h) * smoothstep(1.0, 0.6, h);
}
vec3 clouded(vec3 c, vec3 w, float l) {
  float a = (${CLOUD[0]}.0 - cameraPosition.y) / (abs(w.y) < 1e-4 ? 1e-4 : w.y), b = (${CLOUD[1]}.0 - cameraPosition.y) / (abs(w.y) < 1e-4 ? 1e-4 : w.y), from = max(min(a, b), 0.0), to = min(max(a, b), min(l, 7000.0));
  if (to <= from) return c; float span = to - from, left = 1.0, jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); vec3 sum = vec3(0.0); float stepL = span / 22.0;
  for (int i = 0; i < 22; i++) { vec3 p = cameraPosition + w * (from + stepL * (float(i) + 0.3 + 0.4 * jit)); float d = cloudAt(p); if (d <= 0.0) continue; float h = clamp((p.y - ${CLOUD[0]}.0) / ${CLOUD[1] - CLOUD[0]}.0, 0.0, 1.0), k = 1.0 - exp(-d * stepL * 0.011);
    vec3 under = mix(vec3(0.95, 0.46, 0.2), vec3(0.6, 0.2, 0.3), n3(vec3(p.xz * 0.0019, 2.0))) * exp(-h * 5.5) * (0.55 + 0.9 * smoothstep(1500.0, 200.0, length(p.xz - TOWER.xz))); sum += left * k * (under + mix(vec3(0.055, 0.075, 0.16), vec3(0.24, 0.24, 0.38), h * h) * (1.25 - 0.75 * d)); left *= 1.0 - k; }
  return c * left + sum;
}
vec3 hazed(vec3 lit, vec3 at) {
  vec3 w = at - cameraPosition; float l = length(w); w /= l;
  vec3 air = textureLod(uSky, normalize(vec3(w.x, 0.05 + max(w.y, 0.0) * 0.5, w.z)), 5.0).rgb, c = mix(lit, air * 0.85, (1.0 - exp(-max(l - 200.0, 0.0) / 9000.0)) * 0.95);
  // the shine of the streets hangs low
  float far = min(l, 2600.0), sum = 0.0; for (int i = 0; i < 4; i++) { float y = cameraPosition.y + w.y * far * (float(i) + 0.5) / 4.0; sum += exp(-max(abs(y), 0.0) / 120.0); }
  c += neon(mix(cameraPosition, at, 0.7).xz) * vec3(0.9, 0.8, 1.0) * sum * 0.25 * far / 2600.0 * 0.15;
  return clouded(c, w, l);
}
vec3 lightOn(vec3 c, float sun, vec3 f) { return c * (vec3(4.2, 1.95, 0.8) * sun + mix(vec3(0.05, 0.055, 0.1), vec3(0.17, 0.24, 0.42), f.y * 0.5 + 0.5) + vec3(0.5, 0.2, 0.14) * pow(max(dot(f, normalize(vec3(uSunWay.x, 0.0, uSunWay.z))), 0.0), 2.0) * 0.35); }
vec3 street(vec3 at, vec3 f) { return neon(at.xz + f.xz * 60.0) * (0.75 - 0.25 * f.y) * (0.85 * exp(-max(at.y, 0.0) / 42.0) + 0.13 * exp(-max(at.y, 0.0) / 190.0)); }
float sunOn(vec3 at, vec3 f) { float s = max(dot(f, uSunWay), 0.0) * smoothstep(${DUSK[0]}.0, ${DUSK[1]}.0, at.y); return s > 0.0 ? s * sunAt(at + f * 2.0) : 0.0; }
`;
const HEAD = `varying vec3 vAt, vFace; varying vec2 vU, vSize; varying vec4 vOn;\n${PARS}\n${SHADOW}\n${AIR}\n`;
/** aOn: its own number, its kind (0 windows, 1 ribbons, 2 tall glass, 3 plain, 4 a lamp, 5 shop fronts, 6 a sign), its tone (0 warm, 1 cold), and 1 if round. */
const PUT = /* glsl */ `
attribute vec4 aOn; varying vec3 vAt, vFace; varying vec2 vU, vSize; varying vec4 vOn;
void main() {
  vOn = aOn;
#ifdef USE_INSTANCING
  vec3 s = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); float w = aOn.w > 0.5 ? 3.1416 * s.x : (abs(normal.x) > 0.5 ? s.z : s.x), h = abs(normal.y) > 0.7 ? s.z : s.y;
  vSize = vec2(w, h); vU = uv * vSize; vFace = normalize(mat3(instanceMatrix) * (normal / (s * s))); vAt = (instanceMatrix * vec4(position, 1.0)).xyz;
#else
  vSize = vec2(600.0); vU = uv; vFace = normal; vAt = position;
#endif
  gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0);
}`;
const WALL = /* glsl */ `
${HEAD}
float cellOf(vec2 i, float k) { return n3(vec3(mod(i, 61.0), k)); }
vec3 glowOf(float t) { return t < 0.5 ? mix(vec3(1.0, 0.56, 0.22), vec3(1.0, 0.78, 0.5), t * 2.0) : mix(vec3(0.62, 0.85, 1.0), vec3(0.25, 0.7, 1.0), t * 2.0 - 1.0); }
vec3 signOf(float t) { t = fract(t); return t < 0.2 ? vec3(1.0, 0.16, 0.3) : t < 0.42 ? vec3(0.1, 0.75, 1.0) : t < 0.6 ? vec3(1.0, 0.5, 0.1) : t < 0.78 ? vec3(0.25, 1.0, 0.68) : vec3(0.85, 0.35, 1.0); }
float ink(float d) { float w = fwidth(d) + 0.004; return smoothstep(w, -w, d); }
/** A sign: plain shapes, no words. p: -1 to 1 across its narrower side. */
float figure(vec2 p, vec2 half2, float k) {
  float n = floor(k * 7.0), a = 0.0; vec2 q = p;
  if (half2.y > 2.2) { q.y = mod(p.y + 1.1, 2.2) - 1.1; if (abs(p.y) > half2.y - 0.4) return 0.0; }
  float l = length(q);
  if (n < 1.0) a = ink(abs(l - 0.62) - 0.1) + ink(l - 0.26);
  else if (n < 2.0) a = ink(abs(abs(q.x) + q.y * 0.9) - 0.13) * step(abs(q.y), 0.7) + ink(abs(abs(q.x) + q.y * 0.9 - 0.45) - 0.09) * step(abs(q.y), 0.7);
  else if (n < 3.0) a = ink(max(abs(q.x), abs(q.y)) - 0.66) * step(0.42, fract(q.y * 2.3 + 0.2));
  else if (n < 4.0) a = ink(l - 0.66) * (1.0 - ink(length(q - vec2(0.3, 0.16)) - 0.52));
  else if (n < 5.0) a = ink(abs(q.x - 0.34 * sin(q.y * 2.855)) - 0.12) + ink(abs(q.x + 0.34 * sin(q.y * 2.855)) - 0.12);
  else if (n < 6.0) a = ink(max(abs(q.x) * 0.87 + q.y * 0.5, -q.y) - 0.42) * (1.0 - ink(max(abs(q.x) * 0.87 + q.y * 0.5, -q.y) - 0.22));
  else a = ink(length(vec2(fract(q.x * 1.6 + 0.5) - 0.5, fract(q.y * 1.6 + 0.5) - 0.5)) - 0.3) * step(max(abs(q.x), abs(q.y)), 0.94);
  return min(a, 1.0);
}
void main() {
  vec3 f = normalize(vFace), e = normalize(vAt - cameraPosition), c, burn = vec3(0.0); float seed = vOn.x, kind = vOn.y, l = distance(vAt, cameraPosition), wear = fbm(vAt * 0.03), fine = fbm(vec3(vAt.xz * 0.6, vAt.y * 0.05)), flat1 = smoothstep(0.75, 0.9, abs(f.y)), shine = 0.0;
  vec3 body = mix(mix(vec3(0.1, 0.115, 0.15), vec3(0.25, 0.225, 0.21), fract(seed * 7.3)), vec3(0.07, 0.13, 0.16), step(0.72, fract(seed * 3.1))) * (0.7 + 0.6 * wear) * (0.82 + 0.36 * fine);
  c = body;
  if (kind > 5.5) { vec2 half2 = vSize * 0.5; float n = min(half2.x, half2.y); vec2 p = (vU - half2) / n; half2 /= n; if (half2.x > half2.y) { p = p.yx; half2 = half2.yx; }
    float a = figure(p, half2, seed), edge = ink(0.07 - min(half2.x - abs(p.x), half2.y - abs(p.y))) ; vec3 s = signOf(seed * 13.7), s2 = signOf(seed * 29.1 + 0.3); c = vec3(0.02); burn = n < 1.6 ? s : (s * (a * 1.25 + 0.05) + s2 * edge * 0.7) * (1.0 - flat1); }
  else if (kind > 4.5 && flat1 < 0.5) { vec2 cell = vU / vec2(9.0, 14.0), i = floor(cell), g = fract(cell), w = fwidth(cell); float k = cellOf(i, seed * 50.0), pane = smoothstep(0.03, 0.03 + w.x + 0.02, min(g.x, 1.0 - g.x)) * smoothstep(0.1, 0.1 + w.y, g.y) * smoothstep(0.96, 0.9 - w.y, g.y); vec3 t = k > 0.66 ? signOf(k * 9.0) : glowOf(step(0.5, fract(k * 17.0)) * 0.6 + 0.2);
    burn = t * pane * (0.35 + 0.8 * g.y) * (0.7 + 0.6 * n3(vec3(vU * 0.9, seed * 9.0))) * 0.95; }
  else if (kind > 3.5) burn = (vOn.z < 0.0 ? signOf(-vOn.z) : glowOf(vOn.z)) * 1.35;
  else if (kind > 2.5 || flat1 > 0.5) { vec2 cell = vU / vec2(7.0, 5.0), line = abs(fract(cell) - 0.5), w = fwidth(cell); c *= 1.0 - 0.4 * max(smoothstep(0.47 - w.x, 0.5, line.x), smoothstep(0.47 - w.y, 0.5, line.y)) * smoothstep(0.5, 0.1, max(w.x, w.y)); shine = flat1 * smoothstep(0.45, 0.6, wear) * 0.8; }
  else {
    vec2 size = kind < 0.5 ? vec2(5.6 + 2.6 * fract(seed * 5.0), 6.4) : kind < 1.5 ? vec2(13.0, 6.4) : vec2(4.0, 17.0), cell = vU / size, i = floor(cell), g = fract(cell), w = fwidth(cell) * 0.7; float far = smoothstep(0.25, 0.75, max(w.x, w.y));
    vec2 rim = kind < 0.5 ? vec2(0.2, 0.2) : kind < 1.5 ? vec2(0.03, 0.27) : vec2(0.1, 0.05); float pane = smoothstep(rim.x - w.x, rim.x + w.x, min(g.x, 1.0 - g.x)) * smoothstep(rim.y - w.y, rim.y + w.y, min(g.y, 1.0 - g.y));
    float k = cellOf(i, seed * 50.0), row = cellOf(vec2(3.0, i.y), seed * 50.0 + 7.0), patch1 = n3(vec3(i * 0.16, seed * 31.0)), full = 0.18 + 0.5 * fract(seed * 11.0), on = step(1.0 - full, k * 0.3 + patch1 * 0.7 + 0.16 * step(0.7, row) - 0.03), much = 0.35 + 0.9 * fract(k * 23.0);
    float tone = clamp(vOn.z + 0.5 * step(0.8, fract(k * 41.0)) * (vOn.z < 0.5 ? 1.0 : -1.0), 0.0, 1.0); vec3 t = glowOf(tone);
    // each lit room has a back, sides and a lamp, seen through its pane
    vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), f)), d = vec3(dot(e, side) / size.x, e.y / size.y, max(-dot(e, f), 0.02) / 7.0), hit = (vec3(step(0.0, d.xy), 1.0) - vec3(g, 0.0)) / (d + vec3(equal(d, vec3(0.0))) * 1e-4); float m = min(hit.x, min(hit.y, hit.z)); vec3 at2 = vec3(g, 0.0) + d * m;
    float room = m == hit.z ? 0.6 + 0.35 * cellOf(floor(at2.xy * 4.0) + i * 4.0, 5.0) : m == hit.y ? (d.y > 0.0 ? 0.65 + 1.4 * step(abs(at2.x - 0.5), 0.2) * step(abs(at2.z - 0.45), 0.25) : 0.3) : 0.5; room = mix(room * (1.1 - 0.45 * at2.z), 0.66, smoothstep(0.05, 0.2, max(w.x, w.y)));
    float mean = full * (1.0 - 2.0 * rim.x) * (1.0 - 2.0 * rim.y) * 0.75 * (0.25 + 1.5 * smoothstep(0.35, 0.65, n3(vec3(i * 0.16, seed * 31.0))));
    burn = t * mix(pane * on * much * room, mean * 0.66, far) * 1.15; c = mix(c, vec3(0.022, 0.03, 0.045), pane * (1.0 - far * 0.5)); shine = pane * (kind > 1.5 ? 0.9 : 0.6);
    if (kind > 1.5) c *= 1.0 + 1.2 * (1.0 - pane);
  }
  vec3 lit = lightOn(c, sunOn(vAt, f), f) + c * street(vAt, f) * 2.2, back = reflect(e, f); float rimmed = pow(clamp(1.0 + dot(e, f), 0.0, 1.0), 3.0);
  if (shine > 0.0) { back = normalize(vec3(back.x, abs(back.y), back.z) + 0.03 * (vec3(fine, wear, n3(vAt * 0.1)) - 0.5)); lit += shine * (0.1 + 0.75 * rimmed) * textureLod(uSky, back, 2.0).rgb * mix(smoothstep(-60.0, 420.0, vAt.y), 1.0, 0.3) + shine * smoothstep(${DUSK[0]}.0, ${DUSK[1]}.0, vAt.y) * vec3(3.0, 1.4, 0.55) * pow(max(dot(back, uSunWay), 0.0), 24.0) * 0.5; }
  gl_FragColor = vec4(held(hazed(lit + burn * 0.55, vAt)) + burn * 0.45 * exp(-l / 5000.0) * (1.0 - smoothstep(${CLOUD[0]}.0, ${CLOUD[0] + 60}.0, vAt.y) * smoothstep(${CLOUD[1]}.0, ${CLOUD[1] - 120}.0, vAt.y)), 1.0); ${OUT}
}`;
/** Roads: uv is how far along and how far across (-1 to 1); aOn.x its own number, aOn.y 1 on top, 2 beneath, 3 at its edge. */
const ROAD = /* glsl */ `
${HEAD}
void main() {
  vec3 f = normalize(vFace), burn = vec3(0.0), c = vec3(0.07, 0.075, 0.095) * (0.7 + 0.6 * fbm(vAt * 0.08)); float s = vU.x, q = vU.y, l = distance(vAt, cameraPosition);
  if (vOn.y < 1.5) { float lane = floor((q + 1.0) * 2.0), g = fract((q + 1.0) * 2.0), go = lane < 1.5 ? 1.0 : -1.0, run = (s * go - uTime * (52.0 + 9.0 * lane)) / 46.0, i = floor(run), t = fract(run), on = step(0.34, n3(vec3(mod(i, 59.0), lane * 3.0, vOn.x))), w = fwidth(g);
    burn = (lane < 1.5 ? vec3(1.0, 0.88, 0.66) : vec3(1.0, 0.11, 0.06)) * on * smoothstep(0.1, 0.5, t) * smoothstep(0.62, 0.56, t) * smoothstep(0.12 - w, 0.3, g) * smoothstep(0.88 + w, 0.7, g) * 2.4; burn += vec3(1.0, 0.62, 0.3) * smoothstep(0.93, 0.95, abs(q)) * 1.3; c *= 1.0 + 2.0 * smoothstep(0.06, 0.02, abs(q)); }
  else if (vOn.y > 2.5) burn = vec3(1.0, 0.56, 0.24) * smoothstep(0.35, 0.5, q) * 1.25;
  vec3 lit = lightOn(c, sunOn(vAt, f), f) + c * street(vAt, f) * 2.0 + (vOn.y > 1.5 && vOn.y < 2.5 ? c * vec3(1.0, 0.56, 0.3) * 0.9 * smoothstep(0.4, 1.0, abs(q)) : vec3(0.0));
  gl_FragColor = vec4(held(hazed(lit + burn * 0.5, vAt)) + burn * 0.5 * (1.0 - smoothstep(${CLOUD[0]}.0, ${CLOUD[0] + 60}.0, vAt.y) * smoothstep(${CLOUD[1]}.0, ${CLOUD[1] - 120}.0, vAt.y)), 1.0); ${OUT}
}`;
const LEAF = /* glsl */ `
${HEAD}
void main() {
  vec3 f = normalize(vFace), n = vec3(fbm(vAt * 0.55), fbm(vAt * 0.55 + 5.0), fbm(vAt * 0.55 + 9.0)) - 0.5; f = normalize(f + n * 2.2); float clump = fbm(vAt * 0.9);
  vec3 c = mix(vec3(0.02, 0.06, 0.03), vec3(0.1, 0.19, 0.06), smoothstep(0.35, 0.68, clump)) * (0.8 + 0.5 * vOn.x);
  vec3 lit = lightOn(c, sunOn(vAt, f), f) * 1.3 + c * street(vAt, f) * 1.2 + c * vec3(3.4, 2.1, 0.9) * vOn.z * max(0.35 - 0.65 * f.y, 0.0);
  gl_FragColor = vec4(held(hazed(lit, vAt)), 1.0); ${OUT}
}`;
/** The ground: wet stone and road, which gives back what stands over it (uMirror, drawn from under it). */
const WET = /* glsl */ `
${HEAD}
uniform sampler2D uMirror, uMarks; varying vec4 vClip;
void main() {
  vec3 e = normalize(vAt - cameraPosition); float l = distance(vAt, cameraPosition), mid = fbm(vec3(vAt.xz * 0.011, 1.0)), fine = fbm(vec3(vAt.xz * 0.23, 2.0)); vec2 on = vAt.xz / 5600.0 + 0.5; vec3 mark = texture2D(uMarks, on).rgb * step(max(abs(on.x - 0.5), abs(on.y - 0.5)), 0.499);
  float pud = smoothstep(0.47, 0.56, mid + 0.16 * (fine - 0.5) - 0.05 * mark.g), rough = mix(1.0, 0.12, pud);
  vec2 uv1 = vClip.xy / vClip.w * 0.5 + 0.5; uv1.y = 1.0 - uv1.y; vec2 rip = (vec2(fine, fbm(vec3(vAt.xz * 0.23, 8.0))) - 0.5) * (0.006 + 0.03 * rough) * smoothstep(3000.0, 200.0, l);
  vec3 got = vec3(0.0); float sum = 0.0; for (int i = 0; i < 7; i++) { float k = float(i) / 6.0, w = 1.0 - 0.75 * k; got += w * min(texture2D(uMirror, clamp(uv1 + rip * (1.0 + k) + vec2(0.0, 0.085 * rough * (k - 0.25)), 0.002, 0.998)).rgb, vec3(1.6)); sum += w; } got /= sum;
  float rim = pow(clamp(1.0 + e.y, 0.0, 1.0), 2.0); vec3 stone = mix(vec3(0.03, 0.034, 0.045), vec3(0.085, 0.085, 0.1), mark.g) * (0.6 + 0.8 * fine);
  vec2 tile = abs(fract(vAt.xz / 7.0) - 0.5), w2 = fwidth(vAt.xz / 7.0); stone *= 1.0 - 0.4 * mark.g * max(smoothstep(0.46 - w2.x, 0.5, tile.x), smoothstep(0.46 - w2.y, 0.5, tile.y)) * smoothstep(0.4, 0.1, max(w2.x, w2.y)) * (1.0 - pud);
  vec3 lit = lightOn(stone, 0.0, vec3(0.0, 1.0, 0.0)) + stone * neon(vAt.xz) * 1.6 + mark.r * vec3(0.5, 0.48, 0.42) * 0.5 * (1.0 - 0.6 * pud) + stone * vec3(1.0, 0.6, 0.3) * mark.b * 9.0;
  lit = lit * (1.0 - 0.55 * pud) + got * (0.3 + 0.7 * rim) * mix(0.5, 1.0, pud) * 1.1;
  gl_FragColor = vec4(held(hazed(lit, vAt)), 1.0); ${OUT}
}`;

const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), round = new THREE.CylinderGeometry(0.5, 0.5, 1, 32, 1).translate(0, 0.5, 0), cut = new THREE.CylinderGeometry(0.33, 0.5, 1, 8, 1).translate(0, 0.5, 0), six = new THREE.CylinderGeometry(0.5, 0.5, 1, 6, 1).toNonIndexed().translate(0, 0.5, 0), dome = new THREE.SphereGeometry(0.5, 24, 8, 0, TAU, 0, Math.PI / 2);
six.computeVertexNormals();
const SHAPES = { box, round, cut, six, dome };

/** What is set down, by shape, in the frame last given to `at`: one instanced mesh a shape. */
function yardOf() {
  const lists = Object.fromEntries([...Object.keys(SHAPES), 'leaf', 'far'].map((k) => [k, []])), frame = new THREE.Matrix4(), q = new THREE.Quaternion();
  const self = {
    at(p, yaw) { frame.compose(p, new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), yaw), V(1, 1, 1)); return self; },
    put(shape, [x, y, z], [w, h, d], seed, kind, tone = 0.2, yaw = 0, pitch = 0) { lists[shape].push([new THREE.Matrix4().multiplyMatrices(frame, new THREE.Matrix4().compose(V(x, y, z), q.setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ')), V(w, h, d))), [seed, kind, tone, shape === 'box' ? 0 : 1]]); return self; },
    /** A thin beam from one place to another, in the world. */
    strut(a, b, w, seed, kind = 3, tone = 0.2) { const d = b.clone().sub(a), l = d.length(); lists.box.push([new THREE.Matrix4().compose(a.clone(), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), V(w, l, w)), [seed, kind, tone, 0]]); return self; },
    /** A tree: a stem and lumps of leaf; `lamp` how strongly it is lit from beneath. */
    tree(x, y, z, size, r, lamp = 0.5) { self.put('box', [x, y, z], [size * 0.1, size * 0.8, size * 0.1], 0.3, 3); const p = V(x, 0, z).applyMatrix4(frame), near = Math.hypot(p.x - PLAN.x, p.z - PLAN.z) < 540 || (Math.abs(p.x - PLAN.x) < 260 && p.z > PLAN.z); for (let k = 0; k < 3; k++) self.put(near ? 'leaf' : 'far', [x + r.range(-0.28, 0.28) * size, y + size * (0.55 + 0.24 * k), z + r.range(-0.28, 0.28) * size], [size * (0.5 - 0.1 * k), size * (0.38 - 0.05 * k), size * (0.5 - 0.1 * k)], r.next(), 0, lamp, r.next() * 6); return self; },
    meshes(material, leafy) {
      const lump = (fine) => { const leaf = new THREE.IcosahedronGeometry(1, fine), p = leaf.attributes.position; for (let i = 0; i < p.count; i++) { const v = V().fromBufferAttribute(p, i), k = 0.72 + 0.5 * folds(v.x * 1.7 + 9 + v.y, v.z * 1.7 + 9 - v.y); p.setXYZ(i, v.x * k, v.y * k, v.z * k); } leaf.computeVertexNormals(); return leaf; }, leaves = { leaf: lump(1), far: lump(0) };
      return Object.entries(lists).filter(([, l]) => l.length).map(([name, list]) => { const g = (SHAPES[name] ?? leaves[name]).clone(), m = new THREE.InstancedMesh(g, leaves[name] ? leafy : material, list.length); g.setAttribute('aOn', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((i) => i[1])), 4)); list.forEach(([at], i) => m.setMatrixAt(i, at)); m.userData.leaves = Boolean(leaves[name]); return m; });
    },
  };
  return self;
}

/** One building on a lot `w` by `d` round (x, z) of the block's frame, `h` high: its street front, its body by one of six ways, its roof. */
function building(y, r, x, z, w, d, h, front) {
  const s = r.next(), tone = r.next() < 0.58 ? r.range(0, 0.45) : r.range(0.55, 1), way = Math.floor(r.next() * 6), glass = [0, 1, 2, 0, 1, 2][Math.floor(r.next() * 6)], put = (shape, p, size, kind = glass, t = tone, yaw = 0) => y.put(shape, [x + p[0], p[1], z + p[2]], size, s, kind, t, yaw);
  const trees = (at, W, D, n) => { for (let k = 0; k < n; k++) { const e = r.next() < 0.5 ? -1 : 1, on = r.next() < 0.5; y.tree(x + (on ? e * W * 0.43 : r.range(-0.42, 0.42) * W), at, z + (on ? r.range(-0.42, 0.42) * D : e * D * 0.43), r.range(8, 15), r, r.range(0.2, 0.9)); } };
  const foot = r.range(26, 58); put('box', [0, 0, 0], [w, 15, d], 5).put; put('box', [0, 15, 0], [w + 3, 2.4, d + 3], 3); put('box', [0, 17, 0], [w, foot - 17, d], 1); put('box', [0, foot, 0], [w + 1.5, 1.8, d + 1.5], 3); trees(foot + 1, w, d, 4);
  let top = h, W = w * 0.78, D = d * 0.78;
  const roof = (W2, D2, at) => { put('box', [0, at, 0], [W2 + 1.6, 2, D2 + 1.6], 3); put('box', [W2 * 0.12, at, -D2 * 0.1], [W2 * 0.5, 9, D2 * 0.4], 3); put('box', [-W2 * 0.3, at, D2 * 0.2], [W2 * 0.18, 14, D2 * 0.2], 3); if (r.next() < 0.4) { const up = r.range(20, 70); put('box', [W2 * 0.2, at, 0], [1.4, up, 1.4], 3); put('box', [W2 * 0.2, at + up, 0], [2.6, 2.6, 2.6], 4, -0.1); } };
  if (way === 0) { let at = foot; const n = 2 + Math.floor(r.next() * 3); for (let k = 0; k < n; k++) { const to = foot + (h - foot) * ((k + 1) / n) ** 0.8; put('box', [0, at, 0], [W, to - at, D]); if (s < 0.6) for (let q = -2; q <= 2; q++) { put('box', [q * W * 0.245, at, 0], [3.4, to - at + 5, D + 4.5], 3); put('box', [0, at, q * D * 0.245], [W + 4.5, to - at + 5, 3.4], 3); } put('box', [0, to, 0], [W + 2.4, 2, D + 2.4], 3); if (k < n - 1) trees(to + 1, W, D, 4); at = to; W *= 0.78; D *= 0.78; } W /= 0.78; D /= 0.78; }
  else if (way === 1) { const R = Math.min(W, D); put('round', [0, foot, 0], [R, h - foot, R]); for (let at = foot + 40; at < h; at += r.range(38, 66)) put('round', [0, at, 0], [R + 7, 2.6, R + 7], 3); put('round', [0, h, 0], [R + 9, 4, R + 9], 3); put('round', [0, h + 4, 0], [R * 0.9, 2, R * 0.9], 4); put('dome', [0, h + 6, 0], [R * 0.86, R * 0.6, R * 0.86], 2); W = D = R * 0.5; top = h + R * 0.25; }
  else if (way === 2) { const gap = W * 0.3, a = (W - gap) / 2; for (const e of [-1, 1]) { const hh = e < 0 ? h : h * 0.84; put('box', [e * (gap + a) / 2, foot, 0], [a, hh - foot, D]); put('box', [e * (gap + a) / 2, hh, 0], [a + 2, 2.4, D + 2], 3); put('box', [e * (gap + a) / 2, hh, 0], [a * 0.5, 10, D * 0.4], 3); } for (const t of [0.45, 0.72]) put('box', [0, foot + (h - foot) * t, 0], [gap + 4, 11, D * 0.4], 1); W = a; x -= (gap + a) / 2; }
  else if (way === 3) { let at = foot; while (at < h - 20) { const t = r.range(44, 90), sx = r.range(-0.1, 0.1) * w, sz = r.range(-0.1, 0.1) * d, k = r.range(0.8, 1); put('box', [sx, at, sz], [W * k, Math.min(t, h - at), D * k]); put('box', [sx, at - 2, sz], [W * k * 0.8, 3, D * k * 0.8], 4); at += t + 3; top = at; } top = Math.min(top, h); W *= 0.5; D *= 0.5; }
  else if (way === 4) { const R = Math.min(W, D) * 1.1; put('cut', [0, foot, 0], [R, h - foot, R], 2); put('cut', [0, h, 0], [R * 0.7, 5, R * 0.7], 4); put('cut', [0, h + 4, 0], [R * 0.64, 46, R * 0.64], 2); W = D = R * 0.25; top = h + 50; }
  else { const R = Math.min(W, D) * 1.04; put('six', [0, foot, 0], [R, (h - foot) * 0.66, R]); put('six', [0, foot + (h - foot) * 0.66, 0], [R + 4, 3, R + 4], 3); trees(foot + (h - foot) * 0.66 + 2, R * 0.72, R * 0.72, 5); put('six', [0, foot + (h - foot) * 0.66, 0], [R * 0.66, (h - foot) * 0.34, R * 0.66]); W = D = R * 0.46; }
  roof(W, D, top);
  // edges of light, and signs on the side the avenue sees
  if (way === 0 && r.next() < 0.5) for (const e of [-1, 1]) put('box', [e * w * 0.39, foot, d * 0.39], [1.4, (h - foot) * 0.34, 1.4], 4, r.next() < 0.5 ? tone : -r.next());
  if (front) for (let k = 0; k < 3; k++) if (r.next() < 0.72) { const tall = r.range(28, 92), wide = r.range(9, 17); y.put('box', [x + (front * (w * 0.5 + wide * 0.5 + 1)), r.range(24, Math.min(h * 0.55, 190)), z + r.range(-0.4, 0.4) * d], [wide, tall, 2.2], r.next(), 6); }
  if (front && r.next() < 0.5) y.put('box', [x + front * (w * 0.39 + 1.6), foot + 14 + r.next() * h * 0.25, z], [2, r.range(30, 56), d * r.range(0.3, 0.5)], r.next(), 6);
}

/** The rings of blocks, the far city beyond them, and the bridges. Answers the blocks' corners, for the ground. */
function town(y, r) {
  const blocks = [], { first, deep, street, avenue, rings } = PLAN;
  for (let k = 0; k < rings; k++) {
    const R = first + k * (deep + street) + deep / 2, open = Math.asin((avenue + 4) / (R - deep / 2)), n = Math.max(6, Math.round((TAU * R) / 400)), each = (TAU - 2 * open) / n, gap = (street * 0.82) / R;
    for (let i = 0; i < n; i++) {
      const a0 = open + i * each + (i ? gap / 2 : 0), a1 = open + (i + 1) * each - (i < n - 1 ? gap / 2 : 0), a = (a0 + a1) / 2, W = (a1 - a0) * (R - deep / 2) - 8, mid = polar(R, a); blocks.push([a0, a1, R - deep / 2 - 6, R + deep / 2 + 6]);
      y.at(mid, a); const cols = W > 330 ? 3 : 2, by = Math.min(Math.abs(a), TAU - Math.abs(a)) * R;
      for (let u = 0; u < cols; u++) for (const v of [-1, 1]) {
        const w = W / cols - 14, x = (u - (cols - 1) / 2) * (W / cols), z = v * deep * 0.25, edge = i === 0 && u === 0 ? -1 : i === n - 1 && u === cols - 1 ? 1 : 0, lump = folds(mid.x * 0.0021 + u * 0.6 + 20, mid.z * 0.0021 + v * 0.4 + 20), h = 90 + 430 * ease(0.25, 0.75, lump) * (0.55 + 0.6 * r.next()) + (edge ? 60 : 0) + 70 * ease(900, 200, by);
        building(y, r, x, z, w, deep / 2 - 14, k === 0 ? h * 0.62 : h, edge || (r.next() < 0.3 ? (r.next() < 0.5 ? -1 : 1) : 0));
      }
      // a bridge over the ring street to the next block out, glazed, a garden on its roof
      if (k < rings - 1 && r.next() < 0.6) { const h = r.range(70, 170), x = r.range(-0.3, 0.3) * W; y.put('box', [x, h, deep / 2 + street / 2], [17, 11, street + 60], r.next(), 1, r.next()).put('box', [x, h - 2, deep / 2 + street / 2], [20, 2, street + 60], r.next(), 3).put('box', [x, h + 11, deep / 2 + street / 2], [19, 1.6, street + 60], r.next(), 3); for (let t = -2; t <= 2; t++) y.tree(x + r.range(-4, 4), h + 12, deep / 2 + street / 2 + t * 18, r.range(8, 13), r, 0.5); }
    }
  }
  const past = first + rings * (deep + street);
  for (let i = 0; i < 2600; i++) { const R = past + 60 + 9000 * r.next() ** 1.7, a = r.next() * TAU; if (Math.abs(Math.sin(a) * R) < 170 && Math.cos(a) > 0) continue; const p = polar(R, a), h = 120 + 520 * folds(p.x * 0.0011 + 30, p.z * 0.0011 + 30) ** 2 * (0.6 + r.next()) + (r.next() < 0.03 ? 420 : 0), w = r.range(70, 170); y.at(p, a).put(['box', 'box', 'box', 'six', 'cut', 'round'][i % 6], [0, 0, 0], [w, h, r.range(70, 150)], r.next(), i % 3, r.next()); if (i % 2) y.put('box', [0, h, 0], [w * 0.5, r.range(14, 60), 50], r.next(), i % 4 ? 0 : 3, r.next()); }
  return blocks;
}

const mesh = (position, normal, uv, on, index, material) => { const g = new THREE.BufferGeometry(); for (const [name, data, n] of [['position', position, 3], ['normal', normal, 3], ['uv', uv, 2], ['aOn', on, 4]]) g.setAttribute(name, new THREE.Float32BufferAttribute(data, n)); g.setIndex(index); return new THREE.Mesh(g, material); };
/** A road along `path(t)`, t 0 to 1, in `n` lengths, `wide` to each side and `thick`. */
function roads() {
  const P = [], N = [], U = [], O = [], I = [];
  return {
    lay(path, n, wide, thick, seed) {
      let s = 0, was = null; const rows = [];
      for (let i = 0; i <= n; i++) { const p = path(i / n), q = path(Math.min(1, i / n + 1e-3)).sub(path(Math.max(0, i / n - 1e-3))).normalize(), side = V().crossVectors(q, V(0, 1, 0)).normalize(), up = V().crossVectors(side, q); if (was) s += was.distanceTo(p); was = p; rows.push([p, side, up, s]); }
      // top, edge, underside, edge: [across, up, normal's side, normal's up, kind, its uv's second]
      for (const [a, b, on] of [[[-1, 1, 0, 1, -1], [1, 1, 0, 1, 1], 1], [[1, 1, 1, 0, 1], [1, -1, 1, 0, 0], 3], [[1, -1, 0, -1, 1], [-1, -1, 0, -1, -1], 2], [[-1, -1, -1, 0, 0], [-1, 1, -1, 0, 1], 3]]) {
        const from = P.length / 3; for (const [p, side, up, at] of rows) for (const c of [a, b]) { P.push(...p.clone().addScaledVector(side, c[0] * wide).addScaledVector(up, c[1] * thick / 2).toArray()); N.push(...side.clone().multiplyScalar(c[2]).addScaledVector(up, c[3]).toArray()); U.push(at, c[4]); O.push(seed, on, 0, 0); }
        for (let i = 0; i < n; i++) { const q = from + i * 2; I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
      }
    },
    mesh: (material) => mesh(P, N, U, O, I, material),
  };
}

// The tower: a body of three lobes that turns as it climbs, in lengths with an open garden floor between them.
const turnAt = (y) => y * 0.00115, girth = (y) => 92 + 112 * Math.max(0, 1 - y / 1750) ** 1.5 + 74 * ease(230, 0, y), lobed = (a, y, by = 0.17) => 1 + by * Math.cos(3 * (a - turnAt(y)));
const roadR = (y) => girth(y) * 1.17 + 42 + 150 * ease(120, 0, y), CLIMB = 1560, TURNS = 6.2;
const wound = (t, k) => { const y = 3 + CLIMB * (0.12 * t + 0.88 * t ** 1.25), a = 0.35 + k * Math.PI + t * TURNS * TAU; return polar(roadR(y), a, y); };
function tower(y, r, ways, material) {
  const P = [], N = [], U = [], O = [], I = [];
  const loft = (at, y0, y1, n, kind, seed, tone, lobes = 120) => {
    const from = P.length / 3; for (let j = 0; j <= n; j++) for (let i = 0; i <= lobes; i++) { const h = y0 + (y1 - y0) * (j / n), a = (i / lobes) * TAU, R = at(a, h), e = 0.01, da = (at(a + e, h) - at(a - e, h)) / (2 * e), dy = (at(a, Math.min(y1, h + 1)) - at(a, Math.max(y0, h - 1))) / 2, s = Math.sin(a), c = Math.cos(a), v = V(s * R - c * da, -dy * R, c * R + s * da).normalize();
      P.push(...polar(R, a, h).toArray()); N.push(...v.toArray()); U.push((i / lobes) * 60 * 6.4, h); O.push(seed, kind, tone, 1); }
    const w = lobes + 1; for (let j = 0; j < n; j++) for (let i = 0; i < lobes; i++) { const q = from + j * w + i; I.push(q, q + 1, q + w, q + 1, q + w + 1, q + w); }
  };
  const body = (a, h) => girth(h) * lobed(a, h), lid = (at, h, r0, seed, kind = 3) => loft((a, q) => at(a, h) * (r0 + (1 - r0) * ((h + 0.5 - q) / 0.5)), h, h + 0.5, 1, kind, seed, 0.2);
  // from the plaza to the crown, a garden floor at each joint
  let at = 0, k = 0; while (at < 1840) { const tall = 128 + 10 * (k % 3), to = Math.min(1850, at + tall); loft(body, at, to, 18, k % 5 === 4 ? 1 : 2, 0.37 + 0.011 * k, k % 4 === 2 ? 0.7 : 0.22);
    loft((a, h) => body(a, h) + 7 * Math.sin(((h - to + 4) / 8) * Math.PI) + 1, to - 4, to + 4, 4, 3, 0.9, 0.2); loft((a) => body(a, to) * 0.74, to, to + 17, 1, 5, 0.5 + 0.03 * k, 0.2, 60); lid(body, to + 3, 0.5, 0.3);
    for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU + 0.13 * k, R = body(a, to) * 0.9; y.at(polar(0, 0), 0).tree(Math.sin(a) * R, to + 3, Math.cos(a) * R, r.range(10, 17), r, 1); } for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU, R = body(a, to) * 0.95; y.at(polar(R, a, to), a).put('box', [0, 0, 0], [2.2, 18, 2.2], 0.9, 3); } at = to + 17; k++; }
  // the crown: three leaves that open round a lamp, and a spire
  const leafed = (a, h) => { const t = (h - 1850) / 330; return (girth(1850) * (1 + 0.1 * Math.sin(t * 3)) * (1 - 0.9 * t ** 2.2)) * (1 + (0.17 + 0.5 * t) * Math.cos(3 * (a - turnAt(h)))); };
  loft(leafed, 1850, 2170, 26, 2, 0.61, 0.15, 150); y.at(polar(0, 0), 0).put('round', [0, 1850, 0], [44, 340, 44], 0.5, 4, 0.1).put('cut', [0, 2180, 0], [20, 260, 20], 0.8, 3).put('round', [0, 2440, 0], [2.5, 120, 2.5], 0.8, 3).put('round', [0, 2235, 0], [66, 4, 66], 0.8, 3).put('round', [0, 2232, 0], [60, 3, 60], 0.8, 4, 0.1).put('round', [0, 2310, 0], [42, 4, 42], 0.8, 3).put('round', [0, 2560, 0], [6, 6, 6], 0.8, 4, -0.1);
  // ribs up its three backs, lit along their edge
  for (let i = 0; i < 3; i++) for (let h = 0; h < 1840; h += 46) { const e = (q) => { const a = turnAt(q) + (i * TAU) / 3; return polar(body(a, q) + 4, a, q); }; y.strut(e(h), e(h + 46.5), 7, 0.9); const f = (q) => { const a = turnAt(q) + (i * TAU) / 3; return polar(body(a, q) + 8.4, a, q); }; y.strut(f(h), f(h + 46.5), 1.8, 0.5, 4, 0.1); }
  // the two roads that climb it, each on its arms
  for (const s of [0, 1]) { ways.lay((t) => wound(t, s), 900, 17, 5, 3 + s * 4); for (let i = 6; i < 150; i++) { const p = wound(i / 150, s), a = Math.atan2(p.x - PLAN.x, p.z - PLAN.z), R = body(a, Math.max(0, p.y - 26)); y.strut(polar(R - 4, a, Math.max(0, p.y - 30)), p.clone().setY(p.y - 3), 4.4, 0.85); } }
  // landing decks and hanging gardens, out past the roads
  const DECKS = [[250, 0.5, 66], [405, -0.95, 60], [520, 2.6, 56], [655, 0.9, 52], [930, -0.55, 56], [1120, 1.5, 46], [1290, 0.15, 44], [1480, -1.3, 40], [1010, 3.4, 50]];
  for (const [h, a, R] of DECKS) {
    const out = roadR(h) + 34 + R, c = polar(out, a, h); y.at(c, a).put('round', [0, -6, 0], [R * 2, 6, R * 2], 0.9, 3).put('round', [0, -12, 0], [R * 1.5, 6, R * 1.5], 0.2, 3).put('round', [0, -3.6, 0], [R * 2.012, 1.5, R * 2.012], 0.2, 4, 0.15).put('round', [0, 0, 0], [R * 1.06, 0.5, R * 1.06], 0.2, 4, 0.6).put('round', [0, 0, 0], [R * 1.02, 0.8, R * 1.02], 0.9, 3).put('box', [0, 0.1, 0], [3, 1, R * 0.8], 0.2, 4, 0.15).put('box', [0, -7, -R - 46], [20, 7, 110], 0.9, 3).put('box', [-R * 0.7, 0, -R * 0.35], [22, 13, 30], 0.7, 1, 0.3).put('box', [-R * 0.7, 13, -R * 0.35], [25, 2, 33], 0.7, 3);
    for (const e of [-1, 1]) y.strut(polar(girth(h - 130) * 0.9, a + e * 0.12, h - 130), polar(out - R * 0.2, a + e * 0.06, h - 9), 6, 0.9); for (let i = 0; i < 18; i++) { const t = (i / 18) * TAU; y.put('box', [Math.sin(t) * R * 0.95, 0, Math.cos(t) * R * 0.95], [1.4, 3.5, 1.4], 0.9, 4, i % 2 ? 0.9 : 0.1); }
  }
  const GARDENS = [[330, -0.25, 74], [470, 1.25, 66], [330, 2.2, 70], [740, -1.4, 60], [1010, 0.42, 62], [1200, -0.85, 54], [1390, 0.95, 48], [860, 2.1, 56]];
  for (const [h, a, R] of GARDENS) {
    const out = roadR(h) + 20 + R * 0.8, c = polar(out, a, h); y.at(c, a).put('round', [0, -5, 0], [R * 2, 6, R * 2], 0.9, 3).put('round', [0, -2.6, 0], [R * 2.012, 1.6, R * 2.012], 0.2, 4, 0.1).put('round', [0, -16, 0], [R * 1.3, 11, R * 1.3], 0.85, 3).put('box', [0, -9, -R - 30], [26, 8, 90], 0.9, 3); for (const e of [-1, 1]) y.strut(polar(girth(h - 120) * 0.9, a + e * 0.1, h - 120), polar(out, a + e * 0.06, h - 10), 6, 0.9);
    for (let i = 0; i < 30; i++) { const t = r.next() * TAU, q = R * 0.86 * Math.sqrt(r.next()); y.tree(Math.sin(t) * q, 0, Math.cos(t) * q, r.range(13, 30), r, 1); } for (let i = 0; i < 34; i++) { const t = (i / 34) * TAU, long = r.range(10, 52); for (let g = 0; g < 3; g++) y.put('leaf', [Math.sin(t) * R * 1.01, -3 - long * (g / 3), Math.cos(t) * R * 1.01], [6 - g, long * 0.25 + 3, 6 - g], r.next(), 0, 0.5); }
  }
  return mesh(P, N, U, O, I, material);
}

/** What flies in lanes: aLane: ring radius or 0, height, where on it (0 to 1), how fast; `aOff` its own little offsets. */
const FLY = /* glsl */ `
attribute vec4 aLane; attribute vec3 aOff; uniform float uTime; varying vec3 vAt, vFace; varying vec2 vU, vSize; varying vec4 vOn;
void main() {
  float go = sign(aLane.w), t = aLane.z + uTime * aLane.w; vec3 on, way, mid = vec3(${PLAN.x}.0, 0.0, ${PLAN.z}.0);
  if (aLane.x > 0.0) { float a = t * 6.28318; way = vec3(cos(a), 0.0, -sin(a)) * go; on = mid + vec3(sin(a), 0.0, cos(a)) * (aLane.x + aOff.x); } else { float a = -aLane.x; way = vec3(sin(a), 0.0, cos(a)) * go; on = mid + vec3(sin(a), 0.0, cos(a)) * (aLane.x > -0.1 ? 600.0 + fract(t) * 1050.0 : 700.0 + fract(t) * 7000.0) + vec3(cos(a), 0.0, -sin(a)) * aOff.x; }
  on.y += aLane.y + aOff.y; vec3 side = vec3(way.z, 0.0, -way.x), p = position * vec3(6.0, 2.8, 15.0 * aOff.z); vAt = on + side * p.x + vec3(0.0, p.y, 0.0) + way * p.z; vFace = side * normal.x + vec3(0.0, normal.y, 0.0) + way * normal.z; vOn = vec4(normal, aOff.z); vU = uv; vSize = vec2(1.0); gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0);
}`;
const FLYER = `${HEAD}\nvoid main() { float l = distance(vAt, cameraPosition); vec3 burn = vOn.z > 0.5 ? vec3(1.0, 0.9, 0.7) * 2.6 * smoothstep(0.3, 0.42, abs(vU.x - 0.5)) : vOn.z < -0.5 ? vec3(1.0, 0.1, 0.05) * 2.4 * smoothstep(0.2, 0.1, abs(vU.y - 0.6)) : vec3(0.35, 0.75, 1.0) * smoothstep(0.22, 0.14, abs(vU.y - 0.35)) * (1.0 - abs(vOn.y)) * 0.9; vec3 c = vec3(0.12, 0.13, 0.16); gl_FragColor = vec4(held(hazed(lightOn(c, 0.0, normalize(vFace)) + c * street(vAt, normalize(vFace)), vAt)) + burn * (0.6 + 1.4 * smoothstep(300.0, 1800.0, l)) * exp(-l / 6000.0), 1.0); ${OUT} }`;
function flyers(r, material) {
  const lanes = [], off = [], g = new THREE.BoxGeometry(1, 1, 1, 1, 1, 3);
  const lane = (radius, high, n, speed) => { for (let i = 0; i < n; i++) { lanes.push(radius, high, (i + r.range(-0.35, 0.35)) / n, speed); off.push(r.range(-9, 9), r.range(-5, 5), r.range(0.7, 1.5)); } };
  const mid = (k) => PLAN.first + k * (PLAN.deep + PLAN.street) - PLAN.street / 2; for (const [k, h, n, s] of [[0, 272, 46, 0.018], [0, 296, 40, -0.016], [1, 250, 90, 0.012], [2, 300, 110, -0.009], [3, 330, 130, 0.008], [4, 290, 130, -0.006], [5, 360, 150, 0.006]]) lane(mid(k), h, n, s);
  lane(2300, 470, 150, -0.005); lane(1150, 520, 120, 0.009); lane(1700, 480, 140, -0.006); for (const [a, h, n, s] of [[0.0001, 270, 24, 0.03], [0.0002, 292, 24, -0.03], [0.62, 400, 130, 0.01], [5.55, 430, 130, -0.01], [2.2, 380, 110, 0.01], [3.9, 420, 110, -0.01]]) lane(-a, h, n, s);
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const front = p.getZ(i) > 0.1, top = p.getY(i) > 0; p.setX(i, p.getX(i) * (front ? 0.6 : 1) * (top ? 0.7 : 1)); if (top) p.setY(i, Math.abs(p.getZ(i)) < 0.2 ? 0.62 : front ? 0.05 : 0.3); } g.computeVertexNormals();
  const m = new THREE.InstancedMesh(g, material, lanes.length / 4); g.setAttribute('aLane', new THREE.InstancedBufferAttribute(new Float32Array(lanes), 4)); g.setAttribute('aOff', new THREE.InstancedBufferAttribute(new Float32Array(off), 3)); return m;
}

/** Everything under one group: `object`, `update(time, camera)`; `bake(renderer)` once before. */
export function createCity() {
  const r = createRng(PLAN.seed).fork('draft city'), object = new THREE.Group(), uTime = { value: 0 }, ball = new THREE.SphereGeometry(1000, 48, 24);
  const sky = createCubeBake(ball, { vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: SKY, uniforms: { uNoise, uSunWay: { value: SUN }, uSky: { value: null }, uTime } }, null, { face: 2048, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const sun = sunPicture(SUN, V(PLAN.x, 1500, PLAN.z), 1100), mirror = new THREE.WebGLRenderTarget(1200, 675, { type: THREE.HalfFloatType }), uniforms = { uNoise, uSky: { value: sky.texture }, uSunWay: { value: SUN }, uTime, ...sun.uniforms };
  const paint = (fragmentShader, vertexShader = PUT, more = {}) => new THREE.ShaderMaterial({ uniforms: { ...uniforms, ...more }, vertexShader, fragmentShader }), walls = paint(WALL), y = yardOf(), ways = roads(), blocks = town(y, r), great = tower(y, r, ways, walls);
  // a road on legs round the second ring, and a garden bridge over the avenue
  const ring = PLAN.first + PLAN.deep + PLAN.street / 2; ways.lay((t) => polar(ring + 4, t * TAU, 64 + 12 * Math.sin(t * TAU * 3)), 360, 19, 6, 11); for (let i = 0; i < 64; i++) { const a = (i / 64) * TAU + 0.05; if (Math.abs(Math.sin(a) * ring) > 90 || Math.cos(a) < 0) y.strut(polar(ring, a), polar(ring, a, 60 + 12 * Math.sin(a * 3)), 9, 0.9); }
  for (const [R, h] of [[PLAN.first + PLAN.deep + PLAN.street + 130, 84]]) { const arch = (x) => h + 26 * (1 - (x / 150) ** 2), c = polar(R, 0); y.at(c, 0); for (let i = -14; i < 14; i++) { const x = i * 10.8 + 5.4, p = Math.atan(0.0023 * x) ; y.put('box', [x, arch(x) - 5, 0], [11.4, 6, 44], 0.9, 3).put('box', [x, arch(x) - 3, 22.3], [11.4, 1.4, 1], 0.2, 4, 0.1).put('box', [x, arch(x) - 3, -22.3], [11.4, 1.4, 1], 0.2, 4, 0.1).put('box', [x, arch(x) - 16, 0], [3, 12, 30], 0.85, 3, 0.2, 0, p * 0); for (const e of [-1, 1]) y.tree(x + r.range(-3, 3), arch(x) + 1, e * r.range(10, 18), r.range(11, 21), r, 1); } for (const e of [-1, 1]) y.strut(c.clone().add(V(e * 150, 20, 0)), c.clone().add(V(e * 40, arch(40) - 12, 0)), 12, 0.85); }
  // the avenue's own trees and lamps
  y.at(polar(0, 0), 0); for (let R = 560; R < 3000; R += 34) for (const e of [-1, 1]) { const x = e * (PLAN.avenue - 20); y.tree(x + r.range(-3, 3), 0, R, r.range(15, 24), r, 0.9).put('box', [e * (PLAN.avenue - 38), 0, R + 17], [1, 22, 1], 0.9, 3).put('box', [e * (PLAN.avenue - 42), 22, R + 17], [11, 1.2, 2.4], 0.2, 4, 0.15); }
  const placed = y.meshes(walls, paint(LEAF)), road = ways.mesh(paint(ROAD)), fly = flyers(r, paint(FLYER, FLY));
  const marks = groundPicture(4096, 2800, (ctx) => {
    const sector = ([a0, a1, r0, r1], grow = 0) => { ctx.beginPath(); ctx.arc(PLAN.x, PLAN.z, r1 + grow, Math.PI / 2 - a0 + grow / r1, Math.PI / 2 - a1 - grow / r1, true); ctx.arc(PLAN.x, PLAN.z, r0 - grow, Math.PI / 2 - a1 - grow / r0, Math.PI / 2 - a0 + grow / r0); ctx.closePath(); };
    for (const b of blocks) { sector(b, 9); ctx.fillStyle = '#504000'; ctx.fill(); sector(b, 7); ctx.fillStyle = '#00ff00'; ctx.fill(); }
    ctx.fillStyle = '#00ff00'; ctx.beginPath(); ctx.arc(PLAN.x, PLAN.z, 420, 0, TAU); ctx.fill(); for (const e of [-1, 1]) ctx.fillRect(PLAN.x + e * (PLAN.avenue - 22) - 20, PLAN.z + 460, 40, 2600);
    ctx.strokeStyle = '#c00000'; ctx.lineWidth = 3; ctx.setLineDash([26, 30]); for (const x of [-45, 45]) { ctx.beginPath(); ctx.moveTo(PLAN.x + x, PLAN.z + 440); ctx.lineTo(PLAN.x + x, PLAN.z + 4000); ctx.stroke(); } for (let k = 0; k <= PLAN.rings; k++) { ctx.beginPath(); ctx.arc(PLAN.x, PLAN.z, PLAN.first + k * (PLAN.deep + PLAN.street) - PLAN.street / 2, 0, TAU); ctx.stroke(); }
    ctx.setLineDash([]); ctx.lineWidth = 4; for (const q of [436, 300, 292]) { ctx.beginPath(); ctx.arc(PLAN.x, PLAN.z, q, 0, TAU); ctx.stroke(); } for (let R = 577; R < 3000; R += 34) for (const e of [-1, 1]) pool(ctx, PLAN.x + e * (PLAN.avenue - 46), PLAN.z + R, 44, [0, 0, 255], 0.8);
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(40000, 40000).rotateX(-Math.PI / 2), paint(WET, 'varying vec3 vAt, vFace; varying vec2 vU, vSize; varying vec4 vOn, vClip; void main() { vAt = (modelMatrix * vec4(position, 1.0)).xyz; vFace = normal; vU = uv; vSize = vec2(1.0); vOn = vec4(0.0); gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); vClip = gl_Position; }', { uMirror: { value: mirror.texture }, uMarks: { value: marks } }));
  const over = new THREE.Mesh(ball, new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms, vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0)).xyww; }', fragmentShader: `varying vec3 vDir;\n${PARS}\n${SHADOW}\n${AIR}\nvoid main() { vec3 d = normalize(vDir); gl_FragColor = vec4(clouded(textureLod(uSky, d, 0.0).rgb, d, 1e6), 1.0); ${OUT} }` })); over.renderOrder = 100;
  // what the wet ground gives back: the same scene from as far under it
  const eye = new THREE.PerspectiveCamera(), flip = new THREE.Matrix4().makeScale(1, -1, 1); eye.matrixAutoUpdate = eye.matrixWorldAutoUpdate = false; let busy = false;
  ground.onBeforeRender = (renderer, scene, camera) => {
    if (busy) return; busy = true; const was = renderer.getRenderTarget(), still = [ground, ...placed.filter((m) => m.userData.leaves)]; for (const m of still) m.visible = false; eye.projectionMatrix.copy(camera.projectionMatrix); eye.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    eye.matrixWorld.multiplyMatrices(flip, camera.matrixWorld).multiply(flip); eye.matrixWorldInverse.copy(eye.matrixWorld).invert(); renderer.setRenderTarget(mirror); renderer.clear(); renderer.render(scene, eye); renderer.setRenderTarget(was); for (const m of still) m.visible = true; busy = false;
  };
  object.add(great, road, ...placed, fly, ground, over); object.traverse((o) => { o.frustumCulled = false; });
  return { object, sun: SUN, bake(renderer) { sky.bake(renderer); sun.draw(renderer, [great, road, ...placed]); }, update(time) { uTime.value = time; } };
}
