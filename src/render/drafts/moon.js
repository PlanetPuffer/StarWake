// Draft C: a moon. Grey dust and craters under a black sky, its planet huge over the edge of the world; on the floor of a
// great crater a base: a glazed garden dome, halls half sunk in the dust, pads with ships on their legs, rovers' tracks,
// and a launch rail that runs up the crater's wall and throws freight to orbit. No air: nothing is hazed, shadows are hard.
import * as THREE from 'three';
import { createRng } from '../../core/rng.js';
import { DROPSHIP_PAINTS, hullPalette, tenderPalette } from '../../gen/palettes.js';
import { planLander, planShip } from '../../gen/shipplan.js';
import { createCubeBake } from '../cubebake.js';
import { uNoise } from '../roguenoise.js';
import { buildShipMesh } from '../ships.js';
import { OUT, PARS, SHADOW_TWO, builder, builtPaint, sunPicture } from './kit.js';
import { V, ease, folds, groundOf, groundPicture, hash, offLine, pitted, pool, reliefOf } from './shapes.js';

const SUN = V(0.9, 0.37, -0.1).normalize(), WORLD = V(-0.4, 0.2, -0.88).normalize(), ROUND = 26000, WIDE = 1900;
/** The halls: [x, z, radius]; the tunnels between them and the garden dome, by number (-1 the garden). */
const HALLS = [[150, 62, 34], [128, -84, 30], [-20, -168, 38], [-146, -66, 32], [-120, 92, 36], [34, 172, 28], [-232, 34, 24], [212, -14, 22]];
const TUNNELS = [[-1, 0], [-1, 1], [-1, 2], [-1, 3], [-1, 4], [-1, 5], [3, 6], [4, 6], [0, 7], [1, 7]];
/** The pads: [x, z, colour, what stands there]. */
const PADS = [[-300, 168, 0x1f8f92, 'compact'], [330, 92, 0xd8663a, 'hegemony'], [268, -214, 0xd9a13a, 'tanker'], [-292, -176, 0x6d63b8, 'train'], [90, 318, 0xd9a13a, 'tanker']];
/** Ships set down out on the dust. */
const OUT_THERE = [[-560, 420, 'hegemony', 0.9], [560, -300, 'compact', 2.2], [-210, 560, 'train', -0.6], [420, 380, 'tanker', 2.4], [-590, -330, 'tanker', 0.3], [22, -790, 'hegemony', 2.5]];
const spot = (i) => (i < 0 ? [0, 0] : HALLS[i]);
const RAIL = new THREE.CatmullRomCurve3([V(-70, 15, -232), V(-190, 15, -480), V(-310, 17, -735), V(-392, 28, -950), V(-436, 104, -1060), V(-476, 226, -1158), V(-514, 368, -1250), V(-556, 530, -1345)]);

function craters(x, z, size, seed, share) {
  const i0 = Math.floor(x / size), j0 = Math.floor(z / size); let h = 0;
  for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) {
    const a = hash(i + seed, j), b = hash(i, j + seed * 3.7); if (hash(i * 1.7 + seed, j * 2.3) > share) continue;
    const r = size * (0.14 + 0.36 * b * b), t = Math.hypot(x - (i + 0.2 + 0.6 * a) * size, z - (j + 0.2 + 0.6 * hash(j, i + seed)) * size) / r; if (t > 2.6) continue;
    h += r * 0.3 * (t < 1 ? Math.max(-0.72, -1 + 1.3 * t ** 2.3) : 0.3 * Math.max(0, 1 - (t - 1) / 1.6) ** 2.6);
  }
  return h;
}
/** Craters set where they are wanted: [x, z, radius, depth]. */
const PITS = [[-520, 620, 120, 44], [215, 560, 78, 30], [-690, 120, 105, 40], [-90, 420, 30, 10], [-430, 300, 36, 13], [520, 190, 66, 24], [60, -420, 88, 32], [-690, -560, 130, 46], [330, -420, 46, 16], [-240, 760, 60, 20], [-430, -470, 50, 17], [110, -900, 84, 30]];
/** The ground: the crater's floor, its stepped walls and rim, rounded mountains past it, small craters over all, and the world's own curve. */
function heightAt(x, z) {
  const d = Math.hypot(x, z + 40), a = Math.atan2(z + 40, x), r = d * (1 + 0.2 * (folds(Math.cos(a) * 2.2 + 5, Math.sin(a) * 2.2 + 9) - 0.5)), lump = folds(x * 0.004, z * 0.004);
  const up = ease(980, 1480, r + 120 * (lump - 0.5)), s = up * 4, k = Math.floor(s), wall = (k + ease(0.25, 0.85, s - k)) / 4;
  let h = (0.55 * wall + 0.45 * up) * (390 + 260 * (folds(Math.cos(a) * 1.7, Math.sin(a) * 1.7 + 3) - 0.5)) * (1 - 0.72 * ease(1480, 2900, r));
  const swell = folds(x * 0.00052 + 4, z * 0.00052 + 1), high = ease(1900, 3600, d); h += high * (1500 * swell ** 2.1 + 260 * folds(x * 0.0016, z * 0.0016));
  // the peaks in the middle of the crater, to one side of the base
  for (const [px, pz, w, t] of [[640, -560, 250, 235], [800, -400, 190, 130], [480, -700, 150, 110]]) { const q = Math.hypot(x - px, z - pz) / w; if (q < 2.2) h += t * Math.exp(-q * q * 1.9) * (0.72 + 0.6 * folds(x * 0.011, z * 0.011)); }
  const wild = ease(300, 620, d); h += wild * (craters(x, z, 310, 3, 0.62) + 14 * (lump - 0.4)) + ease(900, 2200, d) * craters(x, z, 1100, 11, 0.7) + (0.25 + 0.75 * wild) * craters(x, z, 96, 7, 0.34) * ease(190, 330, d);
  for (const [px, pz, w, t] of PITS) { const q = Math.hypot(x - px, z - pz) / (w * (1 + 0.16 * (folds(x * 0.03, z * 0.03) - 0.5))); if (q < 2.6) h += t * (q < 1 ? Math.max(-0.95, -1 + 1.34 * q ** 2.6) : 0.34 * Math.max(0, 1 - (q - 1) / 1.6) ** 3) * (0.9 + 0.2 * lump); }
  h -= (h + (x * x + z * z) / (2 * ROUND)) * ease(150, 95, Math.hypot(x + 205, z + 760)); // the yard stands on levelled ground
  // dust heaped against the halls and the tunnels
  if (d < 420) { let bank = 0; for (const [hx, hz, hr] of HALLS) bank = Math.max(bank, 8 * Math.exp(-(((Math.hypot(x - hx, z - hz) - hr * 0.9) / 15) ** 2))); for (const [p, q] of TUNNELS) bank = Math.max(bank, 6.5 * Math.exp(-((offLine(x, z, spot(p), spot(q)) / 13) ** 2))); h += bank * ease(70, 100, Math.hypot(x, z)) * (0.7 + 0.6 * folds(x * 0.05, z * 0.05)); }
  return h - (x * x + z * z) / (2 * ROUND);
}

