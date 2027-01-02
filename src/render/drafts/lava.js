// Draft only (see index.js): the lava country. A caldera walled with basalt columns, lava falling down its back wall into a
// bright lake, black glass on the shelves beside the river that leaves it, and a foundry hung over the lake by chains from four
// pylons. Every shape comes from the numbers in HOLE, FALLS, PIPES and the two lines of the river, so a seed can move them.
import * as THREE from 'three';
import { createCubeBake } from '../cubebake.js';
import { createRng } from '../../core/rng.js';
import { uNoise } from '../roguenoise.js';
import { OUT, PARS, SHADOW_TWO, builder, builtPaint, sunPicture } from './kit.js';
import { V, ease, folds, groundOf, hash, reliefOf } from './shapes.js';

const SUN = V(-0.78, 0.3, 0.42).normalize(), WIDE = 1600, GRID = 800, DEEP = 330, PITCH = 10.5;
const HOLE = { x: 40, z: -400, r: 455 }, PEAK = { x: 2300, z: -6200, r: 2600, h: 2150 };
/** The falls: which way from the hole's middle (0: straight back), how wide, how deep their notch. */
const FALLS = [{ turn: -0.4, wide: 92, cut: 58 }, { turn: 0.3, wide: 50, cut: 40 }, { turn: 0.56, wide: 21, cut: 24 }, { turn: 0.92, wide: 66, cut: 46 }, { turn: -1.15, wide: 30, cut: 32 }];
/** Standing bundles of columns: where, how wide, how high. */
const PIPES = [[-420, 250, 84, 330], [-325, 310, 46, 190], [410, 150, 92, 300], [330, 215, 42, 170], [-560, 640, 90, 260], [560, 560, 80, 330], [215, -95, 26, 42], [-170, -120, 20, 30], [-430, -1060, 150, 600]];
const YARD = { x: 40, z: -410, y: 138, yaw: 0.42, size: 1.27 }, PYLONS = [[-205, -165], [205, -165], [205, 165], [-205, 165]];
const yard = new THREE.Matrix4().compose(V(YARD.x, YARD.y, YARD.z), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), YARD.yaw), V(YARD.size, YARD.size, YARD.size));
const inYard = (x, y, z) => V(x, y, z).applyMatrix4(yard);

const stream = (z) => 20 + 105 * Math.sin(z * 0.0031 + 0.3) * ease(-200, 300, z), half = (z) => 62 + 46 * folds(z * 0.006, 3) + 90 * ease(260, -60, z);
const valley = (z, side) => 285 + 130 * (folds(z * 0.0042 + 9 * side, side) - 0.4) + 240 * ease(450, 1300, z) + 1400 * ease(1300, 3800, z);
const turnOf = (x, z) => Math.atan2(x - HOLE.x, HOLE.z - z);
function wallAt(turn) { const back = ease(-0.75, 0.6, Math.cos(turn)); return 205 + 215 * back + 110 * (folds(Math.cos(turn) * 2.2 + 5, Math.sin(turn) * 2.2 + 4) - 0.5); }

/** The true height of the land, before its cliffs are broken into columns. */
function heightOf(x, z) {
  const d = Math.hypot(x - HOLE.x, z - HOLE.z), turn = turnOf(x, z), lump = folds(x * 0.0052 + 4, z * 0.0052), rim = HOLE.r + 110 * (folds(Math.cos(turn) * 2.7 + 8, Math.sin(turn) * 2.7 + 3) - 0.5), off = z > HOLE.z ? Math.abs(x - stream(z)) : 1e5;
  let h = 118 + 95 * folds(x * 0.0017 + 2, z * 0.0017) + 30 * (lump - 0.5);
  const wall = wallAt(turn) + 46 * (lump - 0.5);
  h += (wall - h) * ease(rim + 640, rim + 60, d) * (d < rim + 640 ? 1 : 0);
  // stepped: two long ledges up each cliff, neither level all round
  const up = (t, a) => (0.5 + 0.16 * a) * ease(0, 0.17, t) + (0.18 + 0.1 * a) * ease(0.44, 0.55, t) + (0.32 - 0.26 * a) * ease(0.8, 0.94, t);
  let open = up(Math.min(1, Math.max(0, (d - rim + 50) / 105)), lump);
  if (z > HOLE.z - 60) { const side = Math.sign(x - stream(z)), v = valley(z, side) + 60 * (lump - 0.5); open = Math.min(open, up(Math.min(1, Math.max(0, (off - v) / 120)), lump)); }
  const shelf = z > HOLE.z + 200 ? ease(half(z), half(z) + 16, off) * (7 + 9 * folds(x * 0.012, z * 0.012)) + 34 * ease(half(z) + 30, half(z) + 260, off) * lump : 0, low = Math.max(-22 + 24 * ease(half(z) - 14, half(z) + 2, off) * (z > HOLE.z + 200 ? 1 : 0) + shelf, d < rim + 60 || off < 1e4 ? -22 : 0);
  h = low + (h - low) * open;
  for (const f of FALLS) { const q = Math.abs((turn - f.turn) * d); if (q < f.wide * 1.6 && d > rim - 60) h -= f.cut * ease(f.wide * 0.85, f.wide * 0.45, q) * ease(rim + 420, rim + 120, d) * ease(0.2, 0.9, open); }
  for (const [px, pz, r, high] of PIPES) { const e = Math.hypot(x - px, (z - pz) * 1.2) / r; if (e < 1.5) h = Math.max(h, -22 + (high + 22) * (0.62 * ease(1.0, 0.72, e) + 0.3 * ease(0.66, 0.4, e) + 0.08 * ease(1.45, 1.1, e))); }
  for (const [px, pz] of PYLONS) { const p = inYard(px * 1.06, 0, pz * 1.06), e = Math.hypot(x - p.x, z - p.z); if (e < 70) h = Math.max(h, -22 + 44 * ease(60, 38, e)); }
  const far = ease(1900, 4200, Math.hypot(x, z + 300)); if (far > 0) { const a = 1 - Math.abs(2 * folds(x * 0.0007 + 2, z * 0.0007 + 5) - 1), q = Math.hypot(x - PEAK.x, z - PEAK.z) / PEAK.r; h += far * (700 * a ** 4 + 60 * lump) * ease(900, 2600, Math.abs(x - 300) + Math.max(0, -z - 2600)); if (q < 1) h = Math.max(h, PEAK.h * (1 - q) ** 1.9 * (0.93 + 0.14 * folds(Math.atan2(x - PEAK.x, z - PEAK.z) * 9, 2)) - 260 * ease(0.07, 0.02, q)); }
  return h;
}

/** Kept on a grid, as the columns, the ground and the fire's light all ask for it again. */
function gridOf() {
  const n = GRID + 1, step = (WIDE * 2) / GRID, high = new Float32Array(n * n), cut = new Float32Array(n * n), R = 4;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) high[j * n + i] = heightOf(i * step - WIDE, j * step - WIDE);
  const at = (i, j) => high[Math.min(n - 1, Math.max(0, j)) * n + Math.min(n - 1, Math.max(0, i))];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let m = at(i, j); for (const [a, b] of [[R, 0], [-R, 0], [0, R], [0, -R], [3, 3], [-3, 3], [3, -3], [-3, -3], [2, 0], [-2, 0], [0, 2], [0, -2]]) m = Math.min(m, at(i + a, j + b)); cut[j * n + i] = m; }
  const read = (map) => (x, z) => { const u = Math.min(GRID - 0.001, Math.max(0, (x + WIDE) / step)), v = Math.min(GRID - 0.001, Math.max(0, (z + WIDE) / step)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, q = j * n + i; return (map[q] * (1 - a) + map[q + 1] * a) * (1 - b) + (map[q + n] * (1 - a) + map[q + n + 1] * a) * b; };
  return { high: read(high), low: read(cut) };
}

