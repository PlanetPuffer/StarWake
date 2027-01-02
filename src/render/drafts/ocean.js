// Draft: an ocean world. Towers of rock out of a real swell, arches to fly through, a storm's shelf cloud down one side and
// a low gold sun through the gap on the other; between four of the towers a harbour on legs, and the long tide wall whose
// wheels once gave it power. Everything is set down from the numbers in the lists below.
import * as THREE from 'three';
import { createRng } from '../../core/rng.js';
import { DROPSHIP_PAINTS, hullPalette, tenderPalette } from '../../gen/palettes.js';
import { planLander, planShip } from '../../gen/shipplan.js';
import { uNoise } from '../roguenoise.js';
import { buildShipMesh } from '../ships.js';
import { OUT, PARS, SHADOW, builder, builtPaint, paintedSky, sunPicture } from './kit.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), glsl = (v) => `vec3(${v.toArray().map((n) => n.toFixed(5)).join(',')})`;
const SUN = V(0.66, 0.15, -0.74).normalize(), GOLD = 'vec3(2.5, 1.45, 0.62)';
/** The towers: [x, z, radius, height]; the harbour hangs between the first four. */
const STACKS = [[-172, -214, 60, 345], [156, -236, 56, 300], [-196, 92, 58, 232], [176, 84, 46, 176], [-375, 235, 70, 430], [-640, -300, 72, 350], [-330, -700, 56, 240], [40, -900, 84, 430], [420, -980, 54, 270], [960, -820, 86, 330], [-1050, -1150, 120, 540], [-1350, -250, 96, 420], [1500, -1500, 110, 430], [620, 560, 66, 320], [-620, 900, 90, 380], [-80, 1250, 70, 300], [1300, 300, 90, 400], [-246, 128, 20, 62], [232, -268, 18, 54], [-318, 318, 22, 74], [104, -846, 26, 120], [-700, -250, 26, 130]];
/** The arches: a foot, the other foot, height, thickness. */
const ARCHES = [[[470, -400], [545, -190], 255, 40], [[-760, -720], [-500, -830], 210, 38], [[-420, 560], [-560, 400], 170, 30]];
/** The tide wall, from the harbour out to sea. */
const WALL = Array.from({ length: 27 }, (_, i) => { const t = i / 26; return V(214 + 560 * t, 0, 62 - 150 * t - 190 * t * t); });
const WHEELS = [3, 6, 9, 12, 15, 18, 21, 24];

const hash = (a, b = 0, c = 0) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };
const mix = (a, b, t) => a + (b - a) * t, soft = (t) => t * t * (3 - 2 * t), ease = (v, a, b) => soft(Math.min(1, Math.max(0, (v - a) / (b - a))));
function noise(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = soft(x - i), v = soft(y - j), w = soft(z - k), h = (a, b, c) => hash(i + a, j + b, k + c);
  return mix(mix(mix(h(0, 0, 0), h(1, 0, 0), u), mix(h(0, 1, 0), h(1, 1, 0), u), v), mix(mix(h(0, 0, 1), h(1, 0, 1), u), mix(h(0, 1, 1), h(1, 1, 1), u), v), w);
}

/** How far the rock stands out at a place, in parts of its thickness: lobes, upright joints, and ledges where the beds differ. */
function carved(x, y, z, r) {
  const k = 60 / r, lobe = noise(x * 0.017 * k, y * 0.0025, z * 0.017 * k + 9) - 0.5, face = noise(x * 0.042 * k + 3, y * 0.0045, z * 0.042 * k) * 5, panel = (Math.floor(face) + ease(face - Math.floor(face), 0.3, 0.7)) / 5 - 0.5, joint = Math.abs(noise(x * 0.05 * k, y * 0.006, z * 0.05 * k) - 0.5), crack = Math.abs(noise(x * 0.12 * k + 5, y * 0.014, z * 0.12 * k) - 0.5), bed = y + 34 * noise(x * 0.016, 3, z * 0.016), n = Math.floor(bed / 23), f = bed / 23 - n, here = ease(noise(x * 0.03, y * 0.012, z * 0.03 + 30), 0.4, 0.7);
  const ledge = mix(hash(n), hash(n + 1), ease(f, 0.8, 1)) - 0.5, small = noise(x * 0.13, y * 0.2, z * 0.13) - 0.5;
  return 0.5 * lobe + 0.72 * panel - 0.3 * ease(0.15 - joint, 0, 0.15) - 0.14 * ease(0.12 - crack, 0, 0.12) + 0.13 * ledge * here + 0.12 * small + 0.36 * Math.exp(-Math.max(y, 0) / 16) - 0.1 * Math.exp(-(((y - 7) / 5) ** 2));
}
/** A tube of rock along `path(t)`, `thick(t)` of `r`, closed at its far end where `thick` comes to nothing. */
function rock(out, path, thick, r, rings, round, turf = 0, cut = 1) {
  const first = out.at.length / 3, a = V(0, 0, 0), b = V(0, 0, 0), side = V(0, 0, 0), over = V(0, 0, 0);
  for (let i = 0; i <= rings; i++) {
    const t = i / rings, mid = path(t);
    a.copy(path(Math.max(0, t - 0.01))); b.copy(path(Math.min(1, t + 0.01))).sub(a).normalize();
    side.crossVectors(b, Math.abs(b.z) > 0.9 ? V(1, 0, 0) : V(0, 0, 1)).normalize(); over.crossVectors(side, b);
    for (let j = 0; j < round; j++) {
      const q = (j / round) * 6.28319, way = side.clone().multiplyScalar(Math.cos(q)).addScaledVector(over, Math.sin(q)), p = mid.clone().addScaledVector(way, r), w = thick(t);
      p.copy(mid).addScaledVector(way, r * w * (1 + cut * carved(p.x, p.y, p.z, r)));
      if (w < 0.9 && t > 0.5) p.y += 7 * (noise(p.x * 0.06, 1, p.z * 0.06) - 0.5);
      out.at.push(p.x, p.y, p.z); out.turf.push(t * turf);
      if (i < rings) { const o = first + i * round, n = (j + 1) % round; out.index.push(o + j, o + n, o + round + j, o + n, o + round + n, o + round + j); }
    }
  }
}
function rocks() {
  const out = { at: [], index: [], turf: [] };
  STACKS.forEach(([x, z, r, h], i) => {
    const lean = (hash(i, 5) - 0.5) * 0.12, main = i < 5, small = r < 30;
    // The last tenth of the rings is the top, drawn in to the middle and a little domed.
    rock(out, (t) => { const u = Math.min(t / 0.9, 1), v = Math.max(0, (t - 0.9) / 0.1); return V(x + lean * h * u, -14 + (h + 14) * u + r * 0.16 * Math.sin(v * 1.57), z - lean * 0.6 * h * u); }, (t) => (t <= 0.9 ? 1.16 - 0.46 * (t / 0.9) ** 0.8 : 0.7 * Math.max(0, Math.cos(((t - 0.9) / 0.1) * 1.5708)) ** 0.45), r, main ? 190 : small ? 46 : 96, main ? 130 : small ? 36 : 72, 1);
  });
  for (const [[x, z], [u, w], h, r] of ARCHES) rock(out, (t) => { const q = t * Math.PI, c = (1 - Math.cos(q)) / 2; return V(mix(x, u, c), -16 + h * Math.sin(q) ** 0.72, mix(z, w, c)); }, (t) => 0.86 + 0.8 * Math.abs(Math.cos(t * Math.PI)) ** 5, r, 170, 84, 0, 0.45);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(out.at, 3));
  g.setAttribute('aTurf', new THREE.Float32BufferAttribute(out.turf, 1)); // how near the top: the grass hangs over the edge there
  g.setIndex(out.index);
  g.computeVertexNormals();
  return g;
}

