// Draft D: the ice planet made rich. A dusk with northern lights; a whole cliff of frozen waterfall, glowing green-blue from
// within; crevasses a ship can fly down, wind-cut snow, rose light on the peaks, and a station on legs, half grown over.
import * as THREE from 'three';
import { createRng } from '../../core/rng.js';
import { hullPalette } from '../../gen/palettes.js';
import { planShip } from '../../gen/shipplan.js';
import { createCubeBake } from '../cubebake.js';
import { uNoise } from '../roguenoise.js';
import { buildShipMesh } from '../ships.js';
import { OUT, PARS, SHADOW_TWO, builder, builtPaint, sunPicture } from './kit.js';
import { V, ease, folds, groundOf, groundPicture, offLine, pool, reliefOf } from './shapes.js';

const SUN = V(0.84, 0.235, 0.49).normalize(), WIDE = 3000, TOP = 470, BASE = [235, -500];
/** The crevasses: their middle lines, half their width, their depth. */
const CRACKS = [[[[440, 1150], [395, 820], [300, 520], [215, 200], [120, -90], [70, -330]], 62, 215], [[[-1150, 620], [-820, 400], [-560, 330], [-380, 90], [-420, -210], [-610, -400]], 48, 170], [[[215, 200], [20, 330], [-130, 560], [-180, 900]], 34, 130]];
const cliffAt = (x) => -820 + (x < 0 ? 0.00052 * x * x : -0.22 * x), chute = (x) => Math.max(ease(345, 150, Math.abs(x + 20)) * (0.72 + 0.28 * Math.cos(x * 0.021)), 0.8 * ease(120, 30, Math.abs(x + 385)), 0.72 * ease(95, 25, Math.abs(x - 352)));
const sharp = (x, z) => 1 - Math.abs(2 * folds(x, z) - 1);
function heightAt(x, z) {
  const lump = folds(x * 0.004 + 3, z * 0.004), fine = folds(x * 0.021, z * 0.021), wet = ease(620, 430, Math.abs(x)), line = cliffAt(x) + (1 - wet) * (330 * (lump - 0.5) + 150 * (folds(x * 0.011, z * 0.004 + 6) - 0.5) + 60 * (fine - 0.5)), back = line - z;
  const rise = ease(0, wet > 0.5 ? 64 : 64 + 110 * (1 - wet), back), step = (0.25 + 0.3 * wet) * rise + (0.75 - 0.3 * wet) * (Math.floor(rise * 5) + ease(0.3, 0.9, rise * 5 - Math.floor(rise * 5))) / 5; let h = step * TOP * (1 + (1 - wet) * 1.1 * (folds(x * 0.0029, 7) - 0.5)) + 26 * (lump - 0.5) * (1 - rise) + rise * 60 * (lump - 0.4);
  const far = Math.max(ease(-1700, -3900, z), ease(1700, 3300, -x), 0.22 * ease(2600, 5200, x)); if (far > 0) { const a = sharp(x * 0.00062 + 2, z * 0.00062 + 5), b = sharp(x * 0.0017, z * 0.0017 + 9), c = sharp(x * 0.0052, z * 0.0052); h += far * (1150 * a ** 2.4 + 430 * b * b * a + 90 * c * a); }
  // the wind's ridges in the snow: long, steep on the lee side
  const calm = ease(130, 250, Math.hypot(x - BASE[0] - 40, z - BASE[1] - 20)), w = folds(x * 0.006 + 0.003 * z, z * 0.03 - 0.006 * x); h += (1 - 0.8 * rise) * calm * (17 * Math.abs(2 * w - 1) ** 0.7 * folds(x * 0.008, z * 0.008 + 4) + 5 * sharp(x * 0.014, z * 0.07));
  for (const [line2, wide, deep] of CRACKS) { let d = 1e9; for (let i = 1; i < line2.length; i++) d = Math.min(d, offLine(x, z, line2[i - 1], line2[i])); if (d > wide * 2) continue; const [e0, e1] = [line2[0], line2.at(-1)], end = ease(0, 210, Math.min(Math.hypot(x - e0[0], z - e0[1]), Math.hypot(x - e1[0], z - e1[1]))), q = (d + 26 * (fine - 0.5)) / (wide * (0.25 + 0.75 * end)); const wall = 1 - ease(0.3, 1, q); h -= deep * (0.3 + 0.7 * end) * (0.75 * wall + 0.25 * Math.round(wall * 5) / 5) - 5 * Math.exp(-(((q - 1.12) / 0.16) ** 2)); }
  return h - (x * x + z * z) / 90000;
}
/** The frozen falls: pipes side by side, hanging in three tiers, spread at the foot. */
function falls() {
  const nu = 600, nv = 330, at = new Float32Array((nu + 1) * (nv + 1) * 3), thick = new Float32Array((nu + 1) * (nv + 1)), index = []; const pipe = (s) => { const f = s - Math.floor(s); return Math.sqrt(Math.max(0, 1 - (2 * f - 1) ** 2)); };
  for (let i = 0; i <= nu; i++) {
    const x = -480 + (920 * i) / nu, zc = cliffAt(x), sl = x < 0 ? 0.00104 * x : -0.22, l = Math.hypot(sl, 1), nx = -sl / l, nz = 1 / l, top = heightAt(x, zc - 95) + 5;
    for (let j = 0; j <= nv; j++) {
      const v = j / nv, m = chute(x * (1 - 0.16 * v)), a = pipe(x / 58 + 1.5 * folds(x * 0.011 + 2, v * 1.6)), b = pipe(x / 19 + 2.2 * folds(x * 0.03, v * 2.6 + 8)), c = pipe(x / 6.3 + 2 * folds(x * 0.08, v * 7 + 3)); let D = -22 - 60 * (1 - ease(0, 0.15, m)) + m * (24 + 24 * a + 10 * b + 3.4 * c);
      for (const [t0, t1, big] of [[0.02, 0.31, 20], [0.31, 0.63, 32], [0.63, 1.1, 26]]) { const drop = 0.15 * (folds(x * 0.016 + t0 * 9, 2) - 0.5) + 0.05 * b, t = (v - t0 - drop) / (t1 - t0); if (t > 0 && t < 1.2) D += m * big * ease(0, 0.16, t) * (1 - ease(0.85, 1.05, t)) * (0.6 + 0.6 * folds(x * 0.02, t0 * 5)); }
      D += m * 120 * (Math.max(0, v - 0.7) / 0.3) ** 2.1 * (0.35 + 0.8 * a); const over = Math.max(0, 1 - v / 0.035), y = (top + 9 * m * a + 34 * (folds(x * 0.014, 4) - 0.5)) * (1 - v) - 14 * v, lean = zc - 62 * Math.min(1, y / TOP) + 6, k = (i * (nv + 1) + j) * 3;
      at[k] = x + nx * D; at[k + 1] = y + over * 4; at[k + 2] = lean + nz * D - over * over * 110; thick[k / 3] = (0.45 * a + 0.33 * b + 0.22 * c) * (0.4 + 0.6 * m);
      if (i < nu && j < nv) { const q = i * (nv + 1) + j; index.push(q, q + 1, q + nv + 1, q + 1, q + nv + 2, q + nv + 1); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(at, 3)); g.setAttribute('aThick', new THREE.BufferAttribute(thick, 1)); g.setIndex(index); g.computeVertexNormals(); return g;
}

const SKY = /* glsl */ `
varying vec3 vDir;
${PARS}
float many(vec3 p) { return fbm(p) * 0.8 + 0.2 * fbm(p * 5.1 + 3.0); }
void main() {
  vec3 d = normalize(vDir); float s = max(dot(d, uSunWay), 0.0), up = max(d.y, 0.0), by = max(0.5 + 0.5 * dot(normalize(d.xz + 1e-5), normalize(uSunWay.xz)), 0.0);
  vec3 low = mix(vec3(0.15, 0.13, 0.33), vec3(1.15, 0.5, 0.27), pow(max(by, 0.0), 2.4)), mid = mix(vec3(0.05, 0.065, 0.2), vec3(0.34, 0.2, 0.36), pow(max(by, 0.0), 1.8)), c = mix(low, mid, smoothstep(0.0, 0.26, up)); c = mix(c, vec3(0.011, 0.02, 0.075), smoothstep(0.12, 0.8, up)); c += vec3(0.4, 0.16, 0.22) * exp(-pow(max((up - 0.1) / 0.07, 0.0), 2.0)) * (1.0 - by) * 0.35;
  vec3 p = d * 120.0, i = floor(p), o = vec3(n3(i), n3(i.zxy + 9.0), n3(i.yzx + 21.0)); c += step(0.8, n3(i.yxz + 33.0)) * smoothstep(0.11, 0.0, length(cross(normalize(i + 0.2 + 0.6 * o), d)) * 120.0) * (0.2 + 2.0 * pow(max(o.x, 0.0), 4.0)) * smoothstep(0.1, 0.5, up) * (1.0 - 0.8 * by) * vec3(0.8, 0.88, 1.0);
  // the northern lights: curtains hung in the high air, looked through step by step
  if (d.y > 0.02) { vec3 a = vec3(0.0); for (int k = 0; k < 72; k++) { float h = 1.0 + 1.5 * float(k) / 72.0, t = (h - 1.0) / 1.5; vec2 q = d.xz * h / (d.y + 0.05);
      for (int w = 0; w < 3; w++) { float n = float(w), x = q.x + n * 2.3, wave = 1.3 * (many(vec3(x * 0.3, n * 1.7, 0.5)) - 0.5) + 0.2 * sin(x * 1.5 + n * 2.0 + 1.1 * sin(x * 0.7)) + 0.07 * sin(x * 5.0 + n), e = (q.y + 2.1 + n * 1.5 + 0.3 * q.x + wave) / (0.085 + 0.03 * n), ray = 0.25 + 1.5 * pow(max(fbm(vec3(x * 2.6, n * 3.0, 0.2)), 0.0), 1.6) * (0.5 + fbm(vec3(x * 11.0, n, 0.7)));
        a += exp(-e * e) * ray * (1.0 - 0.27 * n) * smoothstep(0.0, 0.05, t) * exp(-t * 3.0) * mix(mix(vec3(0.1, 1.0, 0.45), vec3(0.08, 0.75, 0.75), smoothstep(0.0, 0.35, t)), vec3(0.62, 0.22, 0.95), smoothstep(0.2, 0.75, t)); } }
    c += (1.0 - exp(-a * 0.11)) * vec3(0.72, 0.8, 0.85) * smoothstep(0.02, 0.16, d.y) * (1.0 - 0.75 * smoothstep(0.5, 0.95, by)) * smoothstep(0.95, 0.4, d.y); }
  float veil = many(vec3(d.x * 2.2, d.y * 17.0, d.z * 2.2)); c = mix(c, mix(vec3(0.2, 0.15, 0.34), vec3(1.5, 0.66, 0.42), pow(max(by, 0.0), 2.0)), smoothstep(0.52, 0.72, veil) * smoothstep(0.02, 0.07, up) * smoothstep(0.3, 0.12, up) * 0.6);
  c += vec3(1.5, 0.78, 0.4) * (0.3 * pow(max(s, 0.0), 14.0) + 0.9 * pow(max(s, 0.0), 220.0) + 8.0 * smoothstep(0.9993, 0.9996, s));
  gl_FragColor = vec4(c, 1.0);
}`;
const AIR = /* glsl */ `
vec3 hazed(vec3 lit, vec3 at) { vec3 w = at - cameraPosition; float l = length(w); w /= l; vec3 air = textureLod(uSky, normalize(vec3(w.x, 0.05 + max(w.y, 0.0) * 0.4, w.z)), 5.0).rgb; return mix(lit, air, (1.0 - exp(-max(l - 250.0, 0.0) / 9000.0)) * 0.85); }
vec3 lightOn(vec3 c, float sun, vec3 f) { return c * (vec3(1.4, 0.8, 0.6) * pow(max(sun, 0.0), 0.85) + mix(vec3(0.045, 0.065, 0.14), vec3(0.11, 0.175, 0.345), f.y * 0.5 + 0.5) + vec3(0.01, 0.07, 0.05) * max(0.3 - f.z, 0.0)); }`;
const LAMPS = 'uniform sampler2D uLamps;\nvec3 lampOn(vec3 at, vec3 f) { vec3 l = texture2D(uLamps, at.xz / 2400.0 + 0.5).rgb; return l * l * 1.9 * smoothstep(52.0, 2.0, at.y) * (0.6 + 0.4 * abs(f.y)); }';
const HEAD = `varying vec3 vAt, vFace; varying float vThick;\n${PARS}\n${SHADOW_TWO}\n${AIR}\n${LAMPS}\n`;
const LAND = /* glsl */ `
uniform sampler2D uRelief;
${HEAD}
void main() {
  float l = distance(vAt, cameraPosition), mid = fbm(vAt * 0.02), fine = fbm(vAt * 0.21), peak = smoothstep(420.0, 900.0, vAt.y + 200.0 * (mid - 0.5)); vec2 p = vAt.xz, on = p / ${(WIDE * 2).toFixed(1)} + 0.5; vec3 f = normalize(vFace); vec2 r = texture2D(uRelief, on).xy;
  f = normalize(mix(f, vec3(r.x, sqrt(max(1.0 - dot(r, r), 0.0)), r.y), smoothstep(0.5, 0.47, max(abs(on.x - 0.5), abs(on.y - 0.5))))); vec3 plain = f; float steep = smoothstep(0.72 - 0.14 * smoothstep(1500.0, 2600.0, length(vAt.xz)), 0.5 - 0.14 * smoothstep(1500.0, 2600.0, length(vAt.xz)), f.y + 0.5 * (mid - 0.5) + 0.3 * (fine - 0.5)), deep = smoothstep(0.0, -15.0, vAt.y + 10.0 * (fine - 0.5)) * smoothstep(1300.0, 1150.0, length(p));
  steep *= smoothstep(8.0, 50.0, vAt.y);
  float wallIn = deep * smoothstep(0.93, 0.75, plain.y); plain = normalize(mix(plain, normalize(vFace), wallIn));
  // the wind's small ridges, long ways along it
  vec2 w = vec2(p.x + 0.35 * p.y, p.y - 0.2 * p.x); float near = smoothstep(1500.0, 200.0, l); vec3 cut = vec3(fbm(vec3(w * vec2(0.02, 0.13), 1.0)), 0.0, fbm(vec3(w * vec2(0.016, 0.16), 4.0))) * 1.5 + vec3(fbm(vec3(w * vec2(0.08, 0.5), 2.0)), 0.0, fbm(vec3(w * vec2(0.07, 0.6), 6.0))) * 0.7 * near - vec3(1.1 - 0.35 * (1.0 - near), 0.0, 1.1 - 0.35 * (1.0 - near));
  f = normalize(f + cut * 0.5 * (1.0 - steep) + steep * 1.7 * (0.5 * vec3(fine, 0.48, fbm(vAt * 0.13 + 8.0)) - 0.24) + steep * 1.3 * (vec3(fbm(vec3(p * 0.03, vAt.y * 0.02)), fbm(vAt * 0.05), fbm(vec3(p.yx * 0.03, vAt.y * 0.02 + 5.0))) - 0.48));
  vec3 snow = vec3(0.42, 0.455, 0.53) * (0.84 + 0.34 * mid) * mix(vec3(0.93), vec3(1.2, 0.86, 0.86), peak), rock = mix(vec3(0.03, 0.045, 0.085), vec3(0.085, 0.1, 0.145), fbm(vec3(p * 0.006, vAt.y * 0.035))) * (0.6 + 0.8 * fine);
  float band = fbm(vec3(p * 0.004, vAt.y * 0.11)), down = clamp(-vAt.y / 190.0, 0.0, 1.0); vec3 ice = mix(vec3(0.07, 0.29, 0.42), vec3(0.008, 0.045, 0.16), pow(max(down, 0.0), 0.6)) * (0.55 + 0.9 * band);
  float under = wallIn, frost = smoothstep(0.52, 0.68, fbm(vec3(p * 0.012, vAt.y * 0.28)) + 0.25 * (fine - 0.5)); f = normalize(mix(f, normalize(plain + 1.5 * (vec3(fbm(vAt * vec3(0.05, 0.13, 0.05)), fbm(vAt * 0.17 + 3.0), fbm(vAt * vec3(0.06, 0.1, 0.06) + 5.0)) - 0.48) + 0.8 * (vec3(fine, fbm(vAt * 0.5), fbm(vAt * 0.33 + 7.0)) - 0.48)), under)); ice = mix(ice, vec3(0.3, 0.46, 0.55) * (1.0 - 0.6 * down), frost * 0.55); vec3 c = mix(mix(snow, rock, steep), ice, under); float sun = max(dot(f, uSunWay), 0.0) * smoothstep(-0.02, 0.1, dot(plain, uSunWay)); if (sun > 0.0) sun *= sunAt(vAt + normalize(vFace) * 4.0);
  vec3 lit = lightOn(c, sun, f) * (1.0 - 0.5 * deep * down) + c * lampOn(vAt, f); vec3 e = normalize(vAt - cameraPosition);
  lit += under * (ice * vec3(0.25, 0.6, 0.7) * (0.12 + 0.75 * pow(max(1.0 - down, 0.0), 2.5)) * (0.3 + 1.2 * smoothstep(0.35, 0.65, fbm(vAt * 0.014 + 9.0))) * (0.5 + band) + textureLod(uSky, reflect(e, f), 4.0).rgb * 0.35 * pow(max(1.0 - min(abs(dot(e, f)), 1.0), 0.0), 3.0));
  lit += sun * (1.0 - steep) * (1.0 - deep) * vec3(1.0, 0.8, 0.65) * smoothstep(0.8, 0.9, n3(vAt * 4.1)) * 0.35 * smoothstep(260.0, 40.0, l);
  gl_FragColor = vec4(held(hazed(lit, vAt)), 1.0); ${OUT}
}`;
const ICE = /* glsl */ `
${HEAD}
void main() {
  vec3 plain = normalize(vFace), e = normalize(vAt - cameraPosition); float l = distance(vAt, cameraPosition), a = fbm(vec3(vAt.xz * 0.09, vAt.y * 0.012)), b = fbm(vec3(vAt.xz * 0.34, vAt.y * 0.05)), cloud = fbm(vAt * 0.012 + 2.0);
  vec3 f = normalize(plain + 0.55 * (vec3(a, b, fbm(vec3(vAt.zx * 0.12, vAt.y * 0.02 + 4.0))) - 0.48)); float sun = max(dot(f, uSunWay), 0.0), open = sunAt(vAt + plain * 2.5), facing = max(dot(f, -e), 0.0);
  // thin at the pipes' edges, deep between them; the low sun goes in on one side and comes out green-blue on the other
  float through = pow(max(0.5 + 0.5 * dot(plain, uSunWay), 0.0), 1.5), body = clamp(vThick * 1.25 + 0.35 * (cloud - 0.5), 0.0, 1.0);
  vec3 deep = vec3(0.006, 0.055, 0.13), heart = vec3(0.016, 0.2, 0.235), skin = vec3(0.17, 0.27, 0.33), c = mix(deep, heart, smoothstep(0.1, 0.75, body + 0.3 * (a - 0.5))); c = mix(c, skin, smoothstep(0.5, 0.75, b) * 0.55 * body);
  float snow = smoothstep(0.42, 0.8, plain.y + 0.3 * (a - 0.5)); c = mix(c, vec3(0.44, 0.48, 0.56), snow);
  vec3 lit = lightOn(c, sun * open, f) + c * lampOn(vAt, f) * 1.3;
  lit += (1.0 - snow) * heart * (0.13 + 0.52 * through * (0.2 + 0.8 * open)) * vec3(0.7, 1.0, 0.95) * (0.12 + 1.5 * smoothstep(0.38, 0.68, cloud)) * (0.35 + 0.65 * facing) * (0.15 + 1.2 * body);
  vec3 h = normalize(uSunWay - e); lit += (1.0 - snow) * (vec3(1.7, 1.0, 0.62) * open * (pow(max(dot(h, f), 0.0), 60.0) * 0.9 + pow(max(dot(h, f), 0.0), 9.0) * 0.13) + textureLod(uSky, reflect(e, f), 3.0).rgb * (0.08 + 0.7 * pow(max(1.0 - facing, 0.0), 4.0)));
  gl_FragColor = vec4(held(hazed(lit, vAt)), 1.0); ${OUT}
}`;
const AT = 'attribute float aThick; uniform float uLump; varying vec3 vAt, vFace; varying float vThick; void main() { vThick = aThick + uLump; vAt = (modelMatrix * vec4(position, 1.0)).xyz; vFace = normal; gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }';

const WARM = 0xffb45a, WHITE = 0xfff0d2, RED = 0xff4a32, HULL = 0xc9ccd0, STEEL = 0x77808c, DARK = 0x2c323b, ORANGE = 0xd4582c, TEAL = 0x2a7a86;
/** The station: three long huts on legs, a tower, a mast, a landing round; and the supply ship the ice has kept. */
function station(b) {
  const [x, z] = BASE, y = heightAt(x, z), hut = (px, pz, long, hue, up = 0) => { const Y = 27 + up; for (let k = 0; k <= 2; k++) for (const e of [-1, 1]) { const q = px - long / 2 + 8 + (k * (long - 16)) / 2; b.beam([q, Y, pz + e * 7], [q + (k - 1) * 4, -6, pz + e * 15], 1.7, STEEL).drum([q + (k - 1) * 4, 0.6, pz + e * 14.4], 4, 1.4, DARK); } b.beam([px - long / 2, Y, pz], [px + long / 2, Y, pz], 12.5, HULL); for (const e of [-1, 1]) b.ball([px + (e * long) / 2, Y, pz], 12.5, hue, 0, 1).drum([px + e * long * 0.28, Y + 13, pz], 4, 4, STEEL);
    for (let q = -long / 2 + 5; q < long / 2; q += 13) { b.beam([px + q - 1.2, Y, pz], [px + q + 1.2, Y, pz], 13.3, hue); if (q + 8 < long / 2) for (const e of [-1, 1]) b.box([px + q + 6.5, Y + 2.4, pz + e * 12.3], [7, 4.4, 1.2], DARK).box([px + q + 6.5, Y + 2.4, pz + e * 12.8], [5.8, 3.3, 0.9], WARM, 0.95); } b.box([px, Y - 12, pz], [long * 0.9, 2, 15], DARK); };
  b.at(x, y, z, 0.3); hut(0, 0, 92, ORANGE); hut(-14, -46, 74, TEAL, 7); hut(64, -38, 50, ORANGE, 3); b.beam([-20, 29, 0], [-20, 32, -46], 6, HULL).beam([32, 28, 0], [56, 30, -38], 6, HULL).truss([20, 0, -24], [20, 72, -24], 12, 8, STEEL).drum([20, 76, -24], 15, 10, HULL).drum([20, 82, -24], 17, 2, ORANGE).drum([20, 76.5, -24], 15.4, 4.4, WARM).ball([20, 84, -24], 8, 0x21394a, 0, 0.8);
  for (let k = 0; k < 14; k++) { const a = (k / 14) * 6.283; b.box([20 + Math.cos(a) * 15.3, 76.5, -24 + Math.sin(a) * 15.3], [2.6, 3.6, 2.6], WARM, 0.9); }
  b.truss([-78, 0, -18], [-78, 172, -18], 8, 17, ORANGE).beam([-78, 170, -18], [-78, 198, -18], 0.7, STEEL); for (const h of [60, 116, 199]) b.ball([-78, h, -18], h > 190 ? 2.4 : 1.7, RED, 1); for (let k = 0; k < 3; k++) { const a = k * 2.094 + 0.5; for (const h of [90, 160]) b.beam([-78, h, -18], [-78 + Math.cos(a) * h * 0.55, 0, -18 + Math.sin(a) * h * 0.55], 0.28, DARK); } b.rim([-78, 128, -18], 9, STEEL).ball([-70, 138, -12], 7, HULL, 0, 1);
  b.beam([40, 20, 10], [52, 0, 44], 2, STEEL).drum([80, 1, 74], 38, 6, STEEL).drum([80, 4.4, 74], 36, 0.9, ORANGE).drum([80, 4.9, 74], 29, 0.9, 0x9aa2ac).drum([80, 5.3, 74], 10, 0.9, ORANGE); for (let k = 0; k < 12; k++) { const a = (k / 12) * 6.283; b.ball([80 + Math.cos(a) * 37, 6.5, 74 + Math.sin(a) * 37], 1.3, k % 3 ? WARM : RED, 1); }
  for (const [px, pz, yaw] of [[-30, 48, 0.8], [-8, 70, 1.1]]) b.at(x + px, heightAt(x + px, z + pz) + 1, z + pz, yaw).box([0, 2.6, 0], [10, 3.6, 19], DARK).box([0, 7, -1], [8.6, 6, 14], ORANGE).box([0, 8, 6.2], [7.4, 3, 0.8], 0x16242e).ball([-3, 4.8, 8.4], 0.9, WHITE, 1).ball([3, 4.8, 8.4], 0.9, WHITE, 1);
  const mesh = buildShipMesh(planShip(createRng(3), 'freighter', null, null, 1, 'tanker'), hullPalette()), sx = x - 190, sz = z + 20; b.at(sx, heightAt(sx, sz) + 17, sz, 0.95, -0.16, 0.2).ship(mesh, { ...hullPalette() }, 5.2, 0); b.ball([0, 17, 22], 1.4, RED, 1).ball([-15, 4, -38], 1.3, WARM, 1);
  // lamps on poles to the crevasse, and down in it along both its walls
  for (const [px, pz] of POLES) b.at(px, heightAt(px, pz), pz).beam([0, -3, 0], [0, 15, 0], 0.6, STEEL).ball([0, 16, 0], 1.5, WARM, 1);
  for (const [px, pz, h] of DEEP) b.at(px, h, pz).ball([0, 0, 0], 1.9, WARM, 1).box([0, 3, 0], [1.4, 5, 1.4], DARK);
}
const POLES = [[150, -420], [205, -395], [262, -400], [196, -340], [222, -280], [236, -215], [254, -150], [262, -80], [282, -10], [300, 70]];
const DEEP = []; for (let k = 0; k < 15; k++) { const q = CRACKS[0][0], s = 1.1 + k * 0.25, i = Math.min(q.length - 2, Math.floor(s)), t = s - i, x = q[i][0] + (q[i + 1][0] - q[i][0]) * t, z = q[i][1] + (q[i + 1][1] - q[i][1]) * t; for (const e of k % 2 ? [-1] : [1]) for (let o = 10; o < 90; o += 2) if (heightAt(x + e * o, z) > -95) { DEEP.push([x + e * (o - 3), z, heightAt(x + e * o, z) + 7]); break; } }
/** Ice and snow grown over the station, the ship and across the crevasse, with its icicles. */
function grown(b, r) {
  const lump = new THREE.IcosahedronGeometry(1, 4), p = lump.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.74 + 0.5 * folds(p.getX(i) * 1.9 + 5, p.getZ(i) * 1.9 + p.getY(i) * 1.3 + 5); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } lump.computeVertexNormals(); const spike = new THREE.ConeGeometry(1, 1, 7, 1, true).toNonIndexed().translate(0, 0.5, 0).rotateX(Math.PI);
  const big = (x, y, z, w, h, d) => b.part(lump, new THREE.Matrix4().makeScale(w, h, d).setPosition(x, y, z), 0xffffff), hang = (x, y, z, w, l) => b.part(spike, new THREE.Matrix4().makeScale(w, l, w).setPosition(x, y, z), 0xffffff);
  const [x, z] = BASE, y = heightAt(x, z); b.at(x, y, z, 0.3); big(-52, 14, -46, 26, 34, 24); big(-44, 4, -4, 21, 24, 19); big(-26, 44, -50, 30, 9, 15); big(-20, 41, -2, 27, 6, 11); big(66, 43, -40, 22, 6, 11); big(-80, 2, -18, 15, 14, 15); big(70, 3, -62, 30, 18, 20); big(20, 2, -24, 13, 10, 13);
  for (let i = 0; i < 90; i++) { const [px, pz, Y, long] = [[0, 0, 27, 92], [-14, -46, 34, 74], [64, -38, 30, 50]][i % 3]; hang(px + (r.next() - 0.5) * long, Y - 8, pz + (i % 2 ? 1 : -1) * (9 + 2 * r.next()), 0.7 + r.next(), 5 + 15 * r.next() ** 2); }
  const sx = x - 190, sz = z + 20; b.at(sx, heightAt(sx, sz), sz, 0.95); big(0, -1, 30, 36, 20, 30); big(-20, 0, 2, 22, 14, 40); big(18, -2, -12, 18, 9, 26); big(6, 34, 20, 15, 7, 18);
  for (const [s, drop] of [[1.62, 16], [2.72, 30], [3.6, 12]]) { const q = CRACKS[0][0], i = Math.floor(s), t = s - i, bx = q[i][0] + (q[i + 1][0] - q[i][0]) * t, bz = q[i][1] + (q[i + 1][1] - q[i][1]) * t; b.at(bx, -drop, bz, 0.22); big(0, 0, 0, 92, 13, 19); for (let k = 0; k < 26; k++) hang((r.next() - 0.5) * 120, -7, (r.next() - 0.5) * 18, 1.1 + 1.6 * r.next(), 8 + 34 * r.next() ** 2); }
  for (let i = 0; i < 46; i++) { const px = -430 + 860 * r.next(), pz = cliffAt(px) + 130 + 120 * r.next(), s = 5 + 20 * r.next() ** 3; if (Math.hypot(px - x, pz - z) < 130) continue; b.at(px, heightAt(px, pz), pz, r.next() * 6); big(0, s * 0.2, 0, s, s * 0.8, s); }
}

/** As createRing. */
export function createIce() {
  const r = createRng(9).fork('draft ice'), object = new THREE.Group(), uTime = { value: 0 }, ball = new THREE.SphereGeometry(1000, 48, 24);
  const sky = createCubeBake(ball, { vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: SKY, uniforms: { uNoise, uSunWay: { value: SUN }, uSky: { value: null }, uTime } }, null, { face: 1536, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const near = sunPicture(SUN, V(40, 120, -420), 760), wide = sunPicture(SUN, V(0, 300, -500), 3600, 'Wide');
  const lamps = groundPicture(1024, 1200, (ctx) => { const [x, z] = BASE; pool(ctx, x, z, 150, [255, 170, 85], 1); pool(ctx, x + 60, z - 30, 110, [255, 170, 85], 0.8); pool(ctx, x + 98, z + 47, 70, [255, 190, 120], 0.8); pool(ctx, x - 190, z + 20, 80, [255, 130, 80], 0.6); for (const [px, pz] of POLES) pool(ctx, px, pz, 44, [255, 180, 95], 0.9); for (const [px, pz] of DEEP) pool(ctx, px, pz, 40, [255, 175, 95], 0.9); });
  const uniforms = { uNoise, uSky: { value: sky.texture }, uSunWay: { value: SUN }, uTime, ...near.uniforms, ...wide.uniforms, uLamps: { value: lamps }, uRelief: { value: reliefOf(heightAt, 1536, WIDE) } };
  const paint = (fragmentShader, lump, side = THREE.FrontSide) => new THREE.ShaderMaterial({ side, uniforms: { ...uniforms, uLump: { value: lump } }, vertexShader: AT, fragmentShader });
  const land = new THREE.Mesh(groundOf(heightAt, 600, 900, 9500), paint(LAND, 0)), sheet = new THREE.Mesh(falls(), paint(ICE, 0, THREE.DoubleSide)), a = builder(), b = builder(); station(a); grown(b, r);
  const built = a.mesh(builtPaint(AIR, uniforms, [0.42, 0.46, 0.54], { stain: 'c = mix(c, c * vec3(0.62, 0.66, 0.74), smoothstep(0.48, 0.7, streak) * 0.6); c = mix(c, vec3(0.42, 0.46, 0.54), smoothstep(0.45, 0.85, f.y + 0.5 * (wear - 0.5)) * 0.9);', lamps: LAMPS, shadow: SHADOW_TWO })), over = b.mesh(paint(ICE, 0.5));
  const dome = new THREE.Mesh(ball, new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms, vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0)).xyww; }', fragmentShader: `varying vec3 vDir; uniform samplerCube uSky; void main() { gl_FragColor = vec4(textureLod(uSky, vDir, 0.0).rgb, 1.0); ${OUT} }` })); dome.renderOrder = 100;
  // snow off the crests: one draw of soft streamers, down the wind
  const spots = []; for (let i = 0; i < 14000 && spots.length < 60; i++) { const x = r.range(-3000, 3000), z = r.range(-3200, -500), h = heightAt(x, z); if (h > 380 && h - heightAt(x + 50, z + 10) > 24 && h - heightAt(x - 50, z - 10) > -8) spots.push([x, h, z]); }
  const snow = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1, 8, 1), new THREE.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'varying vec2 vOn; varying vec3 vAt; varying float vSeed; void main() { vOn = uv; vec3 o = instanceMatrix[3].xyz; vSeed = fract(o.x * 0.137 + o.z * 0.071); float s = 220.0 + 330.0 * vSeed; vAt = o + normalize(vec3(1.0, 0.05, 0.2)) * uv.x * s + vec3(0.0, (uv.y - 0.3) * s * (0.08 + 0.3 * uv.x), 0.0); gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }',
    fragmentShader: `varying vec2 vOn; varying vec3 vAt; varying float vSeed;\n${PARS}\n${AIR}\nvoid main() { float f = fbm(vec3(vOn.x * 5.0 - uTime * 0.6, vOn.y * 3.0, vSeed * 40.0)) * 0.7 + 0.4 * fbm(vec3(vOn.x * 14.0 - uTime * 1.2, vOn.y * 8.0, vSeed * 9.0)), y = abs(vOn.y - 0.45) * 2.0, a = smoothstep(0.3, 0.64, f) * smoothstep(1.0, 0.15, y) * smoothstep(0.0, 0.05, vOn.x) * pow(max(1.0 - vOn.x, 0.0), 1.3) * 0.42; gl_FragColor = vec4(held(hazed(vec3(0.8, 0.52, 0.5), vAt)), a); ${OUT} }` }), spots.length);
  spots.forEach(([x, y, z], i) => snow.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, y, z))); snow.renderOrder = 120;
  const casts = [land, sheet, built, over]; object.add(...casts, dome, snow); object.traverse((o) => { o.frustumCulled = false; });
  return { object, sun: SUN, bake(renderer) { sky.bake(renderer); near.draw(renderer, casts); wide.draw(renderer, [land, sheet]); }, update(time) { uTime.value = time; } };
}