const SKY = /* glsl */ `
varying vec3 vDir;
${PARS}
float many(vec3 p) { return fbm(p) * 0.72 + 0.28 * fbm(p * 4.3 + 3.0); }
float ash(vec3 d) { vec2 q = d.xz / (max(d.y, 0.0) + 0.16); vec3 p = vec3(q * 0.62, 1.0); p.xy += 0.9 * (vec2(fbm(p * 0.9 + 2.0), fbm(p * 0.9 + 6.0)) - 0.5); return many(p); }
void main() {
  vec3 d = normalize(vDir); float s = max(dot(d, uSunWay), 0.0), up = max(d.y, 0.0), by = max(0.5 + 0.5 * dot(normalize(d.xz + 1e-5), normalize(uSunWay.xz)), 0.0);
  // the clear cold strip under the ash: sea green, palest toward the sun
  vec3 c = mix(mix(vec3(0.13, 0.33, 0.4), vec3(0.62, 0.78, 0.66), pow(max(by, 0.0), 2.0)), mix(vec3(0.035, 0.12, 0.2), vec3(0.2, 0.42, 0.46), pow(max(by, 0.0), 2.0)), smoothstep(0.0, 0.2, up));
  float bars = many(vec3(d.x * 1.8, d.y * 21.0, d.z * 1.8)); c = mix(c, mix(vec3(0.1, 0.1, 0.15), vec3(0.75, 0.55, 0.42), pow(max(by, 0.0), 2.0)), smoothstep(0.53, 0.68, bars) * smoothstep(0.015, 0.06, up) * 0.75);
  // the roof of ash, lit red from under it where the fire is, blue-grey where it is not
  float a = ash(d), e = 0.035, slopeY = (ash(normalize(d + vec3(0.0, e, 0.0))) - a) / e, edge = 0.155 + 0.17 * (many(vec3(d.xz * 2.1, 4.0)) - 0.5) + 0.05 * (a - 0.5), roof = smoothstep(edge - 0.02, edge + 0.07, up + 0.1 * (a - 0.5));
  float fire = exp(-pow(max(acos(clamp(dot(normalize(vec3(d.x, 0.0, d.z) + 1e-5), normalize(vec3(0.05, 0.0, -1.0))), -1.0, 1.0)) / 1.25, 0.0), 2.0)), lit = smoothstep(0.44, 0.66, a + 0.05 * slopeY) * (0.3 + 0.7 * smoothstep(0.75, 0.16, up));
  vec3 under = mix(vec3(0.02, 0.022, 0.032), vec3(0.075, 0.075, 0.1), smoothstep(0.4, 0.66, a)) + vec3(0.14, 0.17, 0.19) * pow(max(by, 0.0), 3.0) * smoothstep(0.6, 0.2, up) * smoothstep(0.4, 0.7, a);
  under += lit * mix(vec3(0.055, 0.02, 0.03), mix(vec3(0.42, 0.07, 0.04), vec3(1.0, 0.36, 0.09), smoothstep(0.58, 0.72, a)), fire) * (1.0 - 0.5 * by);
  c = mix(c, under, roof);
  // the great volcano's own column, leaning with the wind, and lightning in it
  vec3 peak = normalize(vec3(${PEAK.x}.0, ${PEAK.h - 200}.0, ${PEAK.z}.0)); float h = (d.y - peak.y) / 0.5, lean = atan(d.x, -d.z) - atan(peak.x, -peak.z) + 0.34 * h * h + 0.05 * (fbm(vec3(h * 5.0, 2.0, 1.0)) - 0.5), w = 0.035 + 0.3 * h * h + 0.12 * max(h, 0.0);
  if (h > -0.02 && h < 1.3 && d.z < 0.0) { float puff = many(vec3(lean * 6.0, h * 6.0, 3.0)), body = smoothstep(w, w * 0.62, abs(lean) + w * 0.9 * (puff - 0.5)) * smoothstep(-0.01, 0.01, h) * smoothstep(1.25, 0.5, h), side = smoothstep(0.55, -0.55, lean / w + 1.6 * (puff - 0.5));
    vec3 col = mix(vec3(0.028, 0.026, 0.036), vec3(0.2, 0.25, 0.28), side * smoothstep(0.35, 0.7, puff)) + vec3(1.5, 0.42, 0.09) * exp(-h * 9.0) * (0.25 + 1.3 * smoothstep(0.4, 0.68, puff)); c = mix(c, col, body);
    float bolt = lean - 0.05 - 0.05 * (n3(vec3(h * 26.0, 1.0, 7.0)) - 0.5) - 0.03 * (n3(vec3(h * 74.0, 4.0, 7.0)) - 0.5), fork = lean + 0.02 + 0.22 * (h - 0.42) - 0.04 * (n3(vec3(h * 40.0, 9.0, 7.0)) - 0.5); float on = smoothstep(0.1, 0.13, h) * smoothstep(0.52, 0.46, h), two = smoothstep(0.2, 0.22, h) * smoothstep(0.42, 0.4, h); c += vec3(0.55, 0.6, 1.0) * body * (on * (0.95 * smoothstep(0.0022, 0.0004, abs(bolt)) + 0.13 * exp(-abs(bolt) * 26.0)) + two * 0.55 * smoothstep(0.0018, 0.0004, abs(fork))); }
  c += vec3(0.8, 0.95, 0.85) * (1.0 - 0.9 * roof) * (0.25 * pow(max(s, 0.0), 12.0) + 0.7 * pow(max(s, 0.0), 260.0)) + vec3(0.7, 0.75, 0.62) * roof * 0.28 * pow(max(s, 0.0), 9.0);
  c = mix(c, vec3(0.05, 0.055, 0.07), smoothstep(0.0, -0.05, d.y));
  gl_FragColor = vec4(c, 1.0);
}`;
const AIR = /* glsl */ `
uniform sampler2D uGlow;
float fireAt(vec2 p) { return texture2D(uGlow, p / ${(WIDE * 2).toFixed(1)} + 0.5).r; }
vec3 hazed(vec3 lit, vec3 at) {
  vec3 w = at - cameraPosition; float l = length(w); w /= l;
  vec3 air = textureLod(uSky, normalize(vec3(w.x, 0.05 + max(w.y, 0.0) * 0.5, w.z)), 5.0).rgb; vec3 c = mix(lit, air, (1.0 - exp(-max(l - 300.0, 0.0) / 7500.0)) * 0.85);
  // the smoke that hangs over the fire, lit by it
  float far = min(l, 2400.0), sum = 0.0; for (int i = 0; i < 6; i++) { vec3 p = cameraPosition + w * far * (float(i) + 0.5) / 6.0; sum += fireAt(p.xz) * exp(-max(p.y, 0.0) / 105.0); }
  float dusk = sum * far / 6.0 / 1500.0; return c * (1.0 - 0.45 * min(dusk, 1.0)) + vec3(0.24, 0.05, 0.022) * min(dusk, 1.2);
}
vec3 fireOn(vec3 at, vec3 f) { float y = max(at.y, 0.0); vec2 p = at.xz + f.xz * (30.0 + 0.5 * y); float g = fireAt(p) * 0.65 + 0.35 * fireAt(at.xz + f.xz * 140.0); return vec3(1.0, 0.27, 0.055) * g * max(0.62 - 0.5 * f.y, 0.0) * (exp(-y / 62.0) * 2.6 + 0.62 * exp(-y / 260.0)); }
vec3 lightOn(vec3 c, float sun, vec3 f) { return c * (vec3(1.7, 2.0, 2.0) * sun + mix(vec3(0.07, 0.05, 0.06), vec3(0.15, 0.22, 0.29), f.y * 0.5 + 0.5)); }
vec3 heat(float t) { return mix(mix(vec3(0.0), vec3(0.42, 0.035, 0.008), smoothstep(0.02, 0.35, t)), mix(vec3(0.78, 0.17, 0.014), vec3(1.25, 0.56, 0.1), smoothstep(0.68, 1.0, t)), smoothstep(0.3, 0.72, t)); }
// plates: how near the crack between two (0 on it), and which plate
vec3 plates(vec2 p) { vec2 i = floor(p), f = p - i, who = vec2(0.0); float a = 9.0, b = 9.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)), o = vec2(n3(vec3(i + g, 5.0)), n3(vec3(i + g, 19.0))), q = g + o - f; float d = dot(q, q); if (d < a) { b = a; a = d; who = i + g; } else if (d < b) b = d; } return vec3(sqrt(b) - sqrt(a), n3(vec3(who, 31.0)), n3(vec3(who, 43.0))); }`;
const HEAD = `varying vec3 vAt, vFace; varying vec4 vOn;\n${PARS}\n${SHADOW_TWO}\n${AIR}\n`;
const LAND = /* glsl */ `
uniform sampler2D uRelief;
${HEAD}
void main() {
  float l = distance(vAt, cameraPosition), mid = fbm(vAt * 0.018), fine = fbm(vAt * 0.17), grit = fbm(vAt * 0.9); vec2 p = vAt.xz, on = p / ${(WIDE * 2).toFixed(1)} + 0.5; vec3 f = normalize(vFace); vec2 r = texture2D(uRelief, on).xy;
  f = normalize(mix(f, vec3(r.x, sqrt(max(1.0 - dot(r, r), 0.0)), r.y), smoothstep(0.5, 0.47, max(abs(on.x - 0.5), abs(on.y - 0.5))) * 0.7)); vec3 plain = f;
  float steep = smoothstep(0.86, 0.62, f.y + 0.2 * (mid - 0.5)), near = smoothstep(1500.0, 300.0, l), g = fireAt(p);
  // black glass on the level ground near the fire, broken into plates that lean each their own way
  float glass = (1.0 - steep) * smoothstep(95.0, 40.0, vAt.y + 60.0 * (mid - 0.5)) * smoothstep(1500.0, 1300.0, length(p)); vec3 a = plates(p * 0.034 + 0.5 * vec2(mid, fine)), b = plates(p * 0.13 + 7.0);
  float crack = smoothstep(0.1, 0.015, a.x) , small = smoothstep(0.09, 0.02, b.x) * near; vec3 lean = normalize(plain + glass * 0.34 * vec3(a.y - 0.5, 0.0, a.z - 0.5) + glass * 0.1 * vec3(b.y - 0.5, 0.0, b.z - 0.5)), ropes = vec3(fbm(vec3(p * 0.09 + 2.0 * fine, 1.0)) - 0.48, 0.0, fbm(vec3(p * 0.09 + 2.0 * fine, 5.0)) - 0.48);
  f = normalize(lean + glass * ropes * 0.5 * (0.3 + a.y) + (1.0 - glass) * (0.9 * (vec3(fine, 0.5, fbm(vAt * 0.17 + 9.0)) - 0.48) + 0.5 * (vec3(grit, 0.5, fbm(vAt * 0.8 + 4.0)) - 0.48)));
  vec3 rock = mix(vec3(0.055, 0.052, 0.062), vec3(0.17, 0.155, 0.155), smoothstep(0.3, 0.7, mid)) * (0.65 + 0.7 * fine) * (1.0 - 0.6 * smoothstep(2500.0, 4200.0, length(p))), ashy = vec3(0.24, 0.235, 0.24) * (0.75 + 0.5 * grit); rock = mix(rock, ashy, smoothstep(0.5, 0.62, fbm(vAt * 0.011 + 3.0) + 0.25 * (fine - 0.5)) * smoothstep(0.75, 0.95, plain.y) * 0.8);
  float pipes = fbm(vec3(p * 0.05, vAt.y * 0.002)); rock = mix(rock, mix(vec3(0.035, 0.036, 0.05), vec3(0.15, 0.14, 0.15), pipes), steep * smoothstep(3200.0, 2000.0, length(p)));
  float vent = smoothstep(0.6, 0.7, fbm(vec3(p * 0.021, 8.0)) + 0.12 * (fine - 0.5)) * (1.0 - steep) * smoothstep(0.02, 0.2, g); vec3 c = mix(rock, vec3(0.014, 0.014, 0.02) * (0.7 + 0.8 * a.y), glass); c = mix(c, mix(vec3(0.5, 0.36, 0.05), vec3(0.5, 0.48, 0.4), fine), vent * 0.55);
  float sun = max(dot(f, uSunWay), 0.0) * smoothstep(-0.02, 0.1, dot(plain, uSunWay)); if (sun > 0.0) sun *= sunAt(vAt + normalize(vFace) * 3.0);
  vec3 e = normalize(vAt - cameraPosition); float facing = clamp(dot(f, -e), 0.0, 1.0), rim = pow(max(1.0 - facing, 0.0), 4.0);
  vec3 lit = lightOn(c, sun, f) + c * fireOn(vAt, f) * 1.5;
  vec3 back = reflect(e, f); back.y = abs(back.y); lit += glass * (1.0 - vent * 0.6) * textureLod(uSky, back, 2.5).rgb * (0.1 + 0.8 * rim) * (0.5 + 0.9 * b.y); vec3 h = normalize(uSunWay - e); lit += glass * sun * vec3(0.9, 1.1, 1.1) * pow(max(dot(h, f), 0.0), 90.0) * 0.8;
  // what still glows down in the cracks
  float warm = smoothstep(0.1, 0.55, g) * smoothstep(0.38, 0.66, mid + 0.35 * (fine - 0.5) + 0.25 * g); lit = lit * (1.0 - glass * 0.7 * max(crack, small * 0.5));
  // streams down the far mountain
  vec2 q = p - vec2(${PEAK.x}.0, ${PEAK.z}.0); float d = length(q), turn = atan(q.x, q.y), run = smoothstep(0.08, 0.02, abs(fbm(vec3(turn * 2.4, d * 0.0006, 2.0)) - 0.5)) * smoothstep(2100.0, 900.0, d) * smoothstep(0.35, 0.6, fbm(vec3(turn * 1.3, d * 0.0011, 6.0)) + 0.35 * smoothstep(900.0, 100.0, d));
  vec3 burn = heat(glass * warm * (crack * 0.95 + small * 0.55 * smoothstep(0.45, 0.6, mid))) + heat(run * 0.8) * 1.3;
  gl_FragColor = vec4(held(hazed(lit, vAt)) + burn, 1.0); ${OUT}
}`;
/** The columns, and (uGlass 1) the slabs of glass heaved up beside the river. */
const PIPE = /* glsl */ `
uniform float uGlass;
${HEAD}
void main() {
  vec3 plain = normalize(vFace), f = plain, e = normalize(vAt - cameraPosition); float l = distance(vAt, cameraPosition), top = smoothstep(0.5, 0.9, plain.y), id = vOn.x, near = smoothstep(900.0, 150.0, l), fine = fbm(vAt * 0.23), grit = fbm(vAt * 1.1 + id * 7.0), big = fbm(vAt * 0.009);
  // joints across each column, at its own heights
  float y = vAt.y / (26.0 + 44.0 * id) + id * 13.0 + 0.06 * sin(vOn.y * 6.28 + id * 9.0), k = floor(y), j = abs(fract(y) - 0.5), w = fwidth(y), joint = smoothstep(0.43 - w, 0.49, j) * smoothstep(0.5, 0.12, w) * (1.0 - top) * (1.0 - uGlass), block = n3(vec3(k, id * 91.0, 2.0));
  f = normalize(plain + (0.55 * (vec3(fine, fbm(vAt * 0.23 + 5.0), fbm(vAt * 0.23 + 9.0)) - 0.48) + 0.5 * near * (vec3(grit, fbm(vAt * 1.3 + 2.0), fbm(vAt * 1.2 + 6.0)) - 0.48)) * (1.0 - 0.75 * uGlass));
  vec3 c = mix(vec3(0.03, 0.034, 0.05), vec3(0.115, 0.112, 0.122), smoothstep(0.1, 0.9, 0.45 * id + 0.3 * block + 0.5 * (big - 0.25))) * (0.6 + 0.75 * fine) * (0.55 + 0.9 * smoothstep(0.3, 0.7, fbm(vec3(vAt.xz * 0.012, vAt.y * 0.02) + 6.0))) * (0.72 + 0.4 * smoothstep(0.0, 160.0, vAt.y)); c = mix(c, vec3(0.2, 0.1, 0.06), smoothstep(0.52, 0.66, fbm(vec3(vAt.xz * 0.02, vAt.y * 0.006) + 3.0) + 0.1 * (id - 0.5)) * 0.55);
  c = mix(c, mix(vec3(0.085, 0.085, 0.1), vec3(0.23, 0.225, 0.235), grit), top * 0.8 * (1.0 - uGlass)); c = mix(c, vec3(0.42, 0.33, 0.08) * (0.5 + 0.8 * grit), smoothstep(0.64, 0.74, fbm(vAt * 0.016 + 11.0) + 0.5 * (fine - 0.5)) * (0.25 + 0.5 * top) * (1.0 - uGlass)); c *= 1.0 - 0.45 * joint; c *= 1.0 - 0.4 * (1.0 - top) * (1.0 - uGlass) * smoothstep(0.035, 0.0, 0.0833 - abs(mod(vOn.y * 6.0 + 0.5, 1.0) - 0.5) / 6.0);
  c = mix(c, vec3(0.013, 0.014, 0.02), uGlass);
  float deep = clamp(vOn.z / 40.0, 0.0, 1.0), sun = max(dot(f, uSunWay), 0.0); if (sun > 0.0) sun *= sunAt(vAt + plain * 1.5);
  vec3 lit = lightOn(c, sun, f) * (1.0 - 0.35 * deep) + c * fireOn(vAt, f) * 2.1; float rim = pow(max(1.0 - clamp(dot(f, -e), 0.0, 1.0), 0.0), 4.0); vec3 back = reflect(e, f); back.y = abs(back.y);
  lit += textureLod(uSky, back, 3.0).rgb * mix(0.05 + 0.3 * rim, 0.05 + 0.5 * rim, uGlass) + sun * uGlass * vec3(0.9, 1.1, 1.1) * pow(max(dot(normalize(uSunWay - e), f), 0.0), 60.0);
  // the feet of those that stand in the fire
  float foot = smoothstep(9.0, 0.0, vAt.y + 7.0 * (fine - 0.5)) * smoothstep(0.35, 0.8, fireAt(vAt.xz)); gl_FragColor = vec4(held(hazed(lit, vAt)) + heat(foot * (0.5 + 0.5 * joint)) * foot * 0.8, 1.0); ${OUT}
}`;
const LAKE = /* glsl */ `
${HEAD}
void main() {
  vec2 p = vAt.xz; float l = distance(vAt, cameraPosition), d = length(p - vec2(${HOLE.x}.0, ${HOLE.z}.0)), out_ = smoothstep(250.0, 620.0, p.y - ${HOLE.z}.0);
  // it turns slowly in the hole and runs away down the river
  float turn = 0.00002 * max(${HOLE.r}.0 - d, 0.0) * uTime * (1.0 - out_); vec2 q = p - vec2(${HOLE.x}.0, ${HOLE.z}.0); q = vec2(q.x * cos(turn) - q.y * sin(turn), q.x * sin(turn) + q.y * cos(turn)) + vec2(0.0, -2.2 * uTime * out_); vec2 bend = vec2(fbm(vec3(q * 0.008, 1.0)), fbm(vec3(q * 0.008, 5.0))) - 0.5;
  float feet = 0.0; ${FALLS.map((f) => { const x = HOLE.x + Math.sin(f.turn) * (HOLE.r - 45), z = HOLE.z - Math.cos(f.turn) * (HOLE.r - 45); return `feet = max(feet, exp(-length(p - vec2(${x.toFixed(1)}, ${z.toFixed(1)})) / ${(f.wide * 1.7).toFixed(1)}));`; }).join(' ')}
  float warm = fbm(vec3(q * 0.006 + bend * 1.6, 2.0)), vein = 1.0 - abs(2.0 * fbm(vec3(q * 0.0085 + 1.9 * bend, 9.0)) - 1.0), ripple = fbm(vec3(q * vec2(0.09, 0.05) + 5.0 * bend, 0.06 * uTime)), hot = clamp(1.25 * feet + smoothstep(0.5, 0.72, warm) * 0.45 + smoothstep(0.88, 0.99, vein) * 0.6 - 0.1 * out_, 0.0, 1.0);
  vec3 a = plates(q * 0.026 + 2.6 * bend), b = plates(q * 0.085 + 4.0 * bend + 3.0); float gap = mix(0.05, 0.5, hot), crust = smoothstep(gap, gap + 0.07, a.x + 0.16 * (ripple - 0.5)), crumbs = smoothstep(0.2 + 0.5 * hot, 0.3 + 0.5 * hot, b.x) * step(0.45, b.y), edge = exp(-max(a.x - gap, 0.0) * 9.0);
  float t = mix(0.5 + 0.9 * (ripple - 0.5) + 0.42 * hot, 0.22, crumbs * 0.9); vec3 melt = heat(clamp(t, 0.0, 1.0));
  vec3 f = normalize(vec3(0.5 * (ripple - 0.5) + 0.12 * (a.y - 0.5), 1.0, 0.5 * (fbm(vec3(q * 0.07, 7.0)) - 0.5) + 0.12 * (a.z - 0.5))), e = normalize(vAt - cameraPosition), back = reflect(e, f); back.y = abs(back.y); float rim = pow(max(1.0 - clamp(dot(f, -e), 0.0, 1.0), 0.0), 3.0), sun = max(f.y * uSunWay.y, 0.0) * sunAt(vAt + vec3(0.0, 2.0, 0.0));
  vec3 skin = vec3(0.022, 0.02, 0.026) * (0.6 + 1.1 * ripple) * (1.0 + 2.5 * sun) + textureLod(uSky, back, 3.0).rgb * (0.04 + 0.5 * rim) * (0.4 + ripple); skin += heat(edge * 0.42 + 0.16 * smoothstep(0.1, 0.02, b.x)) * 0.7;
  vec3 c = hazed(skin, vAt); float far = exp(-l / 5200.0); gl_FragColor = vec4(mix(melt * (0.35 + 0.65 * far), held(c), crust), 1.0); ${OUT}
}`;
const FALL = /* glsl */ `
${HEAD}
void main() {
  float u = vOn.x, v = vOn.y, side = abs(u - 0.5) * 2.0, m = vOn.w, run = v - uTime * 17.0; float broad = fbm(vec3(u * m * 0.045, run * 0.006, 2.0)), strand = fbm(vec3(u * m * 0.17 + 2.0 * broad, run * 0.014, 6.0)), thread = fbm(vec3(u * m * 0.6 + 3.0 * strand, run * 0.03, 9.0)), down = clamp(vOn.z, 0.0, 1.0);
  float whole = strand * 0.55 + broad * 0.45 - 0.5, thick = 1.02 - side + 1.5 * whole - 0.14 * down; if (thick < 0.05) discard;
  float t = clamp(0.62 + 0.42 * (1.0 - side * side) - 0.28 * down + 1.5 * whole + 0.75 * (thread - 0.5), 0.0, 1.0), clot = smoothstep(0.54, 0.62, fbm(vec3(u * m * 0.12 + 9.0, run * 0.02, 4.0))) * smoothstep(0.1, 0.5, down);
  vec3 c = heat(t * (1.0 - 0.72 * clot)) * (0.55 + 0.45 * smoothstep(0.05, 0.3, thick)); float l = distance(vAt, cameraPosition); c = mix(c, hazed(c, vAt), 0.5); gl_FragColor = vec4(c, 1.0); ${OUT}
}`;
const AT = 'attribute vec4 aOn; varying vec3 vAt, vFace; varying vec4 vOn; void main() { vOn = aOn; vAt = (modelMatrix * vec4(position, 1.0)).xyz; vFace = normal; gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }';
const SET = 'varying vec3 vAt, vFace; varying vec4 vOn; void main() { mat3 m = mat3(instanceMatrix); vec3 o = instanceMatrix[3].xyz; vAt = (instanceMatrix * vec4(position, 1.0)).xyz; vFace = normalize(m * (normal / vec3(dot(m[0], m[0]), dot(m[1], m[1]), dot(m[2], m[2])))); vOn = vec4(fract(sin(dot(o.xz, vec2(12.9898, 78.233))) * 43758.5453), atan(normal.x, normal.z) / 6.2832, o.y - vAt.y, 0.0); gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }';