/** How far the nearest rock or wall is over the water, to 120, as a picture of the sea round the harbour. */
const WIDE = 3200, FINE = 640;
function shore() {
  const data = new Uint8Array(FINE * FINE), feet = [...STACKS.map(([x, z, r]) => [x, z, r * 1.36]), ...ARCHES.flatMap(([a, b, , r]) => [[...a, r * 1.7], [...b, r * 1.7]]), ...WALL.map((p) => [p.x, p.z, 11])];
  for (let j = 0; j < FINE; j++) for (let i = 0; i < FINE; i++) {
    const x = ((i + 0.5) / FINE - 0.5) * WIDE, z = ((j + 0.5) / FINE - 0.5) * WIDE;
    let d = 120;
    for (const [u, w, r] of feet) d = Math.min(d, Math.hypot(x - u, z - w) - r);
    data[j * FINE + i] = Math.max(0, d) * 2.125;
  }
  const map = new THREE.DataTexture(data, FINE, FINE, THREE.RedFormat);
  map.minFilter = map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

const SKYWARD = /* glsl */ `
varying vec3 vDir;
${PARS}
const vec3 SUN = ${glsl(SUN)};
// The storm, in kilometres: a shelf with a lip out in front, in tiers, and a dark hollow under it.
float storm(vec3 p) {
  float s = dot(p.xz, normalize(vec2(-0.99, -0.16))) - 1.15 + 0.5 * (fbm(vec3(p.z * 0.22, 1.0, 4.0)) - 0.5), y = p.y - 0.34;
  float front = 1.15 * y - 0.085 * sin(y * 24.0 + 9.0 * fbm(p * 0.4)) * smoothstep(1.3, 0.1, y), under = y - 0.2 * smoothstep(0.1, 1.2, s);
  float n = fbm(p * 1.5) * 0.62 + fbm(p * 5.0 + 3.0) * 0.38 - 0.5;
  return smoothstep(0.0, 0.14, min(min(s - front, under), 2.9 - y) + n * (0.34 + 1.25 * smoothstep(0.15, 1.1, y)));
}
void main() {
  vec3 d = normalize(vDir);
  float sun = max(dot(d, SUN), 0.0), near = max(dot(normalize(d.xz + 1e-5), normalize(SUN.xz)), 0.0), up = max(d.y, 0.0), low = exp(-up * 7.0), west = smoothstep(0.35, -0.75, d.x);
  vec3 c = mix(vec3(0.05, 0.12, 0.19), vec3(0.17, 0.27, 0.32), exp(-up * 2.6)) * (0.65 + 0.35 * near);
  c = mix(c, mix(vec3(0.2, 0.23, 0.23), vec3(0.62, 0.36, 0.15), near * near), low * (0.35 + 0.6 * near));
  c += vec3(0.5, 0.27, 0.09) * pow(max(sun, 0.0), 9.0) * 0.6 + vec3(1.0, 0.66, 0.3) * 0.7 * pow(max(sun, 0.0), 90.0);
  // Broken cloud high over the gap, its undersides gold.
  vec2 on = d.xz / (up + 0.09);
  float big = fbm(vec3(on * 0.16, 2.0)), fine = fbm(vec3(on * 0.62 + big * 1.5, 5.0)), thin = fbm(vec3(on * 2.1, 8.0)), veil = big * 0.62 + fine * 0.34 + thin * 0.14, cover = smoothstep(0.47, 0.64, veil) * smoothstep(0.0, 0.07, up);
  vec2 to = normalize(SUN.xz);
  float other = fbm(vec3((on + to * 0.7) * 0.16, 2.0)) * 0.62 + fbm(vec3((on + to * 0.35) * 0.62 + big * 1.5, 5.0)) * 0.34 + thin * 0.14, rim = clamp((veil - other) * 7.0 + 0.45, 0.0, 1.0);
  c = mix(c, mix(vec3(0.1, 0.13, 0.17), vec3(0.95, 0.5, 0.22) * (0.35 + 0.85 * near), rim * (0.25 + 0.75 * exp(-up * 2.2))), cover * 0.88);
  // Long rays out of the gap.
  vec3 a = normalize(cross(SUN, vec3(0.0, 1.0, 0.0))), b = cross(a, SUN);
  float turn = atan(dot(d, b), dot(d, a));
  c += vec3(0.5, 0.3, 0.13) * smoothstep(0.46, 0.66, fbm(vec3(cos(turn) * 2.6, sin(turn) * 2.6, 3.0))) * smoothstep(0.72, 0.97, sun) * 0.34 * smoothstep(-0.02, 0.1, up);
  // Rain under the storm: shafts that lean, lighter and darker.
  float side = atan(d.x, -d.z), fall = fbm(vec3(side * 3.1 + up * 1.1, 1.0, 1.0)) * 0.6 + fbm(vec3(side * 13.0 + up * 4.0, up * 1.3, 6.0)) * 0.4, rain = smoothstep(-0.02, -0.42, side) * smoothstep(-2.9, -2.2, side);
  c = mix(c, mix(vec3(0.03, 0.055, 0.07), vec3(0.25, 0.3, 0.29), smoothstep(0.6, 0.38, fall)), rain * (0.5 + 0.45 * smoothstep(0.36, 0.6, fall)) * smoothstep(0.6, 0.1, up));
  float clear = 1.0;
  vec3 cloud = vec3(0.0);
  for (int i = 0; i < 84; i++) {
    float s = 0.5 * exp(0.044 * float(i)) - 0.2 + 0.02 * n3(d * 900.0);
    vec3 p = d * s;
    if (p.y < 0.0 || p.y > 3.6) continue;
    float thick = storm(p);
    if (thick < 0.01) continue;
    float lit = exp(-3.2 * storm(p + SUN * 0.1) - 2.6 * storm(p + SUN * 0.3) - 1.2 * storm(p + SUN * 0.8)), below = smoothstep(0.25, 1.5, p.y), part = 1.0 - exp(-thick * s * 0.045 * 9.0);
    vec3 tint = mix(vec3(0.012, 0.028, 0.04), vec3(0.055, 0.09, 0.125), below) + vec3(0.8, 0.42, 0.19) * lit * lit * (0.5 + 0.45 * near) * (0.45 + 1.1 * smoothstep(0.35, 0.65, fbm(p * 2.2)));
    tint = mix(tint, mix(vec3(0.07, 0.11, 0.13), vec3(0.4, 0.27, 0.16), near * near), 1.0 - exp(-max(s - 1.5, 0.0) * 0.07));
    cloud += tint * part * clear; clear *= 1.0 - part;
    if (clear < 0.01) break;
  }
  c = c * clear + cloud;
  if (d.y < 0.0) c = mix(c, vec3(0.03, 0.07, 0.08), smoothstep(0.0, -0.05, d.y));
  gl_FragColor = vec4(held(c), 0.0);
}`;
const AIR = /* glsl */ `
vec3 hazed(vec3 c, vec3 at) {
  vec3 v = at - cameraPosition; float l = length(v), near = max(dot(normalize(v.xz + 1e-4), normalize(uSunWay.xz)), 0.0);
  return mix(c, mix(vec3(0.12, 0.17, 0.19), vec3(0.52, 0.33, 0.17), near * near * near), (1.0 - exp(-l / 4600.0)) * exp(-max(at.y, 0.0) / 900.0));
}
vec3 lightOn(vec3 paint, float sun, vec3 f) {
  vec3 o = vAt - vec3(0.0, 90.0, -70.0); float warm = exp(-dot(o, o) / 15000.0);
  return paint * (sun * ${GOLD} + mix(vec3(0.05, 0.085, 0.09), vec3(0.21, 0.3, 0.36), f.y * 0.5 + 0.5) + vec3(0.9, 0.46, 0.17) * warm * (0.35 + 0.65 * n3(vAt * 0.07)));
}`;
const ROCK = /* glsl */ `
varying vec3 vAt, vFace; varying float vTurf;
${PARS}
${SHADOW}
${AIR}
float rough(vec3 p) { return fbm(p * vec3(0.05, 0.085, 0.05)) + 0.5 * fbm(p * vec3(0.22, 0.34, 0.22)); }
void main() {
  vec3 f = normalize(vFace), g = f;
  float far = length(vAt - cameraPosition), r = rough(vAt), e = 0.5 + far * 0.0022;
  f = normalize(f - 2.6 * clamp(1.0 - far / 2600.0, 0.15, 1.0) * (vec3(rough(vAt + vec3(e, 0, 0)), rough(vAt + vec3(0, e, 0)), rough(vAt + vec3(0, 0, e))) - r) / e);
  float bed = vAt.y + 34.0 * n3(vec3(vAt.xz * 0.016, 3.0).xzy) + 9.0 * r, one = n3(vec3(floor(bed / 6.5), 4.0, 2.0)), two = fbm(vec3(vAt.xz * 0.012, bed * 0.11)), up = smoothstep(0.42, 0.72, g.y * 0.8 + f.y * 0.2 + (r - 0.75) * 0.5);
  vec3 c = mix(vec3(0.13, 0.12, 0.12), vec3(0.42, 0.31, 0.21), one * 0.45 + two * 0.7) * (0.25 + 1.05 * r);
  c *= 1.0 - 0.3 * two * smoothstep(0.12, 0.0, abs(fract(bed / 6.5) - 0.5) * 0.9) * smoothstep(2200.0, 300.0, far);
  // White under the ledges where the birds sit, in streaks down from them.
  float perch = fbm(vec3(vAt.xz * 0.16, vAt.y * 0.012)), high = smoothstep(45.0, 110.0, vAt.y);
  c = mix(c, vec3(0.66, 0.65, 0.6), smoothstep(0.54, 0.66, perch * 0.72 + 0.34 * n3(vec3(floor(vAt.y / 26.0 + two * 2.0), vAt.xz * 0.03))) * high * 0.75 * (1.0 - up));
  // Grass on every top and ledge, hanging a little over the edge; weed, then black wet rock, at the water.
  float grass = up * smoothstep(20.0, 60.0, vAt.y + 30.0 * r) * smoothstep(0.38, 0.62, fbm(vAt * 0.03) + 0.35 * smoothstep(0.6, 0.9, g.y));
  grass = max(grass, smoothstep(0.83, 0.87, vTurf + 0.16 * (fbm(vec3(vAt.xz * 0.07, vAt.y * 0.012)) - 0.5)));
  c = mix(c, mix(vec3(0.06, 0.13, 0.03), vec3(0.25, 0.31, 0.08), fbm(vAt * 0.11)) * (0.6 + 0.8 * fbm(vAt * 0.7)), grass);
  float wet = smoothstep(20.0, 7.0, vAt.y + 12.0 * (r - 0.75));
  c = mix(c, mix(vec3(0.03, 0.055, 0.03), vec3(0.028, 0.03, 0.03), smoothstep(13.0, 5.0, vAt.y)), wet * 0.9);
  float sun = max(dot(f, uSunWay), 0.0) * smoothstep(-0.1, 0.12, dot(g, uSunWay));
  if (sun > 0.0) sun *= sunAt(vAt + g * 2.0);
  vec3 d = normalize(vAt - cameraPosition), lit = lightOn(c, sun, f);
  lit += vec3(1.0, 0.6, 0.28) * 0.75 * pow(1.0 - clamp(abs(dot(f, d)), 0.0, 1.0), 3.0) * pow(max(dot(d, uSunWay), 0.0), 3.0) * (0.4 + grass);
  lit += wet * vec3(0.3, 0.32, 0.3) * pow(1.0 - clamp(abs(dot(f, d)), 0.0, 1.0), 3.0) * 0.5;
  gl_FragColor = vec4(held(hazed(lit, vAt)), 1.0);
  ${OUT}
}`;
// The swell: five long waves. `swell` answers the height and the slopes.
const SWELL = /* glsl */ `
vec3 wave(vec2 p, vec2 way, float l, float a, float t) { float k = 6.28319 / l, q = dot(p, way) * k - t * sqrt(9.8 * k); return vec3(a * sin(q), way * a * k * cos(q)); }
vec3 swell(vec2 p, float t) { return wave(p, vec2(0.28, 0.96), 210.0, 3.6, t) + wave(p, vec2(-0.34, 0.94), 131.0, 2.1, t) + wave(p, vec2(0.71, 0.7), 83.0, 1.25, t) + wave(p, vec2(-0.81, 0.58), 54.0, 0.7, t) + wave(p, vec2(0.12, 0.99), 37.0, 0.45, t); }`;
const SEA = (towers) => /* glsl */ `
varying vec3 vAt;
uniform sampler2D uShore;
${PARS}
${SHADOW}
${AIR}
${SWELL}
const vec4 TOWER[${towers.length}] = vec4[${towers.length}](${towers.map((v) => `vec4(${v.map((n) => n.toFixed(1)).join(',')})`).join(', ')});
float chop(vec2 p) { return fbm(vec3(p * 0.021 + uTime * 0.012, uTime * 0.05)) * 2.4 + fbm(vec3(p * 0.075 - uTime * 0.02, uTime * 0.09)) + 0.3 * fbm(vec3(p * 0.28, uTime * 0.2)); }
void main() {
  vec3 to = vAt - cameraPosition, d = normalize(to), w = swell(vAt.xz, uTime);
  float far = length(to), e = 0.5 + far * 0.004, h = chop(vAt.xz), calm = 1.0 / (1.0 + far / 1500.0);
  vec3 n = normalize(vec3(-(w.yz + vec2(chop(vAt.xz + vec2(e, 0)) - h, chop(vAt.xz + vec2(0, e)) - h) / e * 2.1) * calm, 1.0).xzy);
  float away = texture2D(uShore, vAt.xz / ${WIDE.toFixed(1)} + 0.5).r * 120.0, face = clamp(dot(n, -d), 0.0, 1.0), sheen = 0.03 + 0.8 * pow(max(1.0 - face, 0.0), 5.0), toSun = max(dot(d, uSunWay), 0.0);
  vec3 r = reflect(d, n); r.y = abs(r.y) + 0.015;
  vec3 over = textureLod(uSky, r, 2.0).rgb;
  // The towers stand in the water too: each a round pillar that the looked-for ray may meet.
  for (int i = 0; i < ${towers.length}; i++) {
    vec4 s = TOWER[i]; vec2 o = vAt.xz - s.xy; float a = dot(r.xz, r.xz), b = dot(o, r.xz), q = b * b - a * (dot(o, o) - s.z * s.z);
    if (b < 0.0 && q > 0.0) { float t = (-b - sqrt(q)) / a, y = t * r.y; over = mix(over, hazed(vec3(0.075, 0.08, 0.075), vAt + r * t), smoothstep(s.w, s.w * 0.9, y) * 0.85); }
  }
  float sun = sunAt(vAt + vec3(0.0, 1.5, 0.0)), crest = smoothstep(1.0, 6.5, w.x + (h - 1.8) * 3.0);
  vec3 deep = mix(vec3(0.006, 0.032, 0.042), vec3(0.016, 0.085, 0.085), crest * 0.5 + 0.5 * smoothstep(60.0, 0.0, away)) * (0.6 + 0.9 * sun) + vec3(0.03, 0.12, 0.085) * crest * pow(max(toSun, 0.0), 2.0) * sun;
  vec3 c = mix(deep, over, sheen);
  float lace = abs(fbm(vec3(vAt.xz * 0.042, uTime * 0.03)) - 0.48) * 9.0, fine = fbm(vec3(vAt.xz * 0.16, uTime * 0.08)), web = smoothstep(0.75, 0.1, lace + (fine - 0.5) * 1.6);
  float beat = 0.5 + 0.5 * sin(away * 0.24 + uTime * 0.9 + fine * 5.0), round = smoothstep(46.0, 4.0, away + 22.0 * (fine - 0.5)) * (0.35 + 0.65 * beat), foam = clamp(round * (0.35 + web) + smoothstep(9.0, 2.0, away) * 0.9, 0.0, 1.0);
  foam = max(foam, smoothstep(0.62, 0.95, crest * (0.55 + 0.6 * fine)) * web * smoothstep(1800.0, 500.0, far) * 0.75);
  c = mix(c, vec3(0.62, 0.68, 0.68) * (0.42 + 0.3 * fine) + vec3(0.5, 0.28, 0.1) * sun * (0.5 + 0.5 * toSun), foam * 0.85);
  vec2 hub = vAt.xz - vec2(0.0, -70.0);
  c += vec3(0.5, 0.24, 0.075) * exp(-dot(hub, hub) / 11000.0) * smoothstep(0.35, 0.7, fine) * 0.8;
  c = held(hazed(c, vAt));
  float glint = max(dot(reflect(d, normalize(n + vec3(0.0, 0.5 * calm, 0.0))), uSunWay), 0.0);
  c += vec3(1.0, 0.62, 0.27) * (pow(glint, 420.0) * 2.4 + pow(glint, 40.0) * 0.16) * sun * (1.0 - foam * 0.6);
  gl_FragColor = vec4(c, 1.0);
  ${OUT}
}`;
function water(uniforms) {
  const at = [], index = [], round = 360, rings = [0];
  while (rings.at(-1) < 30000) { const r = rings.at(-1); rings.push(r + Math.max(9, r > 1100 ? r * 0.06 : 9)); }
  for (const r of rings) for (let j = 0; j < round; j++) at.push(Math.cos(j / round * 6.28319) * r, 0, Math.sin(j / round * 6.28319) * r);
  for (let i = 0; i + 1 < rings.length; i++) for (let j = 0; j < round; j++) { const o = i * round, n = (j + 1) % round; index.push(o + j, o + round + j, o + n, o + n, o + round + j, o + round + n); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setIndex(index);
  const towers = [...STACKS.slice(0, 11).map(([x, z, r, h]) => [x, z, r * 0.95, h]), ...ARCHES.slice(0, 2).flatMap(([a, b, h, r]) => [[...a, r, h * 0.7], [...b, r, h * 0.7]])];
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms, side: THREE.DoubleSide, fragmentShader: SEA(towers), vertexShader: `uniform float uTime; varying vec3 vAt; ${SWELL} void main() { vAt = position; vAt.y = swell(position.xz, uTime).x * smoothstep(3000.0, 900.0, length(position.xz)); gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }` }));
  mesh.frustumCulled = false;
  return mesh;
}