const SKY = /* glsl */ `
varying vec3 vDir;
uniform vec3 uWorld;
${PARS}
float many(vec3 p) { return fbm(p) * 0.78 + 0.16 * fbm(p * 5.3 + 3.0) + 0.06 * fbm(p * 21.0 + 1.0); }
vec3 stars(vec3 d, float size, float share, float seed) { vec3 p = d * size, i = floor(p), o = vec3(n3(i + seed), n3(i.zxy + seed + 9.0), n3(i.yzx + seed + 21.0)); float w = n3(i.yxz * 1.0 + seed + 33.0), q = length(cross(normalize(i + 0.2 + 0.6 * o), d)) * size; return step(1.0 - share, w) * smoothstep(0.1, 0.0, q) * (0.35 + 4.0 * pow(max(o.x, 0.0), 4.0)) * mix(vec3(0.7, 0.82, 1.0), vec3(1.0, 0.82, 0.62), o.y); }
void main() {
  vec3 d = normalize(vDir); float s = max(dot(d, uSunWay), 0.0);
  vec3 pole = normalize(vec3(0.55, 0.62, -0.2)); float river = dot(d, pole) + 0.1 * (many(d * 3.0) - 0.5), milk = exp(-river * river * 22.0), dust = many(d * 6.0 + 4.0);
  vec3 c = vec3(0.0022, 0.003, 0.0055) + milk * (0.25 + 1.3 * many(d * 4.0)) * mix(vec3(0.02, 0.026, 0.045), vec3(0.05, 0.036, 0.036), many(d * 2.0 + 7.0)) * (1.0 - 0.85 * smoothstep(0.46, 0.64, dust) * smoothstep(0.3, 0.9, milk));
  c += stars(d, 46.0, 0.16, 1.0) * 0.7 + stars(d, 110.0, 0.14 + 0.25 * milk, 5.0) * 0.32 + stars(d, 210.0, 0.1 + 0.3 * milk, 11.0) * 0.14;
  // the planet: seas, dry land, cloud in whorls, its towns by night, its thin air
  const float R = 0.37; float along = dot(d, uWorld), off = sqrt(max(1.0 - along * along, 0.0)), inside = R * R - off * off; vec3 rim = normalize(d - uWorld * along + 1e-5);
  if (along > 0.0) c += vec3(0.16, 0.42, 1.0) * exp(-max(off - R, 0.0) * 95.0) * smoothstep(-0.25, 0.5, dot(rim, uSunWay)) * 0.75;
  if (along > 0.0 && inside > 0.0) {
    vec3 n = normalize((d * (along - sqrt(inside)) - uWorld) / R), q = n * 1.9 + vec3(7.1, 1.4, 5.2); float day = dot(n, uSunWay), lit = smoothstep(-0.07, 0.5, day) * (0.25 + 0.85 * max(day, 0.0) + 0.1), edge = 1.0 - min(max(dot(n, -d), 0.0), 1.0);
    float land = many(q + 0.6 * many(q * 1.7)) + 0.06 * (many(q * 7.0) - 0.5), dry = smoothstep(0.55, 0.562, land);
    vec3 sea = mix(vec3(0.008, 0.05, 0.16), vec3(0.03, 0.24, 0.34), smoothstep(0.47, 0.552, land)), soil = mix(vec3(0.34, 0.24, 0.13), vec3(0.08, 0.17, 0.07), smoothstep(0.4, 0.62, many(q * 2.3 + 9.0))) * (0.6 + 0.8 * many(q * 9.0));
    vec3 w = q * 1.5 + vec3(2.6, 0.5, 2.6) * (many(q * 1.1 + 5.0) - 0.5), w2 = w * vec3(2.0, 4.2, 2.0) + 2.2 * many(w * 2.2); float cloud = smoothstep(0.47, 0.66, many(w) * 0.55 + many(w2) * 0.55 + 0.06 * sin(n.y * 9.0)), thin = smoothstep(0.4, 0.8, many(w2 * 1.3 + 4.0));
    float shade = smoothstep(0.5, 0.74, many(w + uSunWay * 0.09) * 0.55 + many(w2 + uSunWay * 0.3) * 0.55);
    vec3 g = mix(mix(sea, soil, dry), vec3(0.8, 0.84, 0.9) * (1.06 - 0.5 * shade), clamp(cloud + 0.25 * thin, 0.0, 1.0)); vec3 glint = reflect(d, n); g += vec3(0.5, 0.45, 0.35) * pow(max(dot(glint, uSunWay), 0.0), 26.0) * (1.0 - dry) * (1.0 - cloud);
    g = g * lit * vec3(1.05, 1.0, 0.96) * 0.95 + vec3(0.9, 0.5, 0.2) * smoothstep(0.02, -0.16, day) * dry * (1.0 - cloud) * smoothstep(0.62, 0.8, n3(q * 46.0)) * smoothstep(0.45, 0.6, many(q * 5.0)) * 0.7;
    g += mix(vec3(0.7, 0.3, 0.12), vec3(0.14, 0.38, 0.85), smoothstep(-0.05, 0.25, day)) * pow(max(edge, 0.0), 2.6) * smoothstep(-0.2, 0.25, day) * 0.9; c = mix(c, g, smoothstep(0.0, 0.002, inside));
  }
  c += vec3(1.0, 0.95, 0.86) * (0.05 * pow(max(s, 0.0), 60.0) + 0.5 * pow(max(s, 0.0), 900.0) + 9.0 * smoothstep(0.9997, 0.9998, s));
  gl_FragColor = vec4(c, 1.0);
}`;
// No air: `hazed` changes nothing. In shadow there is the planet's blue, and a little of the lit ground's own warmth on what faces down.
const AIR = /* glsl */ `
uniform vec3 uWorld;
vec3 hazed(vec3 lit, vec3 at) { return lit; }
vec3 lightOn(vec3 c, float sun, vec3 f) { return c * (vec3(1.5, 1.4, 1.26) * pow(max(sun, 0.0), 0.8) + vec3(0.05, 0.105, 0.24) * (0.3 + 0.7 * max(dot(f, uWorld) * 0.7 + 0.3, 0.0)) + vec3(0.05, 0.042, 0.034) * (0.5 - 0.5 * f.y)); }`;
const LAMPS = /* glsl */ `
uniform sampler2D uLamps;
vec3 lampOn(vec3 at, vec3 f) { vec3 l = texture2D(uLamps, at.xz / 2000.0 + 0.5).rgb; return l * l * 2.4 * smoothstep(46.0, 2.0, at.y) * (0.6 + 0.4 * abs(f.y)); }`;
const LAND = /* glsl */ `
varying vec3 vAt, vFace; varying float vRock;
uniform sampler2D uRelief, uDust, uMarks;
${PARS}
${SHADOW_TWO}
${AIR}
${LAMPS}
void main() {
  float l = distance(vAt, cameraPosition), big = fbm(vAt * 0.0022 + 3.0), mid = fbm(vAt * 0.021), fine = fbm(vAt * 0.33); vec2 p = vAt.xz, on = p / ${(WIDE * 2).toFixed(1)} + 0.5;
  float inside = (1.0 - vRock) * smoothstep(0.5, 0.48, max(abs(on.x - 0.5), abs(on.y - 0.5))); vec3 f = normalize(vFace); vec2 r = texture2D(uRelief, on).xy; f = normalize(mix(f, vec3(r.x, sqrt(max(1.0 - dot(r, r), 0.0)), r.y), inside));
  float base = smoothstep(340.0, 200.0, length(p)) * (1.0 - vRock), steep = smoothstep(0.9, 0.7, f.y);
  // the same pitted dust laid at three sizes, each turned its own way
  vec4 a = texture2D(uDust, p / 760.0), b = texture2D(uDust, mat2(0.8, 0.6, -0.6, 0.8) * p / 171.0 + 0.3), d = texture2D(uDust, mat2(0.28, -0.96, 0.96, 0.28) * p / 31.0);
  vec2 sa = a.xy - 0.5, sb = (b.xy - 0.5) * mat2(0.8, 0.6, -0.6, 0.8), sd = (d.xy - 0.5) * mat2(0.28, -0.96, 0.96, 0.28); float calm = 1.0 - 0.72 * base;
  vec2 bump = (sa * 1.3 * smoothstep(300.0, 900.0, l + 500.0 * (1.0 - base)) + sb * 1.15) * calm + sd * (0.3 + 0.5 * calm) * smoothstep(900.0, 200.0, l);
  f = normalize(f + vec3(bump.x, 0.0, bump.y) * (1.0 - vRock * 0.6)); f = normalize(f + steep * 0.5 * (vec3(fbm(vec3(p * 0.06, vAt.y * 0.01)), 0.0, fbm(vec3(p.yx * 0.06, vAt.y * 0.01 + 5.0))) - vec3(0.45, 0.0, 0.45)));
  vec3 cold = vec3(0.125, 0.138, 0.165), warm = vec3(0.235, 0.2, 0.165), c = mix(cold, warm, smoothstep(0.34, 0.62, big + 0.3 * (mid - 0.5)));
  c *= 0.62 + 0.55 * a.b + 0.5 * (b.b - 0.43) + 0.45 * (d.b - 0.43) * smoothstep(700.0, 100.0, l) + 0.3 * (mid - 0.5);
  c = mix(c, vec3(0.27, 0.25, 0.23) * (0.75 + 0.5 * fbm(vec3(p * 0.03, vAt.y * 0.09))), steep * 0.6); c = mix(c, vec3(0.25, 0.185, 0.13) * (0.7 + 0.5 * fine), steep * smoothstep(0.55, 0.7, fbm(vec3(p * 0.004, vAt.y * 0.03))) * 0.6);
  vec3 m = texture2D(uMarks, p / 2000.0 + 0.5).rgb * (1.0 - vRock); c *= 1.0 - 0.62 * m.r; c = mix(c, vec3(0.34, 0.325, 0.3), m.g * 0.55); c *= 1.0 - 0.7 * m.b;
  float sun = max(dot(f, uSunWay), 0.0) * smoothstep(-0.02, 0.08, dot(normalize(vFace), uSunWay)); if (sun > 0.0) sun *= sunAt(vAt + normalize(vFace) * 1.2);
  // dust throws light back the way it came
  vec3 eye = normalize(cameraPosition - vAt); sun *= 0.94 + 0.3 * pow(max(dot(eye, uSunWay), 0.0), 3.0);
  gl_FragColor = vec4(held(lightOn(c, sun, f) + c * lampOn(vAt, f)), 1.0);
  ${OUT}
}`;
const AT = 'uniform float uRock; varying vec3 vAt, vFace; varying float vRock; void main() { vRock = uRock; vAt = (modelMatrix * vec4(position, 1.0)).xyz; vFace = normal; gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }';
const GLASS = /* glsl */ `
varying vec3 vAt, vFace;
${PARS}
${SHADOW_TWO}
void main() {
  vec3 f = normalize(vFace), e = normalize(vAt - cameraPosition); float away = 1.0 - min(abs(dot(e, f)), 1.0), skin = 0.05 + 0.95 * pow(max(away, 0.0), 4.0); vec3 back = reflect(e, f);
  vec3 c = textureLod(uSky, vec3(back.x, abs(back.y), back.z), 1.0).rgb * 1.6 + vec3(0.03, 0.09, 0.12) + vec3(1.0, 0.94, 0.84) * (pow(max(dot(back, uSunWay), 0.0), 240.0) * 1.4 + 0.1 * pow(max(dot(back, uSunWay), 0.0), 8.0)) * sunAt(vAt + f * 2.0);
  c += vec3(0.3, 0.16, 0.05) * smoothstep(34.0, 0.0, vAt.y) * 0.5;
  gl_FragColor = vec4(held(c), clamp(0.2 + skin * 0.75, 0.0, 0.92)); ${OUT}
}`;