/** A six-sided post of radius 1 from y 0 down to -1, its upper edge taken off `slope` in and `low` down; flat faces. */
function post(slope, low) {
  const ring = (r, y) => Array.from({ length: 6 }, (_, k) => V(r * Math.sin((k + 0.5) * Math.PI / 3), y, r * Math.cos((k + 0.5) * Math.PI / 3))), a = ring(1 - slope, 0), b = ring(1, -low), c = ring(1, -1), out = [], tri = (...p) => p.forEach((v) => out.push(v.x, v.y, v.z));
  for (let k = 0; k < 6; k++) { const n = (k + 1) % 6; tri(V(0, 0, 0), a[k], a[n]); tri(a[k], b[k], b[n]); tri(a[k], b[n], a[n]); tri(b[k], c[k], c[n]); tri(b[k], c[n], b[n]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3)); g.computeVertexNormals(); return g;
}

/** Where the cliffs are, columns stand: a honeycomb of them, each broken off at a height of its own. */
function columns(grid) {
  const at = [], m = new THREE.Matrix4(), dx = PITCH, dz = PITCH * 0.866;
  for (let j = 0, z = -WIDE + 60; z < WIDE - 60; z += dz, j++) for (let x = -WIDE + 60 + (j % 2) * dx / 2; x < WIDE - 60; x += dx) {
    const h = grid.high(x, z), low = grid.low(x, z); if (h - low < 7 || h < -18) continue;
    const a = hash(x * 0.37, z * 0.71), clump = folds(x * 0.03, z * 0.03), broken = a > 0.93 ? 30 * hash(z, x) : 0;
    at.push(m.clone().makeScale(PITCH * 0.573, DEEP * (h > 300 ? 2.2 : 1), PITCH * 0.573).setPosition(x, h - 2 + 15 * (a - 0.5) + 16 * (clump - 0.5) - broken, z));
  }
  return at;
}
/** Slabs of the glass heaved up along the river's edge. */
function slabs(grid, r) {
  const at = []; for (let i = 0; i < 9000 && at.length < 420; i++) { const z = r.range(-260, 1500), side = r.next() < 0.5 ? -1 : 1, x = stream(z) + side * (half(z) + r.range(-10, 110) * r.next()), h = grid.high(x, z); if (h < -3 || h > 60 || Math.hypot(x - 25, z - 420) < 70 || h - grid.low(x, z) > 20) continue; const s = 5 + 20 * r.next() ** 2; at.push(new THREE.Matrix4().compose(V(x, h + s * 0.16, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(r.range(-0.5, 0.5), r.range(0, 6), r.range(-0.5, 0.5))), V(s * r.range(0.7, 1.5), 2 + s * 0.3, s))); }
  return at;
}