const PALE = 0xb9c0b8, TEAL = 0x2f7f7c, RUST = 0xa2492a, STEEL = 0x5c666b, DARK = 0x2c3336, WOOD = 0x7b6650, WARM = 0xffb45a, CREAM = 0xd9c9a4, GREEN = 0x58e0b0;
/** The harbour, hung between the first four towers; `lamps` takes each light's place, for its glow. */
function harbour(b, r, lamps) {
  const light = (x, y, z, size = 1.1, color = WARM, glow = 1.6) => { b.at(0, 0, 0).ball([x, y, z], size, color, glow); lamps.push([x, y, z, size * 7]); };
  // A house: walls, a roof with its eaves, rows of lit windows on all four sides.
  const house = (x, y, z, w, h, d, yaw, paint, roof = RUST) => {
    b.at(x, y, z, yaw).box([0, h / 2, 0], [w, h, d], paint).box([0, h + 0.7, 0], [w + 2.4, 1.4, d + 2.4], roof).box([0, 0.6, 0], [w + 1, 1.2, d + 1], STEEL);
    for (let f = 3.2; f < h - 1.4; f += 4.6) for (const [len, off, turned] of [[w, d / 2, 0], [w, -d / 2, 0], [d, w / 2, 1], [d, -w / 2, 1]]) for (let u = -len / 2 + 2.2; u < len / 2 - 1.4; u += 3.6) if (r.next() > 0.3) b.box(turned ? [off, f, u] : [u, f, off], turned ? [0.5, 2, 1.7] : [1.7, 2, 0.5], WARM, 0.55 + 0.75 * r.next());
  };
  const crane = (x, y, z, tall, reach, yaw) => {
    b.at(x, y, z, yaw).truss([0, 0, 0], [0, tall, 0], 5, Math.round(tall / 6), RUST).box([0, tall + 2.5, 0], [8, 5, 8], CREAM).truss([0, tall + 7, 6], [0, tall + 15, -reach], 3.6, Math.round(reach / 6), RUST).truss([0, tall + 7, 4], [0, tall + 6, 22], 3.6, 3, RUST).box([0, tall + 4, 22], [7, 6, 6], DARK)
      .beam([0, tall + 22, 2], [0, tall + 15, -reach], 0.3, DARK).beam([0, tall + 22, 2], [0, tall + 7, 22], 0.3, DARK).beam([0, tall + 5, 0], [0, tall + 22, 2], 0.8, RUST)
      .beam([0, tall + 14, -reach + 4], [0, tall * 0.42, -reach + 4], 0.25, DARK).box([0, tall * 0.42 - 3, -reach + 4], [9, 6, 6], TEAL);
    const tip = V(0, tall + 17, -reach).applyAxisAngle(V(0, 1, 0), yaw); light(x + tip.x, y + tip.y, z + tip.z, 1, 0xff5a3a, 2);
  };
  // A deck: eight-sided, its rim, rails and lamps; its legs go down to the sea where it says so.
  const deck = (x, y, z, wide, legs) => {
    b.at(x, y, z, 0.39).drum([0, -1.5, 0], wide, 3, WOOD).drum([0, -4, 0], wide * 0.94, 2.4, STEEL).drum([0, -6.5, 0], wide * 0.5, 3, DARK);
    const n = Math.round(wide / 3), rim = (i, s = 0.97) => [Math.cos(i / n * 6.283) * wide * s, Math.sin(i / n * 6.283) * wide * s];
    for (let i = 0; i < n; i++) { const [u, w] = rim(i), [p, q] = rim(i + 1); b.at(x, y, z).beam([u, 0, w], [u, 3.4, w], 0.25, PALE).beam([u, 3.2, w], [p, 3.2, q], 0.2, PALE).beam([u, -4, w], [u * 0.45, -9, w * 0.45], 0.7, STEEL, { square: true }); if (i % 3 === 0) light(x + u, y + 5, z + w, 0.8); }
    if (legs) for (let i = 0; i < 8; i++) {
      const q = i / 8 * 6.283 + 0.39, u = Math.cos(q), w = Math.sin(q), s = wide * 0.8, t = wide * 0.94, k = q + 0.785;
      b.at(x, 0, z).beam([u * s, y - 4, w * s], [u * t, -14, w * t], 3.4, PALE).beam([u * t * 0.995, 9, w * t * 0.995], [u * t, -6, w * t], 4.4, RUST)
        .beam([u * s, y - 8, w * s], [Math.cos(k) * t, 12, Math.sin(k) * t], 0.9, STEEL).beam([Math.cos(k) * s, y - 8, Math.sin(k) * s], [u * t, 12, w * t], 0.9, STEEL);
    }
  };
  deck(0, 44, -70, 78, true); deck(-52, 86, -112, 40, false); deck(50, 112, -96, 36, false); deck(-18, 152, -60, 34, false); deck(8, 196, -84, 24, false);
  // The mast that carries the upper decks, and the beacon on it.
  b.at(0, 0, -84).truss([0, 40, 0], [0, 232, 0], 20, 16, PALE, 1.3).truss([0, 232, 0], [0, 272, 0], 7, 7, RUST, 0.6).drum([0, 120, 0], 5, 160, TEAL);
  for (const [x, y, z, w] of [[-52, 86, -112, 30], [50, 112, -96, 27], [-18, 152, -60, 25]]) for (const k of [-1, 1]) b.at(0, 0, 0).beam([x + k * w * 0.7, y - 5, z + w * 0.5], [k * 5, y - 38, -84], 1.6, STEEL).beam([x + k * w * 0.7, y - 5, z - w * 0.5], [k * 5, y - 38, -84], 1.6, STEEL).beam([x + k * w * 0.8, y, z], [0, y + 42, -84], 0.5, DARK);
  light(0, 275, -84, 3, WARM, 4);
  // Houses on every deck, the tallest at the mast.
  const paints = [PALE, CREAM, TEAL, 0x8fa7a4, 0xb56a3c];
  for (const [x, y, z, wide, n, tall] of [[0, 44, -70, 78, 15, 24], [-52, 86, -112, 40, 6, 20], [50, 112, -96, 36, 5, 22], [-18, 152, -60, 34, 5, 18], [8, 196, -84, 24, 3, 18]]) for (let i = 0; i < n; i++) {
    const q = i / n * 6.283 + r.range(-0.1, 0.1), s = wide * (n > 10 ? (i % 3 ? 0.66 : 0.36) : 0.56);
    if (n > 10 && Math.sin(q) > 0.55 && i % 3) continue;
    house(x + Math.cos(q) * s, y, z + Math.sin(q) * s, r.range(9, 15), r.range(0.4, 1) * tall + 4, r.range(8, 12), -q, paints[Math.floor(r.next() * 5)], r.next() > 0.5 ? RUST : DARK);
  }
  crane(-50, 44, -18, 46, 46, 0.5); crane(58, 44, -34, 38, 42, -0.7); crane(66, 112, -84, 26, 34, -1.9); crane(-34, 152, -42, 22, 30, 0.9);
  // Bridges from deck to rock and to the wall, hung from cables, lamps all along.
  const bridge = (a, c, n) => {
    b.at(0, 0, 0).truss(a, c, 6, n, STEEL, 0.5).beam([a[0], a[1] + 1, a[2]], [c[0], c[1] + 1, c[2]], 4.6, WOOD, { square: true });
    for (let i = 0; i <= n; i += 2) { const t = i / n, at = a.map((v, k) => mix(v, c[k], t)), sag = 26 * (2 * t - 1) ** 2 + 7; b.at(0, 0, 0).beam([at[0], at[1], at[2]], [at[0], at[1] + sag, at[2]], 0.3, PALE); if (i) { const u = (i - 2) / n, was = a.map((v, k) => mix(v, c[k], u)), low = 26 * (2 * u - 1) ** 2 + 7; b.beam([was[0], was[1] + low, was[2]], [at[0], at[1] + sag, at[2]], 0.5, PALE); } light(at[0], at[1] + 5, at[2] + 3, 0.7); }
  };
  bridge([-62, 46, -24], [-160, 74, 62], 12); bridge([66, 46, -34], [150, 62, 54], 10); bridge([-86, 88, -126], [-140, 120, -182], 8); bridge([80, 114, -116], [126, 132, -196], 8); bridge([-20, 88, -98], [22, 110, -98], 4); bridge([26, 150, -76], [134, 190, -208], 14); bridge([-46, 153, -84], [-142, 210, -186], 12);
  // A lookout on the rock where each of them ends.
  for (const [x, y, z] of [[-160, 74, 62], [150, 62, 54], [-140, 120, -182], [126, 132, -196], [134, 190, -208], [-142, 210, -186]]) { b.at(x, y, z).drum([0, -2, 0], 15, 3, WOOD).drum([0, -6, 0], 9, 6, STEEL); house(x, y, z, 11, 13, 10, x * 0.01, CREAM); light(x, y + 18, z, 1); }
  // Strings of lamps from the mast to the towers' tops.
  for (const [x, z, , h] of STACKS.slice(0, 4)) for (let i = 1; i < 22; i++) { const t = i / 22, u = (i - 1) / 22, on = (k) => [mix(0, x * 0.82, k), mix(228, h - 4, k) - 46 * Math.sin(k * 3.1416), mix(-84, z * 0.86, k)], p = on(t); b.at(0, 0, 0).beam(on(u), p, 0.22, DARK); light(p[0], p[1] - 1.2, p[2], 0.75); }
  // Jetties on the water, and the ships at them.
  for (const [x, z, yaw] of [[-34, 42, 0.12], [44, 46, -0.16]]) { b.at(x, 0, z, yaw); for (let i = 0; i < 6; i++) for (const k of [-1, 1]) b.beam([k * 6, 10, i * 17 - 40], [k * 7, -10, i * 17 - 40], 1.4, STEEL); b.box([0, 10.5, 2], [15, 2, 92], WOOD).truss([0, 11, -40], [0, 40, -52], 7, 5, STEEL); for (let i = 0; i < 6; i++) { const p = V(7, 15, i * 17 - 40).applyAxisAngle(V(0, 1, 0), yaw); light(x + p.x, p.y, z + p.z, 0.8, i === 5 ? GREEN : WARM); } }
  const made = (plan, palette, ground) => [buildShipMesh(plan, { ...palette }, ground ? { ground: true } : undefined), palette];
  const lander = made(planLander(createRng(3), 'compact'), DROPSHIP_PAINTS.compact, true), other = made(planLander(createRng(3), 'hegemony'), DROPSHIP_PAINTS.hegemony, true), tanker = made(planShip(createRng(3), 'freighter', null, null, 1, 'tanker'), hullPalette()), train = made(planShip(createRng(3), 'freighter', null, null, 1, 'train'), tenderPalette());
  b.at(8, 61, -16, 2.6).ship(...lander, 0.8, 1); b.at(-66, 103, -138, 0.9).ship(...other, 0.55, 1);
  b.at(-62, 14, 48, 0.12).ship(...tanker, 3); b.at(74, 13, 54, 2.98).ship(...train, 3);
}
/** The tide wall: piers, dark mouths between them, a road on top; a house and a wheel at each of `WHEELS`. */
function tideWall(b, r, lamps) {
  for (let i = 0; i < WALL.length; i++) {
    const p = WALL[i], q = WALL[Math.min(i + 1, WALL.length - 1)], yaw = Math.atan2(-(q.z - p.z), q.x - p.x), on = i + 1 < WALL.length, l = p.distanceTo(q);
    b.at(p.x, 0, p.z, on ? yaw : 0.5).box([0, 8, 0], [9, 50, 26], CREAM).box([0, 34, 0], [11, 3, 29], PALE).box([0, -2, 17], [9, 22, 10], CREAM).box([0, -2, -17], [9, 22, 10], CREAM);
    if (!on) { b.drum([0, 46, 0], 9, 30, PALE).drum([0, 63, 0], 11, 3, RUST).ball([0, 69, 0], 4.5, WARM, 3); lamps.push([p.x, 69, p.z, 46]); continue; }
    b.box([l / 2, 30, 0], [l, 7, 20], CREAM).box([l / 2, 35, 0], [l, 2.4, 23], STEEL).box([l / 2, 38, 10.6], [l, 1, 0.6], PALE).box([l / 2, 38, -10.6], [l, 1, 0.6], PALE).box([l / 2, 23, 0], [l, 9, 15], RUST);
    if (WHEELS.includes(i)) { for (const k of [l / 2 - 9.5, l / 2 + 9.5]) b.beam([k, 30, 10], [k, 17, 45], 1.8, STEEL, { square: true }).beam([k, 2, 12], [k, 17, 45], 1.8, STEEL, { square: true }); b.box([0, 47, -4], [15, 20, 13], r.next() > 0.5 ? TEAL : RUST).box([0, 58, -4], [18, 2, 16], DARK); for (const k of [-4, 0, 4]) b.box([k, 48, 2.7], [2, 3, 0.5], WARM, 1).box([k, 48, -10.7], [2, 3, 0.5], WARM, 1); }
    else b.beam([0, 36, 9], [0, 45, 9], 0.4, DARK).ball([0, 45.5, 9], 0.9, WARM, 1.6);
    if (!WHEELS.includes(i)) { const at = V(0, 45.5, 9).applyAxisAngle(V(0, 1, 0), yaw); lamps.push([p.x + at.x, 45.5, p.z + at.z, 7]); }
  }
}
/** One wheel, on its side's axle (x): two rims, spokes, paddles. */
function wheel(material) {
  const b = builder().at(0, 0, 0), n = 20, R = 27;
  b.beam([-9, 0, 0], [9, 0, 0], 2.6, DARK);
  for (let i = 0; i < n; i++) {
    const q = i / n * 6.283, w = (i + 1) / n * 6.283, on = (a, s) => [Math.cos(a) * s, Math.sin(a) * s], [y, z] = on(q, R), [u, v] = on(w, R), [c, d] = on(q, R - 7), [e, f] = on(w, R - 7);
    for (const k of [-6, 6]) { b.beam([k, y, z], [k, u, v], 1.5, RUST, { square: true }).beam([k, c, d], [k, e, f], 1, RUST, { square: true }); if (i % 2 === 0) b.beam([k, 0, 0], [k, y, z], 1, PALE, { square: true }); }
    b.beam([-7, ...on(q, R - 3)], [7, ...on(q, R - 3)], 0.8, STEEL);
    b.at(0, 0, 0, 0, q).box([0, R - 2, 0], [13, 9, 0.9], WOOD).at(0, 0, 0);
  }
  return b.mesh(material);
}