const WARM = 0xffb45a, WHITE = 0xfff0d2, COOL = 0x9fe0ff, PALE = 0xd9d6cc, STEEL = 0x8b929c, DARK = 0x33383f, GOLD = 0xc79345;
/** The garden under glass, its ribs, and the halls and tunnels about it. */
function halls(b, r) {
  const ring = (R, y, n, each) => { for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; each(Math.cos(a) * R, y, Math.sin(a) * R, a, i); } };
  b.at(0, 0, 0).drum([0, 1, 0], 86, 9, STEEL).drum([0, 5.6, 0], 83, 1, PALE).drum([0, 6.4, 0], 77, 0.6, 0x2f5a30);
  ring(86.3, 2.6, 56, (x, y, z, a) => b.at(x, y, z, -a).box([0, 0, 0], [0.7, 2.4, 5.4], WARM, 0.85).at(0, 0, 0));
  // ribs: great circles over the top, hoops round
  const S = 82, on = (a, e) => [Math.cos(a) * Math.cos(e) * S, 4 + Math.sin(e) * S * 0.82, Math.sin(a) * Math.cos(e) * S];
  for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2, a2 = a + Math.PI / 9; for (let k = 0; k < 7; k++) { const e = (k / 7) * 1.44, e2 = ((k + 1) / 7) * 1.44; b.beam(on(a, e), on(a, e2), 0.75, PALE, { square: true }); if (k) b.beam(on(a, e), on(a2, e), 0.5, PALE, { square: true }); if (k < 5) b.beam(on(k % 2 ? a : a2, e), on(k % 2 ? a2 : a, e2), 0.3, STEEL, { square: true }); } }
  b.drum([0, 4 + S * 0.82, 0], 11, 3, STEEL).drum([0, 7 + S * 0.82, 0], 6, 4, PALE).beam([0, 70, 0], [0, 104, 0], 0.5, STEEL).ball([0, 105, 0], 1.4, WARM, 1);
  // the garden: a stepped tower of lit floors, lawns, trees, a pool
  for (let k = 0; k < 5; k++) { const w = 21 - k * 3.4, y = 8 + k * 9; b.drum([0, y + 3, 0], w, 8, PALE).drum([0, y + 7.6, 0], w + 3.5, 1.2, STEEL); ring(w + 2.4, y + 9, 12 - k, (x, yy, z) => b.ball([x, yy, z], 2.1, 0x4c8a3a)); ring(w + 0.1, y + 3.4, 18 - k * 2, (x, yy, z, a) => b.at(x, yy, z, -a).box([0, 0, 0], [0.5, 4, 3.2], WARM, 0.8).at(0, 0, 0)); }
  for (let i = 0; i < 150; i++) { const a = r.next() * 6.283, d = 30 + 44 * Math.sqrt(r.next()), s = 2.4 + 4.2 * r.next(), x = Math.cos(a) * d, z = Math.sin(a) * d; if (Math.abs(Math.sin(a * 3)) < 0.16) continue; b.beam([x, 6, z], [x, 8 + s, z], 0.5, 0x6b4a33).ball([x, 8 + s * 1.3, z], s, [0x3d7a35, 0x6c9a3c, 0x2f6a48, 0xb98a3a][i % 4], 0, 1.15); }
  ring(52, 9, 18, (x, y, z) => b.ball([x, y, z], 1, WARM, 1));
  HALLS.forEach(([x, z, R], i) => {
    const y = 3, hue = [GOLD, 0x2c7f86, 0xc9663c, 0x6d63b8][i % 4], tall = R * (i % 3 === 2 ? 0.95 : 0.72);
    b.at(x, y, z, i * 0.9).ball([0, 0, 0], R, i % 2 ? 0xc7c4ba : PALE, 0, tall / R).drum([0, tall * 0.985, 0], R * 0.34, 3, STEEL).drum([0, tall + 2, 0], R * 0.2, 3, hue).ball([0, tall + 3.4, 0], R * 0.16, 0x21394a, 0, 0.7);
    for (const e of [0.42, 0.68]) { const rr = R * Math.cos(e) + 0.4, yy = tall * Math.sin(e), n = Math.round(rr * 0.62); for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2; if (k % 7 === 6) continue; b.at(x + Math.cos(a) * rr, y + yy, z + Math.sin(a) * rr, -a, 0, e * 0.8).box([0, 0, 0], [0.9, 2.5, 3.6], DARK).box([0.35, 0, 0], [0.6, 1.7, 2.8], k % 5 === 2 ? COOL : WARM, 0.9); } }
    b.at(x, y, z, i * 0.9); for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; for (let s = 0; s < 5; s++) { const p = (e) => [Math.cos(a) * Math.cos(e) * (R + 0.3), Math.sin(e) * tall * 1.012, Math.sin(a) * Math.cos(e) * (R + 0.3)]; b.beam(p(s * 0.25), p(s * 0.25 + 0.25), 1, k % 3 ? STEEL : hue, { square: true }); } }
    b.beam([R * 0.3, tall, 0], [R * 0.3, tall + 20 + 6 * (i % 3), 0], 0.35, STEEL).ball([R * 0.3, tall + 20 + 6 * (i % 3), 0], 0.9, WARM, 1); if (i % 2) b.box([-R * 0.7, tall * 0.75, R * 0.3], [6, 9, 6], STEEL).box([-R * 0.7, tall * 0.75 + 5, R * 0.3], [7, 1, 7], hue);
  });
  for (const [p, q] of TUNNELS) {
    const [ax, az, ar = 84] = spot(p), [bx, bz, br] = spot(q), l = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / l, uz = (bz - az) / l, from = ar - 5, to = l - br + 5, at = (d, o = 0, y = 2) => [ax + ux * d - uz * o, y, az + uz * d + ux * o];
    b.at(0, 0, 0).beam(at(from), at(to), 7.6, 0xbdbab0); for (let d = from + 5; d < to; d += 11) { b.beam(at(d - 0.9), at(d + 0.9), 8.5, STEEL); for (const e of [-1, 1]) b.beam(at(d + 3.6, e * 7, 5.4), at(d + 7.4, e * 7, 5.4), 1, WARM, { glow: 0.85, square: true }); }
  }
}
/** A pad: a raised round with its colours in rings, lamps about it, a mast and a hose arm. */
function pad(b, [x, z, hue], i) {
  const y = heightAt(x, z); b.at(x, y, z, i * 1.3).drum([0, 0, 0], 52, 10, STEEL).drum([0, 5, 0], 54, 1.6, DARK).drum([0, 6, 0], 51, 0.8, hue).drum([0, 6.5, 0], 43, 0.8, 0xb9b6ac).drum([0, 7, 0], 27, 0.8, hue).drum([0, 7.5, 0], 21, 0.8, 0xb9b6ac);
  for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2; b.at(x + Math.cos(a) * 47, y + 6.9, z + Math.sin(a) * 47, -a + i * 1.3).box([0, 0, 0], [9, 0.7, 5], 0xe9e4d6); }
  b.at(x, y, z, i * 1.3); for (let k = 0; k < 20; k++) { const a = (k / 20) * Math.PI * 2, px = Math.cos(a) * 53, pz = Math.sin(a) * 53; b.beam([px, 5, pz], [px, 9, pz], 0.5, DARK).ball([px, 9.6, pz], 1.15, k % 5 ? WARM : COOL, 1); }
  b.truss([57, -4, 0], [57, 44, 0], 6, 7, hue).box([57, 46, 0], [9, 4, 9], PALE).box([52.6, 46, 0], [0.8, 2.6, 8], WHITE, 1).beam([57, 30, 0], [30, 24, 4], 1.2, STEEL).beam([30, 24, 4], [22, 14, 4], 0.9, DARK).beam([57, 2, 3], [92, -2, 6], 2, STEEL);
  b.box([-60, 2, 14], [14, 11, 18], 0xa9a69c).box([-60, 8, 14], [15, 1, 19], hue).box([-52.6, 3, 14], [0.6, 3, 12], WARM, 0.85);
}
/** Coils on a trestle, from the base up over the rim: a pod of freight on its way, one gone. */
function rail(b) {
  const n = 64, p = V(), q = V(), t = V(), side = V(), up = V(), hoop = new THREE.TorusGeometry(15, 1.7, 8, 36).toNonIndexed(), glow = new THREE.TorusGeometry(13.6, 0.55, 6, 36).toNonIndexed(), m = new THREE.Matrix4();
  const step = (i, o, h) => { RAIL.getPointAt(Math.min(1, i / n), p); RAIL.getTangentAt(Math.min(1, i / n), t); side.set(-t.z, 0, t.x).normalize(); up.crossVectors(side, t); return p.clone().addScaledVector(side, o).addScaledVector(up, h).toArray(); };
  b.at(0, 0, 0);
  for (let i = 0; i < n; i++) {
    for (const e of [-1, 1]) b.beam(step(i, e * 7, -6), step(i + 1, e * 7, -6), 3, PALE, { square: true }).beam(step(i, e * 7, -3.9), step(i + 1, e * 7, -3.9), 0.9, COOL, { square: true, glow: 0.75 }); b.beam(step(i, 0, -10), step(i + 1, 0, -10), 4.2, STEEL, { square: true });
    for (let k = 0; k < 2; k++) b.beam(step(i + k * 0.5, -8, -7), step(i + k * 0.5, 8, -7), 1.3, DARK, { square: true });
    const mid = step(i, 0, 0); q.set(...mid); m.lookAt(q, q.clone().add(t), up).setPosition(q); b.part(hoop, m, i % 4 ? STEEL : 0xd8663a).part(glow, m, COOL, 0.85); for (const e of [-1, 1]) b.beam(step(i, e * 15, -5), step(i, e * 15, 5), 4, i % 4 ? DARK : 0xd8663a, { square: true });
    const [x, y, z] = step(i, 0, -11), g = heightAt(x, z); if (y - g > 3) { const w = 7 + (y - g) * 0.16; for (const e of [-1, 1]) { b.beam([x + side.x * 6 * e, y, z + side.z * 6 * e], [x + side.x * w * e, g - 12, z + side.z * w * e], 1.5, STEEL); for (let h = g + 14; h < y - 16; h += 30) { const u = (h - g) / (y - g), v = Math.min(1, (h + 30 - g) / (y - g)), o = w + (6 - w) * u, o2 = w + (6 - w) * v; b.beam([x + side.x * o * e, h, z + side.z * o * e], [x - side.x * o2 * e, Math.min(y, h + 30), z - side.z * o2 * e], 0.7, STEEL); } } }
  }
  { const e = RAIL.getPointAt(1).toArray(), t = RAIL.getTangentAt(1), go = (d) => [e[0] + t.x * d, e[1] + t.y * d, e[2] + t.z * d]; b.beam(go(150), go(185), 7, GOLD).ball(go(185), 7, PALE).beam(go(146), go(151), 5, COOL, { glow: 1 }); }
  for (const s of [0.1, 0.56]) { const a = step(s * n, 0, 0), c = step(s * n + 1.1, 0, 0); b.beam(a, c, 6.4, GOLD).beam(a, step(s * n + 0.16, 0, 0), 7, DARK).ball(c, 6.3, PALE); }
}
/** The game's own ships on their legs. */
function fleet(b) {
  const made = {}, get = (kind) => made[kind] ??= kind === 'hegemony' || kind === 'compact'
    ? [buildShipMesh(planLander(createRng(3), kind), { ...DROPSHIP_PAINTS[kind] }, { ground: true }), DROPSHIP_PAINTS[kind], 1, 17, 1]
    : [buildShipMesh(planShip(createRng(3), 'freighter', null, null, 1, kind), kind === 'train' ? tenderPalette() : hullPalette()), kind === 'train' ? tenderPalette() : hullPalette(), 4, 22, 0];
  const stand = (x, y, z, yaw, kind) => {
    const [mesh, palette, size, foot, act] = get(kind); b.at(x, y + foot, z, yaw).ship(mesh, { ...palette }, size, act);
    if (!act) for (const e of [-1, 1]) for (const along of [-24, 3, 26]) b.beam([e * 8, -6, along], [e * 17, -foot + 1, along * 1.12], 1.5, STEEL).beam([e * 5, -9, along * 0.8], [e * 16, -foot + 4, along * 1.1], 0.8, DARK).drum([e * 17, -foot + 0.8, along * 1.12], 4, 1.4, STEEL);
    for (const e of [-1, 1]) b.ball([e * 12, 2, -34], 1.1, WHITE, 1); b.ball([0, act ? 26 : 13, 20], 1, WARM, 1);
  };
  PADS.forEach(([x, z, , kind], i) => stand(x, heightAt(x, z) + 8, z, 0.7 + i * 1.9, kind));
  OUT_THERE.forEach(([x, z, kind, yaw]) => stand(x, heightAt(x, z), z, yaw, kind));
}
/** Where the rovers drive: lines over the dust, each of some points. */
const DRIVES = [[[-300, 230], [-380, 330], [-560, 360], [-548, 400]], [[-120, 140], [-160, 300], [-200, 430], [-215, 520]], [[90, 262], [70, 200]], [[330, 150], [400, 250], [420, 320]], [[300, -250], [420, -330], [540, -300]], [[-292, -236], [-420, -300], [-560, -320]], [[-300, 110], [-250, 60]], [[330, 30], [240, 0]], [[-60, -230], [-140, -330], [-290, -610], [-380, -700], [-520, -560], [-590, -390]], [[60, 230], [-20, 330], [-10, 520], [90, 640], [260, 700]], [[268, -270], [300, -420], [420, -520]], [[130, 320], [300, 360], [390, 380]], [[-360, 168], [-520, 120], [-680, 190], [-700, 60]], [[262, 128], [196, 176], [140, 168], [92, 118], [70, 96]], [[20, -725], [-40, -640], [-120, -650], [-160, -690]]].map((l) => new THREE.CatmullRomCurve3(l.map(([x, z]) => V(x, 0, z))));
function rovers(b) {
  const seat = (c, s) => { const p = c.getPointAt(s), t = c.getTangentAt(s); return [p.x, p.z, Math.atan2(t.x, t.z)]; };
  [[0, 0.5], [1, 0.55], [1, 0.72], [4, 0.6], [8, 0.3], [8, 0.36], [9, 0.45], [12, 0.5], [5, 0.5], [3, 0.5], [11, 0.5], [13, 0.8], [14, 0.45]].forEach(([c, s], i) => {
    const [x, z, yaw] = seat(DRIVES[c], s), hue = [GOLD, 0x2c7f86, 0xd8663a][i % 3]; b.at(x, heightAt(x, z), z, yaw);
    for (const e of [-1, 1]) for (const k of [-5.5, 0, 5.5]) b.beam([e * 3.4, 1.9, k], [e * 5, 1.9, k], 1.9, DARK); b.box([0, 3.4, 0], [6.4, 1.2, 15], STEEL).box([0, 6.4, 3.4], [6, 4.8, 7], PALE).box([0, 7.2, 7], [5.2, 2.2, 0.5], 0x16242e).box([0, 5.6, -4], [6, 3.2, 6], hue).ball([-2, 4.6, 7.8], 0.6, WHITE, 1).ball([2, 4.6, 7.8], 0.6, WHITE, 1).ball([0, 9.4, 2], 0.5, WARM, 1);
  });
}
/** The freight yard where the rail begins to climb: halls of ore, hoppers, a tower of lit rooms, a crane over the rail. */
function yard(b) {
  const x0 = -205, z0 = -760, y = heightAt(x0, z0); b.at(x0, y, z0, 0.42).box([0, 2, 0], [150, 7, 92], STEEL).box([0, 6, 0], [146, 1, 88], 0xb9b6ac);
  for (let k = 0; k < 3; k++) { b.beam([-54 + k * 40, 6, -36], [-54 + k * 40, 6, 8], 17, PALE); for (let n = 0; n < 5; n++) b.beam([-54 + k * 40, 6, -34 + n * 9.6], [-54 + k * 40, 6, -32.6 + n * 9.6], 18, [0xd8663a, GOLD, 0x2c7f86][k]); b.box([-54 + k * 40, 12, 8.4], [13, 10, 1], DARK).box([-54 + k * 40, 11, 9], [10, 7, 0.6], WARM, 0.8); }
  b.truss([64, 6, 22], [64, 78, 22], 13, 8, PALE).box([64, 84, 22], [26, 12, 22], PALE).box([64, 92, 22], [30, 2, 26], 0xd8663a).box([64, 85, 33.4], [23, 5, 0.8], WARM, 0.9).box([77.4, 85, 22], [0.8, 5, 19], WARM, 0.9).box([50.6, 85, 22], [0.8, 5, 19], WARM, 0.9).beam([64, 93, 22], [64, 116, 22], 0.5, STEEL).ball([64, 117, 22], 1.5, 0xff6a3a, 1);
  for (let k = 0; k < 4; k++) b.drum([-58 + k * 22, 17, 32], 8.5, 20, k % 2 ? PALE : GOLD).drum([-58 + k * 22, 28.5, 32], 6, 3, STEEL).rim([-58 + k * 22, 12, 32], 8.8, DARK);
  for (const e of [-1, 1]) b.truss([-96, 0, e * 34], [-96, 46, e * 34], 7, 5, GOLD).truss([-196, 0, e * 34], [-196, 46, e * 34], 7, 5, GOLD); b.truss([-200, 50, -34], [-90, 50, -34], 8, 10, GOLD).truss([-200, 50, 34], [-90, 50, 34], 8, 10, GOLD).truss([-130, 54, -38], [-130, 54, 38], 8, 7, PALE).box([-130, 44, 0], [13, 9, 13], DARK).beam([-130, 40, 0], [-130, 26, 0], 0.6, STEEL).box([-130, 21, 0], [12, 10, 18], GOLD);
  for (let k = 0; k < 10; k++) b.box([-66 + k * 14.5, 8, 45], [2, 1.6, 2], WHITE, 1); for (let k = 0; k < 9; k++) b.box([-62 + (k % 5) * 9, 10 + 7 * Math.floor(k / 5), 60], [8, 6.6, 15], [GOLD, 0x2c7f86, 0xd8663a, PALE][(k * 3) % 4]);
}
/** Glass to the sun in rows, a great dish, tanks, masts with lamps. */
function works(b) {
  for (let i = 0; i < 4; i++) for (let k = 0; k < 9; k++) { const x = 84 + k * 23, z = 420 + i * 40 - k * 9; if (Math.hypot(x - 420, z - 380) < 80) continue; b.at(x, heightAt(x, z) + 13, z, 1.68, 0, 0).beam([0, -18, 0], [0, 0, 0], 0.7, STEEL).at(x, heightAt(x, z) + 13, z, 1.68, 1.1, 0).box([0, 0, 0], [20, 0.7, 15], 0x10306a).box([0, 0.3, 0], [20.6, 0.4, 0.8], PALE).box([0, 0.3, 0], [0.8, 0.4, 15.6], PALE); }
  { const x = -420, z = -20, y = heightAt(x, z), bowl = new THREE.SphereGeometry(46, 40, 12, 0, Math.PI * 2, 0, 0.82).toNonIndexed(); b.at(x, y, z).drum([0, 3, 0], 17, 12, STEEL).truss([0, 6, 0], [0, 44, 0], 15, 4, PALE).drum([0, 22, 0], 11, 5, GOLD); const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-2.25, 0.5, 0, 'YXZ')).setPosition(0, 50, 0).multiply(new THREE.Matrix4().makeTranslation(0, -46, 0)); b.part(bowl, m, PALE); const tip = V(0, -18, 0).applyMatrix4(m), rimAt = (a) => V(Math.cos(a) * 33, 31, Math.sin(a) * 33).applyMatrix4(m); for (let k = 0; k < 3; k++) b.beam(rimAt(k * 2.09).toArray(), tip.toArray(), 0.7, STEEL); b.ball(tip.toArray(), 2.6, WARM, 0.9); }
  for (const [x, z, n, hue] of [[196, -120, 3, GOLD], [-196, 160, 2, 0x2c7f86], [30, 250, 3, 0xc9663c]]) for (let k = 0; k < n; k++) { const px = x + k * 21, pz = z + k * 7, y = heightAt(px, pz); b.at(px, y, pz).ball([0, 11, 0], 9, PALE).rim([0, 11, 0], 9.3, hue).drum([0, 3, 0], 5, 8, STEEL).beam([8, 12, 0], [8, 0, 0], 0.6, STEEL); }
  for (let k = 0; k < 26; k++) { const a = k * 2.4, d = 120 + 15 * k, x = Math.cos(a) * d, z = Math.sin(a) * d, y = heightAt(x, z); b.at(x, y, z, a).beam([0, -2, 0], [0, 22, 0], 0.5, STEEL).box([0, 22, 1.5], [1.6, 0.9, 5], WHITE, 1); }
}