/** A fall of lava: along its channel, over the lip and down in front of the columns to the lake. */
function falls(grid) {
  const position = [], on = [], index = [], nu = 48, nv = 150;
  for (const f of FALLS) {
    const base = position.length / 3, cols = [];
    for (let i = 0; i <= nu; i++) {
      const u = i / nu, line = [], off = (u - 0.5) * 2 * f.wide * 0.62; let lip = 0, r = HOLE.r - 140; const at = (q) => { const t = f.turn + off / q; return [HOLE.x + Math.sin(t) * q, HOLE.z - Math.cos(t) * q]; }, h = (q) => grid.high(...at(q)), face = []; for (; r < HOLE.r + 220; r += 3) face.push([r, h(r)]);
      lip = Math.max(...face.map((p) => p[1])); let edge = face.find((p) => p[1] > lip - 26)[0]; lip = h(edge + 30);
      for (let k = 0; k <= nv; k++) { const t = k / nv; if (t < 0.25) { const q = edge + 150 * (1 - t / 0.25); line.push([q, h(q) + 7, 0]); } else { const s = (t - 0.25) / 0.75, y = lip + 7 - (lip + 9) * s; const wall = face.find((p) => p[1] > Math.max(y - 12, 34))?.[0] ?? edge; line.push([Math.min(line.at(-1)[0], Math.min(wall, edge) - 9 * Math.min(1, s * 12)), y, s]); } }
      cols.push(line);
    }
    for (let k = 0; k <= nv; k++) for (let i = 0; i <= nu; i++) {
      let q = 0, n = 0; for (let a = -3; a <= 3; a++) for (let b = -2; b <= 2; b++) { const c = cols[Math.min(nu, Math.max(0, i + a))][Math.min(nv, Math.max(0, k + b))]; q += c[0]; n++; } q = q / n - 3; const u = i / nu, [, y, s] = cols[i][k], t = f.turn + (u - 0.5) * 2 * f.wide * 0.62 * (1 + 0.3 * s) / q;
      position.push(HOLE.x + Math.sin(t) * q, y, HOLE.z - Math.cos(t) * q); on.push(u, k / nv * 420, s, f.wide * 1.24);
      if (k < nv && i < nu) { const a = base + k * (nu + 1) + i, b = a + nu + 1; index.push(a, b, a + 1, b, b + 1, a + 1); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('aOn', new THREE.Float32BufferAttribute(on, 4)); g.setIndex(index); g.computeVertexNormals(); return g;
}

/** How much fire lies near each place, for the light it throws: where the land is under the lava, spread wide and softly. */
function glowOf(grid) {
  const n = 256, step = (WIDE * 2) / n; let map = new Float32Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) map[j * n + i] = grid.high((i + 0.5) * step - WIDE, (j + 0.5) * step - WIDE) < 0 ? 1 : 0;
  const spread = (from, w) => { let a = from; for (const [dx, dy] of [[1, 0], [0, 1], [1, 0], [0, 1]]) { const b = new Float32Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let s = 0; for (let k = -w; k <= w; k++) s += a[Math.min(n - 1, Math.max(0, j + k * dy)) * n + Math.min(n - 1, Math.max(0, i + k * dx))]; b[j * n + i] = s / (2 * w + 1); } a = b; } return a; };
  const close = spread(map, 2), wide = spread(map, 8), data = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) data[i * 4] = 255 * Math.min(1, 0.55 * close[i] + 0.6 * wide[i]);
  return Object.assign(new THREE.DataTexture(data, n, n), { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, needsUpdate: true });
}