/** Spray at every foot and under the wheels, and the lamps' glow: one draw, the spray laid over and the light added. */
function spray(r, lamps, uniforms) {
  const at = [], kind = [], feet = [...STACKS.map(([x, z, q]) => [x, z, q * 1.3, q > 30 ? 30 : 12]), ...ARCHES.flatMap(([a, c, , q]) => [[...a, q * 1.6, 20], [...c, q * 1.6, 20]])];
  for (const [x, z, q, n] of feet) for (let i = 0; i < n; i++) { const a = r.range(0, 6.283); at.push(x + Math.cos(a) * q, 1, z + Math.sin(a) * q); kind.push(r.range(9, 22), r.next(), 0, r.range(10, 34)); }
  for (const i of WHEELS) for (let k = 0; k < 9; k++) { at.push(WALL[i].x + 12 + r.range(-6, 6), 1, WALL[i].z + r.range(30, 62)); kind.push(r.range(6, 12), r.next(), 0, r.range(5, 16)); }
  for (const [x, y, z, size] of lamps) { at.push(x, y, z); kind.push(size, r.next(), 1, 0); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('aKind', new THREE.Float32BufferAttribute(kind, 4));
  const points = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: 'attribute vec4 aKind; uniform float uTime; varying vec4 vKind; varying float vDim, vSun; uniform vec3 uSunWay; void main() { vec3 at = position; float t = fract(uTime * 0.11 + aKind.y); if (aKind.z < 0.5) at.y += aKind.w * 4.0 * t * (1.0 - t) * 0.8; vec4 p = viewMatrix * vec4(at, 1.0); gl_Position = projectionMatrix * p; vKind = aKind; vSun = max(dot(normalize(at - cameraPosition), uSunWay), 0.0); vDim = aKind.z > 0.5 ? 1.0 : sin(t * 3.1416) * smoothstep(20.0, 90.0, -p.z); float size = aKind.x * (aKind.z > 0.5 ? 1.0 : 0.7 + t); gl_PointSize = min(size * 1285.0 / max(-p.z, 1.0), 420.0); }',
    fragmentShader: `varying vec4 vKind; varying float vDim, vSun;\n${PARS}\nvoid main() { vec2 q = gl_PointCoord * 2.0 - 1.0; float l = length(q); if (l > 1.0) discard; if (vKind.z > 0.5) gl_FragColor = vec4(vec3(1.0, 0.5, 0.17) * 0.34 * pow(max(1.0 - l, 0.0), 2.6), 0.0); else { float a = smoothstep(1.0, 0.1, l + 1.5 * (fbm(vec3(q * 1.1 + vKind.y * 40.0, uTime * 0.05)) - 0.45)) * vDim * 0.34; gl_FragColor = vec4((vec3(0.36, 0.42, 0.43) + vec3(0.5, 0.28, 0.1) * vSun * vSun) * a, a); } ${OUT} }`,
  }));
  points.frustumCulled = false; points.renderOrder = 60;
  return points;
}
/** White birds round the towers, each on its own ring, gliding more than it beats. */
function birds(r, uniforms) {
  const g = new THREE.InstancedBufferGeometry(), ring = [], way = [];
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.45, 0, 0, 0.35, 0.95, 0.16, -0.12, 0.95, 0.16, -0.12, 0, 0, 0.35, 0.95, 0.16, 0.16, 0.95, 0.16, -0.12, 0.95, 0.16, 0.16, 2, 0, 0.3, 0, 0, -0.45, -0.95, 0.16, -0.12, 0, 0, 0.35, -0.95, 0.16, -0.12, -0.95, 0.16, 0.16, 0, 0, 0.35, -0.95, 0.16, -0.12, -2, 0, 0.3, -0.95, 0.16, 0.16, 0, 0, -0.9, 0.16, 0, 0.1, -0.16, 0, 0.1, -0.16, 0, 0.1, 0.16, 0, 0.1, 0, 0, 0.9], 3));
  for (const [x, z, q, h] of [...STACKS.slice(0, 9), [507, -295, 60, 250]]) for (let i = 0; i < 26; i++) { ring.push(x, h * r.range(0.35, 1.15) + 12, z, q * r.range(1.3, 2.4)); way.push(r.range(0, 6.283), r.range(0.1, 0.2) * (i % 2 ? 1 : -1), r.range(1.7, 2.6)); }
  g.setAttribute('aRing', new THREE.InstancedBufferAttribute(new Float32Array(ring), 4));
  g.setAttribute('aWay', new THREE.InstancedBufferAttribute(new Float32Array(way), 3));
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms, side: THREE.DoubleSide,
    vertexShader: 'attribute vec4 aRing; attribute vec3 aWay; uniform float uTime; varying vec3 vAt; varying float vTip; void main() { float q = aWay.x + uTime * aWay.y, s = sign(aWay.y), beat = sin(uTime * 7.0 + aWay.x * 9.0) * smoothstep(0.2, 0.8, sin(uTime * 0.7 + aWay.x * 5.0)); vec3 p = position * aWay.z, o = vec3(cos(q), 0.0, sin(q)), f = vec3(-sin(q), 0.0, cos(q)) * s; vTip = abs(position.x) * 0.5; p.y += abs(position.x) * (0.12 + 0.5 * beat) * aWay.z + p.x * 0.35 * s; vAt = aRing.xyz + o * (aRing.w + p.x) - f * p.z + vec3(0.0, p.y + 7.0 * sin(q * 2.0 + aWay.x), 0.0); gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }',
    fragmentShader: `varying vec3 vAt; varying float vTip;\n${PARS}\n${AIR}\nvoid main() { gl_FragColor = vec4(held(hazed(mix(vec3(0.6, 0.6, 0.57), vec3(0.1), smoothstep(0.8, 0.95, vTip)), vAt)), 1.0); ${OUT} }`,
  }));
  mesh.frustumCulled = false;
  return mesh;
}