/** As createRing. */
export function createMoon() {
  const r = createRng(9).fork('draft moon'), object = new THREE.Group(), uTime = { value: 0 }, uWorld = { value: WORLD }, ball = new THREE.SphereGeometry(1000, 48, 24);
  const sky = createCubeBake(ball, { vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: SKY, uniforms: { uNoise, uWorld, uSunWay: { value: SUN }, uSky: { value: null }, uTime } }, null, { face: 2048, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const near = sunPicture(SUN, V(-60, 30, -140), 800), wide = sunPicture(SUN, V(-100, 200, -300), 2900, 'Wide');
  const lamps = groundPicture(1024, 1000, (ctx) => {
    pool(ctx, 0, 0, 150, [255, 170, 80], 1); for (const [x, z, R] of HALLS) pool(ctx, x, z, R * 2.3, [255, 165, 75], 0.85); for (const [p, q] of TUNNELS) { const a = spot(p), c = spot(q); for (let k = 1; k < 6; k++) pool(ctx, a[0] + ((c[0] - a[0]) * k) / 6, a[1] + ((c[1] - a[1]) * k) / 6, 30, [255, 165, 75], 0.5); }
    for (const [x, z] of PADS) { pool(ctx, x, z, 105, [255, 196, 120], 0.95); pool(ctx, x, z, 60, [180, 190, 200], 0.5); } for (const [x, z] of OUT_THERE) pool(ctx, x, z, 75, [255, 200, 130], 0.8);
    for (let k = 0; k < 26; k++) { const a = k * 2.4, d = 120 + 15 * k; pool(ctx, Math.cos(a) * d, Math.sin(a) * d, 42, [255, 226, 180], 0.8); }
    pool(ctx, -205, -715, 130, [255, 180, 95], 1);
    for (let i = 0; i < 30; i++) { const p = RAIL.getPointAt(i / 40); pool(ctx, p.x, p.z, 46, [70, 150, 190], 0.6); } for (const [c, s] of [[0, 0.5], [1, 0.55], [1, 0.72], [4, 0.6], [8, 0.3], [8, 0.36], [9, 0.45], [12, 0.5], [5, 0.5], [3, 0.5], [11, 0.5], [13, 0.8], [14, 0.45]]) { const p = DRIVES[c].getPointAt(s), t = DRIVES[c].getTangentAt(s); pool(ctx, p.x + t.x * 24, p.z + t.z * 24, 26, [255, 235, 200], 0.9); }
  });
  // red: the rovers' tracks; green: dust blown clean under a ship's engines; blue: what they scorched
  const marks = groundPicture(4096, 1000, (ctx) => {
    ctx.globalCompositeOperation = 'lighter'; for (const [x, z] of [...PADS, ...OUT_THERE]) { ctx.save(); ctx.translate(x, z); for (let k = 0; k < 90; k++) { const a = k * 2.4, l = 60 + 75 * hash(k, x); ctx.rotate(a); const g = ctx.createLinearGradient(20, 0, l, 0); g.addColorStop(0, 'rgba(0,150,0,0.3)'); g.addColorStop(1, 'rgba(0,150,0,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(l, -l * 0.07); ctx.lineTo(l, l * 0.07); ctx.fill(); } ctx.restore(); }
    for (const [x, z] of OUT_THERE) pool(ctx, x, z, 34, [0, 0, 255], 0.7);
    ctx.globalCompositeOperation = 'lighten'; for (const [i, c] of DRIVES.entries()) for (let n = 0; n < 4; n++) for (const e of [-1, 1]) for (const dash of [false, true]) { ctx.beginPath(); for (let k = 0; k <= 80; k++) { const p = c.getPointAt(k / 80), t = c.getTangentAt(k / 80), o = e * 4.2 + (n - 1.5) * 5 * (folds(k * 0.05 + n * 9, i) * 2.4 - 0.4) + 3 * Math.sin(k * 0.13 + n * 2); ctx.lineTo(p.x - t.z * o, p.z + t.x * o); } ctx.setLineDash(dash ? [0.9, 0.9] : []); ctx.lineWidth = dash ? 2 : 2.2; ctx.strokeStyle = dash ? 'rgb(235,0,0)' : 'rgb(120,0,0)'; ctx.stroke(); }
  });
  const uniforms = { uNoise, uWorld, uSky: { value: sky.texture }, uSunWay: { value: SUN }, uTime, ...near.uniforms, ...wide.uniforms, uLamps: { value: lamps }, uMarks: { value: marks }, uRelief: { value: reliefOf(heightAt, 1024, WIDE) }, uDust: { value: pitted(r) } };
  const ground = (rock) => new THREE.ShaderMaterial({ uniforms: { ...uniforms, uRock: { value: rock } }, vertexShader: AT, fragmentShader: LAND });
  const land = new THREE.Mesh(groundOf(heightAt, 620, 900, 9500), ground(0));
  const b = builder(); halls(b, r); PADS.forEach((p, i) => pad(b, p, i)); rail(b); yard(b); fleet(b); rovers(b); works(b);
  const stain = 'c = mix(c, c * vec3(0.72, 0.7, 0.7), smoothstep(0.5, 0.7, streak * 0.6 + wear * 0.5) * 0.6); c = mix(c, vec3(0.2, 0.185, 0.17), 0.8 * smoothstep(8.0, 0.0, vAt.y + 14.0 * (wear - 0.5)) * smoothstep(-0.5, 0.3, f.y));';
  const built = b.mesh(builtPaint(AIR, uniforms, [0.4, 0.38, 0.35], { stain, lamps: LAMPS, shadow: SHADOW_TWO }));
  // boulders, thickest under the walls and about the craters' rims
  const stones = builder(), shape = new THREE.IcosahedronGeometry(1, 2), sp = shape.attributes.position; for (let i = 0; i < sp.count; i++) { const k = 0.68 + 0.6 * folds(sp.getX(i) * 1.4 + 5, sp.getZ(i) * 1.4 + sp.getY(i) * 1.1 + 5); sp.setXYZ(i, sp.getX(i) * k, sp.getY(i) * k * 0.8, sp.getZ(i) * k); } shape.computeVertexNormals();
  for (let i = 0; i < 620; i++) { const a = r.next() * 6.283, d = i < 160 ? 250 + 500 * r.next() : 520 + 1000 * r.next(), x = Math.cos(a) * d, z = Math.sin(a) * d - 40, s = (1.2 + 15 * r.next() ** 6) * (d > 950 ? 1.3 : 1); if ([...PADS, ...OUT_THERE].some(([px, pz]) => Math.hypot(x - px, z - pz) < 72)) continue; stones.at(x, heightAt(x, z) + s * 0.15, z, r.next() * 6, r.next(), r.next()).part(shape, new THREE.Matrix4().makeScale(s, s, s), 0xffffff); }
  const rocks = stones.mesh(ground(1));
  const dome = new THREE.Mesh(ball, new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms, vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0)).xyww; }', fragmentShader: `varying vec3 vDir; uniform samplerCube uSky; void main() { gl_FragColor = vec4(textureLod(uSky, vDir, 0.0).rgb, 1.0); ${OUT} }` })); dome.renderOrder = 100;
  const glass = new THREE.Mesh(new THREE.SphereGeometry(81, 72, 30, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.82, 1), new THREE.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, vertexShader: 'varying vec3 vAt, vFace; void main() { vAt = (modelMatrix * vec4(position, 1.0)).xyz; vFace = normal; gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }', fragmentShader: GLASS })); glass.position.y = 4; glass.renderOrder = 120;
  object.add(land, built, rocks, dome, glass);
  object.traverse((o) => { o.frustumCulled = false; });
  return { object, sun: SUN, bake(renderer) { sky.bake(renderer); near.draw(renderer, [land, built, rocks]); wide.draw(renderer, [land, built]); }, update(time) { uTime.value = time; } };
}