const IRON = 0x3a3c42, DARK = 0x1c1e24, RUST = 0x7a3a20, PALE = 0xb9b2a2, TEAL = 0x2f7a72, YELLOW = 0xc98a1e, WARM = 0xffb765, MELT = 0xff8a2a, RED = 0xff3b22, COLD = 0xbfe8ff;
/** The foundry, its deck at y 0 in the yard's frame: a furnace between two casting halls, ladles on cranes, spouts that pour back into the lake. */
function foundry(b) {
  b.on(yard);
  // the deck: a thick raft with its girders under it
  b.box([0, -6, 0], [290, 8, 176], IRON).box([0, -1.4, 0], [296, 2, 182], RUST).box([0, -17, 0], [250, 14, 140], DARK).box([0, -28, 0], [170, 10, 90], IRON);
  for (let k = -6; k <= 6; k++) b.beam([k * 22, -10, -86], [k * 15, -32, -40], 2.2, DARK, { square: true }).beam([k * 22, -10, 86], [k * 15, -32, 40], 2.2, DARK, { square: true });
  for (const e of [-1, 1]) { b.truss([-145, -9, e * 89], [145, -9, e * 89], 11, 24, RUST, 0.9); for (let k = 0; k < 24; k++) b.box([-138 + k * 12, 2.5, e * 91], [1, 5, 1], YELLOW).ball([-138 + k * 12, -3, e * 92], 1, WARM, k % 3 ? 0 : 2.2); b.beam([-140, 5, e * 91], [140, 5, e * 91], 0.45, YELLOW); }
  // the furnace: a great bell, its throat open to the sky and its mouth to the front
  b.drum([0, 17, -8], 46, 34, DARK).drum([0, 46, -8], 41, 26, RUST).drum([0, 70, -8], 33, 24, IRON).drum([0, 93, -8], 25, 24, RUST).drum([0, 112, -8], 20, 16, DARK); for (const [y, r] of [[2, 48], [34, 47], [59, 41], [82, 33], [104, 25], [119, 21]]) b.rim([0, y, -8], r, y === 59 ? TEAL : PALE).rim([0, y + 1.5, -8], r, DARK);
  b.drum([0, 120.5, -8], 17, 1, MELT, 2.6).truss([-30, 104, -8], [30, 104, -8], 9, 7, YELLOW, 0.8); for (let k = 0; k < 16; k++) { const t = (k / 16) * Math.PI * 2, s = Math.sin(t), c = Math.cos(t); b.beam([s * 48, 0, -8 + c * 48], [s * 34, 70, -8 + c * 34], 1.6, IRON, { square: true }).beam([s * 34, 70, -8 + c * 34], [s * 21, 119, -8 + c * 21], 1.3, IRON, { square: true }); if (k % 2) b.box([s * 42.5, 49, -8 + c * 42.5], [5, 7, 5], MELT, 1.7).ball([s * 35, 75, -8 + c * 35], 1.5, WARM, 2.4); }
  b.box([0, 15, 42], [34, 30, 12], DARK).box([0, 13, 48.4], [22, 22, 1], MELT, 2.2); for (const e of [-1, 1]) b.box([e * 14.5, 15, 50], [7, 34, 8], PALE).box([e * 14.5, 33.5, 50], [9, 3, 10], YELLOW); b.box([0, 31, 50], [36, 6, 9], RUST);
  // channels across the deck, and where they pour away
  const run = (x0, z0, x1, z1) => { const X = (x0 + x1) / 2, Z = (z0 + z1) / 2, w = Math.abs(x1 - x0) + 5, d = Math.abs(z1 - z0) + 5; b.box([X, 1.2, Z], [w + 5, 3.4, d + 5], DARK).box([X, 2.6, Z], [w, 1, d], MELT, 2.1); };
  run(0, 49, 0, 74); run(-108, 74, 108, 74); run(-108, 74, -108, 52); run(108, 74, 108, 52); for (const x of [-60, 60]) { run(x, 74, x, 91); b.box([x, -1, 96], [14, 6, 12], IRON).box([x, 1.6, 96], [7, 2, 13], MELT, 2.2).beam([x, 1, 102], [x, -25, 106], 2.3, MELT, { glow: 2.4 }).beam([x, -25, 106], [x, -109, 107], 1.7, MELT, { glow: 2.1 }); }
  // the casting halls, roofs in steps with light under each
  for (const e of [-1, 1]) { const x = e * 100; b.box([x, 20, -14], [66, 40, 104], e < 0 ? RUST : IRON).box([x, 2, -14], [70, 6, 108], DARK); for (let k = 0; k < 5; k++) { const z = -56 + k * 21; b.box([x, 45, z], [68, 10, 12], TEAL).box([x, 46, z + 6.3], [60, 5, 0.8], WARM, 1.6).box([x, 51, z - 1], [71, 2.4, 15], PALE); } for (let k = 0; k < 6; k++) b.box([x + e * 33.6, 16, -54 + k * 16], [0.8, 12, 7], k === 2 ? COLD : WARM, k === 4 ? 0.25 : 1.3).box([x + e * 34.5, 20, -62 + k * 16], [2.5, 40, 2.5], DARK); for (let k = 0; k < 4; k++) b.box([x - 24 + k * 16, 15, 38.6], [10, 18, 0.8], k === 1 ? MELT : WARM, 1.2).box([x - 32 + k * 16, 20, 39], [2.4, 40, 2.6], DARK); }
  // stacks at the back, each of its own height
  for (const [x, z, r, h, c] of [[-44, -66, 11, 176, PALE], [-16, -72, 8, 138, RUST], [46, -64, 12, 204, PALE], [20, -74, 7, 120, IRON]]) { b.drum([x, h / 2, z], r, h, c).drum([x, 6, z], r + 4, 14, DARK).drum([x, h - 14, z], r + 0.4, 9, RUST).drum([x, h - 32, z], r + 0.3, 6, RUST).rim([x, h, z], r + 1, DARK).drum([x, h + 0.3, z], r - 1.5, 0.6, MELT, 0.9).ball([x, h + 3, z + r], 1.6, RED, 2.6); for (let y = 30; y < h - 30; y += 32) b.rim([x, y, z], r + 1.6, YELLOW); b.beam([x, h * 0.55, z], [0, 90, -14], 2.2, DARK); }
  for (const e of [-1, 1]) b.beam([e * 66, 30, -40], [e * 30, 62, -14], 5.5, PALE).beam([e * 66, 24, 10], [e * 36, 50, 4], 4, TEAL).ball([e * 30, 62, -14], 7, IRON);
  // the crane over the front of the deck, with two ladles on it
  b.truss([-132, 66, 62], [132, 66, 62], 9, 26, YELLOW, 0.9); for (const e of [-1, 1]) b.truss([e * 132, 0, 52], [e * 132, 66, 62], 8, 7, YELLOW, 0.8).box([e * 132, 72, 62], [14, 8, 14], RUST).ball([e * 132, 78, 62], 1.8, RED, 2.6);
  const ladle = (x, y, z, r, hang) => { b.drum([x, y, z], r, r * 1.5, DARK).drum([x, y - r * 0.9, z], r * 0.8, r * 0.5, IRON).rim([x, y + r * 0.72, z], r, PALE).rim([x, y, z], r * 1.02, RUST).drum([x, y + r * 0.76, z], r * 0.86, 0.6, MELT, 2.5); for (const e of [-1, 1]) b.beam([x + e * r * 1.05, y, z], [x + e * r * 1.05, y + r * 2, z], r * 0.09, YELLOW, { square: true }); b.box([x, y + r * 2, z], [r * 2.3, r * 0.3, r * 0.35], YELLOW); for (const e of [-1, 1]) b.beam([x + e * r * 0.5, y + r * 2, z], [x + e * r * 0.5, hang, z], r * 0.05, DARK); };
  ladle(-38, 22, 62, 11, 64); ladle(74, 30, 62, 11, 64); b.box([-38, 65, 62], [18, 7, 13], RUST).box([74, 65, 62], [18, 7, 13], RUST);
  // what goes down to the lake for more: a chain of great ladles from the raft's two ends
  for (const e of [-1, 1]) { b.truss([e * 120, -6, -30], [e * 184, 12, -30], 12, 7, RUST, 1.1).truss([e * 120, 34, -30], [e * 182, 14, -30], 6, 6, RUST, 0.8).drum([e * 184, 14, -30], 5, 14, IRON); ladle(e * 184, e < 0 ? -66 : -34, -30, 17, 12); }
  // the landing stage
  b.truss([0, -4, 88], [0, -4, 150], 14, 7, RUST, 1); b.drum([0, -2, 168], 30, 5, IRON).drum([0, 0.8, 168], 25, 0.6, PALE).drum([0, 1.2, 168], 20, 0.5, DARK).box([-6, 1.9, 168], [3, 0.3, 20], YELLOW).box([6, 1.9, 168], [3, 0.3, 20], YELLOW).box([0, 1.9, 168], [12, 0.3, 3], YELLOW).rim([0, 1, 168], 30, YELLOW); for (let k = 0; k < 12; k++) { const t = k / 12 * Math.PI * 2; b.ball([Math.sin(t) * 30, 2.4, 168 + Math.cos(t) * 30], 1.2, k % 2 ? COLD : WARM, 2.2); }
}
/** The pylons on their islands, and the chains: link by link from each head to the raft, and back to the cliffs. */
function hung(b, grid) {
  const link = new THREE.TorusGeometry(1, 0.27, 6, 14).scale(0.62, 1, 1).toNonIndexed(), HIGH = 318;
  const chain = (from, to, sag, size) => { const n = Math.round(from.distanceTo(to) / (size * 1.5)), at = (t) => from.clone().lerp(to, t).setY(from.y + (to.y - from.y) * t - sag * 4 * t * (1 - t)); b.at(0, 0, 0); for (let k = 0; k < n; k++) { const p = at(k / n), q = at((k + 1) / n), way = q.clone().sub(p).normalize(), turn = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), way).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), (k % 2) * Math.PI / 2)); b.part(link, new THREE.Matrix4().compose(p.add(q).multiplyScalar(0.5), turn, V(size, size, size)), k % 7 === 3 ? RUST : 0x4a4c52); } };
  PYLONS.forEach(([x, z], i) => {
    b.on(yard); const s = Math.sign(x), t = Math.sign(z), feet = (14 - YARD.y) / YARD.size, top = (HIGH - YARD.y) / YARD.size;
    for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { b.beam([x * 1.06 + a * 21, feet, z * 1.06 + c * 21], [x + a * 7, top, z + c * 7], 4.2, IRON, { square: true }); const p = [x * 1.06 + a * 21, feet, z * 1.06 + c * 21]; b.box([p[0], feet - 2, p[2]], [13, 16, 13], DARK); }
    for (let k = 0; k < 9; k++) { const u = k / 9, v = (k + 1) / 9, w = (q) => 21 - 14 * q, X = (q) => x * (1.06 - 0.06 * q), Z = (q) => z * (1.06 - 0.06 * q), Y = (q) => feet + (top - feet) * q; for (const [a, c, d, e] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) b.beam([X(u) + a * w(u), Y(u), Z(u) + c * w(u)], [X(v) + d * w(v), Y(v), Z(v) + e * w(v)], 1.7, RUST, { square: true }).beam([X(u) + a * w(u), Y(u), Z(u) + c * w(u)], [X(u) + d * w(u), Y(u), Z(u) + e * w(u)], 1.9, IRON, { square: true }); if (k % 3 === 2) b.ball([X(u) + s * w(u), Y(u), Z(u) + t * w(u)], 1.8, WARM, 2.3); }
    b.box([x, top + 5, z], [30, 14, 30], RUST).box([x, top + 14, z], [36, 4, 36], YELLOW).box([x, top + 20, z], [18, 9, 18], DARK).beam([x, top + 24, z], [x, top + 52, z], 1, IRON).ball([x, top + 53, z], 2.4, RED, 3); for (const e of [-1, 1]) b.box([x + e * 15.4, top + 5, z], [0.8, 5, 18], WARM, 1.5);
    b.box([s * 141, 0, t * 84], [16, 18, 16], YELLOW);
    const head = inYard(x, top + 2, z), out = V(head.x - YARD.x, 0, head.z - YARD.z).normalize(); chain(head, inYard(s * 141, 9, t * 84), 9, 9.5); let far = 120; while (far < 420 && grid.high(head.x + out.x * far, head.z + out.z * far) < 150) far += 6; const hold = V(head.x + out.x * (far + 14), 0, head.z + out.z * (far + 14)); hold.y = grid.high(hold.x, hold.z) + 8;
    if (far < 420) { chain(head, hold, 26, 9.5); b.at(hold.x, hold.y, hold.z, Math.atan2(out.x, out.z)).box([0, 0, 4], [34, 26, 30], IRON).box([0, 14, 4], [38, 4, 34], YELLOW).ball([0, 20, 4], 2, RED, 2.6); }
  });
}