export function createOcean() {
  const r = createRng(7).fork('ocean'), object = new THREE.Group(), lamps = [], sky = paintedSky(SKYWARD, {}, `c += vec3(1.0, 0.8, 0.5) * 5.0 * smoothstep(0.99955, 0.9997, max(dot(d, ${glsl(SUN)}), 0.0));`), sun = sunPicture(SUN, V(120, 120, -180), 960);
  const uniforms = { uNoise, uSky: { value: sky.texture }, uSunWay: { value: SUN }, uTime: { value: 0 }, uShore: { value: shore() }, ...sun.uniforms };
  const stone = new THREE.Mesh(rocks(), new THREE.ShaderMaterial({ uniforms, fragmentShader: ROCK, side: THREE.DoubleSide, vertexShader: 'attribute float aTurf; varying float vTurf; varying vec3 vAt, vFace; void main() { vAt = position; vFace = normal; vTurf = aTurf; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }' }));
  stone.frustumCulled = false;
  const paint = builtPaint(AIR, uniforms, [0.13, 0.15, 0.08]), b = builder();
  harbour(b, r, lamps);
  tideWall(b, r, lamps);
  const built = b.mesh(paint), one = wheel(paint), wheels = WHEELS.map((i) => { const p = WALL[i], q = WALL[i + 1], w = one.clone(), yaw = Math.atan2(-(q.z - p.z), q.x - p.x), mid = p.clone().lerp(q, 0.5), out = V(0, 0, 43).applyAxisAngle(V(0, 1, 0), yaw); w.position.set(mid.x + out.x, 17, mid.z + out.z); w.rotation.order = 'YXZ'; w.rotation.y = yaw; w.updateMatrixWorld(); return w; });
  object.add(sky.mesh, stone, water(uniforms), built, spray(r, lamps, uniforms), birds(r, uniforms), ...wheels);
  return {
    object, sun: SUN,
    bake(renderer) { sky.bake(renderer); sun.draw(renderer, [stone, built, ...wheels]); },
    update(time) { uniforms.uTime.value = time; for (const [i, w] of wheels.entries()) { w.rotation.x = time * 0.35 + i; w.updateMatrixWorld(); } },
  };
}