/** Everything under one group: `object`, `update(time, camera)`; `bake(renderer)` once before. */
export function createLava() {
  const r = createRng(17).fork('draft lava'), object = new THREE.Group(), uTime = { value: 0 }, ball = new THREE.SphereGeometry(1000, 48, 24), grid = gridOf(), ground = (x, z) => (Math.max(Math.abs(x), Math.abs(z)) < WIDE - 20 ? grid.low(x, z) : heightOf(x, z));
  const sky = createCubeBake(ball, { vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: SKY, uniforms: { uNoise, uSunWay: { value: SUN }, uSky: { value: null }, uTime } }, null, { face: 2048, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const near = sunPicture(SUN, V(20, 120, -120), 820), wide = sunPicture(SUN, V(0, 200, -300), 3000, 'Wide'), uniforms = { uNoise, uSky: { value: sky.texture }, uSunWay: { value: SUN }, uTime, ...near.uniforms, ...wide.uniforms, uGlow: { value: glowOf(grid) }, uRelief: { value: reliefOf(grid.low, 1024, WIDE) } };
  const paint = (fragmentShader, vertexShader = AT, more = {}) => new THREE.ShaderMaterial({ uniforms: { ...uniforms, ...more }, vertexShader, fragmentShader, side: fragmentShader === FALL ? THREE.DoubleSide : THREE.FrontSide }), set = (shape, list, glass) => { const m = new THREE.InstancedMesh(shape, paint(PIPE, SET, { uGlass: { value: glass } }), list.length); list.forEach((t, i) => m.setMatrixAt(i, t)); return m; };
  const land = new THREE.Mesh(groundOf(ground, 560, 950, 9500), paint(LAND)), pipes = set(post(0.12, 0.004), columns(grid), 0), glass = set(post(0.08, 0.2), slabs(grid, r), 1), lake = new THREE.Mesh(new THREE.PlaneGeometry(3200, 3400).rotateX(-Math.PI / 2).translate(0, 0, 300), paint(LAKE)), run = new THREE.Mesh(falls(grid), paint(FALL));
  const b = builder(); foundry(b); hung(b, grid);
  const lamp = (x, y, z, reach, [R, G, B]) => { const p = inYard(x, y, z); return `d = vec3(${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)}) - at; l = length(d); sum += vec3(${R}, ${G}, ${B}) * max(0.25 + 0.75 * dot(f, d / l), 0.0) / (1.0 + l * l / ${(reach * reach * YARD.size ** 2).toFixed(1)});`; };
  const LAMPS = `vec3 lampOn(vec3 at, vec3 f) { vec3 d, sum = fireOn(at, f) * 1.5; float l; ${[lamp(0, 14, 66, 26, [5, 1.7, 0.4]), lamp(-60, 16, 84, 22, [3, 1.1, 0.3]), lamp(60, 16, 84, 22, [3, 1.1, 0.3]), lamp(0, 138, 0, 24, [3, 1, 0.25]), lamp(0, 60, 120, 60, [0.9, 0.65, 0.4]), lamp(-100, 74, 0, 34, [1.3, 0.9, 0.5]), lamp(100, 74, 0, 34, [1.3, 0.9, 0.5])].join(' ')} return sum; }`;
  const built = b.mesh(builtPaint(AIR, uniforms, [0.1, 0.095, 0.1], { lamps: LAMPS, shadow: SHADOW_TWO }));
  const dome = new THREE.Mesh(ball, new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms, vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0)).xyww; }', fragmentShader: `precision highp sampler3D; varying vec3 vDir; uniform samplerCube uSky; uniform sampler3D uNoise; uniform float uTime; void main() { vec3 d = normalize(vDir); d.xy += 0.0035 * smoothstep(0.16, 0.0, d.y) * (texture(uNoise, vec3(d.xz * 5.0, d.y * 9.0 - uTime * 0.05)).gr - 0.5); gl_FragColor = vec4(textureLod(uSky, d, 0.0).rgb, 1.0); ${OUT} }` })); dome.renderOrder = 100;
  // smoke: soft sheets that stand over the falls' feet, the stacks and the vents; embers: sparks that rise and go out
  const puffs = []; for (const f of FALLS) for (let k = 0; k < 7; k++) { const q = HOLE.r - 75 - 14 * r.next(), t = f.turn + r.range(-1, 1) * f.wide / q; puffs.push([HOLE.x + Math.sin(t) * q, 24 + k * 16, HOLE.z - Math.cos(t) * q, 50 + f.wide * 1.1 + k * 9, 1]); } for (const [x, h, z] of [[-44, 176, -66], [46, 204, -64], [-16, 138, -72]]) for (let k = 0; k < 6; k++) { const p = inYard(x, h, z); puffs.push([p.x + 11 * k * (1 + 0.25 * k), p.y + 12 + 17 * k, p.z - 4 * k, 26 + 17 * k, 0]); }
  const soft = (list, fragmentShader, vertexShader, blending) => { const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, blending, vertexShader, fragmentShader }), list.length); list.forEach(([x, y, z, s, k], i) => m.setMatrixAt(i, new THREE.Matrix4().makeScale(s, k, 1).setPosition(x, y, z))); m.renderOrder = 120; return m; };
  const smoke = soft(puffs, `varying vec2 vOn; varying vec3 vAt; varying vec2 vKind; varying float vNear;\n${PARS}\n${AIR}\nvoid main() { float d = length(vOn), n = fbm(vec3(vOn * 1.1 + vKind.y * 9.0, uTime * 0.05)) * 0.7 + 0.3 * fbm(vec3(vOn * 3.4, vKind.y * 7.0 - uTime * 0.1)), a = smoothstep(1.0, 0.25, d + 1.2 * (0.5 - n)) * 0.34 * vNear; vec3 c = mix(vec3(0.11, 0.115, 0.13) * (0.6 + n), vec3(0.62, 0.2, 0.06) * (0.35 + n), vKind.x * smoothstep(1.2, -0.9, vOn.y)); gl_FragColor = vec4(held(c), a); ${OUT} }`, 'varying vec2 vOn; varying vec3 vAt; varying vec2 vKind; varying float vNear; void main() { vec3 o = instanceMatrix[3].xyz; vOn = position.xy * 2.0; vKind = vec2(instanceMatrix[1][1], fract(o.x * 0.137 + o.y * 0.071)); vec4 p = viewMatrix * vec4(o, 1.0); vNear = smoothstep(1.5, 4.0, -p.z / instanceMatrix[0][0]); p.xy += position.xy * instanceMatrix[0][0] * 2.0; vAt = o; gl_Position = projectionMatrix * p; }', THREE.NormalBlending);
  const sparks = []; while (sparks.length < 1500) { const x = r.range(-500, 560), z = r.range(-860, 900); if (grid.high(x, z) < 0 && Math.hypot(x - 25, z - 500) > 60) sparks.push([x, r.next(), z, 0.35 + 1.1 * r.next() ** 3, 1]); }
  const embers = soft(sparks, `varying vec2 vOn; varying float vLife; void main() { float d = length(vOn), a = smoothstep(1.0, 0.1, d) * vLife; gl_FragColor = vec4(vec3(2.4, 0.95, 0.22) * a, a); ${OUT} }`, 'uniform float uTime; varying vec2 vOn; varying float vLife; void main() { vec3 o = instanceMatrix[3].xyz; float s = fract(o.x * 0.317 + o.z * 0.171), t = fract(o.y + uTime * (0.03 + 0.05 * s)); vLife = smoothstep(0.0, 0.06, t) * smoothstep(1.0, 0.5, t); vec3 at = vec3(o.x + 26.0 * sin(t * 7.0 + s * 30.0) + 50.0 * t, t * (90.0 + 260.0 * s), o.z + 20.0 * cos(t * 6.0 + s * 50.0)); vOn = position.xy * 2.0; vec4 p = viewMatrix * vec4(at, 1.0); p.xy += position.xy * instanceMatrix[0][0] * 2.0; gl_Position = projectionMatrix * p; }', THREE.AdditiveBlending);
  const casts = [land, pipes, glass, built]; object.add(land, pipes, glass, lake, run, built, dome, smoke, embers); object.traverse((o) => { o.frustumCulled = false; });
  return { object, sun: SUN, bake(renderer) { sky.bake(renderer); near.draw(renderer, casts); wide.draw(renderer, [land, pipes]); }, update(time) { uTime.value = time; } };
}
