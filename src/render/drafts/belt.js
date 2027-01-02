// Draft: the asteroid belt round a moon that was mined until it broke. Its halves lie open like a cut stone: terraces and
// galleries in their layers, one heart still hot, a boring machine fast in the rock between them, a tunnel right through.
// Each half is a function of a few numbers (`half`), so a seed can lay out another.
import * as THREE from 'three';
import { createRng } from '../../core/rng.js';
import { createCubeBake } from '../cubebake.js';
import { uNoise } from '../roguenoise.js';
import { OUT, PARS, SHADOW, builder, builtPaint, sunPicture } from './kit.js';
import { V, ease } from './shapes.js';
import { folds3, noise3, rolled } from './lumps.js';

const SUN = V(0.74, 0.56, 0.4).normalize(), WIDE = 700, STEPS = 8, DEEP = 320;
const LEFT = { at: V(-430, 20, -500), way: V(0.95, 0.16, 0.24).normalize(), seed: 1, heart: 48 }, RIGHT = { at: V(650, -20, -690), way: V(-0.66, -0.1, 0.74).normalize(), seed: 2, heart: 128 };
const BORER = V(20, -60, -340), BORER_WAY = V(0.5, 0.1, 0.78).normalize(), MIDDLE = V(30, -20, -380);
const glsl = (v) => `vec3(${v.toArray().map((n) => n.toFixed(5)).join(',')})`;
for (const h of [LEFT, RIGHT]) {
  const x = V(0, 1, 0).cross(h.way).normalize();
  h.frame = new THREE.Matrix4().makeBasis(x, h.way, x.clone().cross(h.way)).setPosition(h.at);
  h.back = h.frame.clone().invert();
  h.core = V(0, -DEEP - 8, 0).applyMatrix4(h.frame);
}
// the tunnel: from the left half's lower terraces straight at the other's heart
const MOUTH = V(-255, 0, 105), BORE = 76;
LEFT.bore = { from: null, way: null };

const rimOf = (h, a) => 190 * (folds3(Math.cos(a) * 2.6 + h * 9, Math.sin(a) * 2.6, h) - 0.5) + 46 * (noise3(Math.cos(a) * 11, Math.sin(a) * 11, h * 3) - 0.5);
/** How much of its breadth half `h` has kept at turn `a`: where lumps broke off its rim it is less. */
const keptOf = (h, a) => 1 - 0.2 * ease(0.52, 0.74, noise3(Math.cos(a) * 1.9 + h * 4, Math.sin(a) * 1.9, 20 + h)) - 0.07 * noise3(Math.cos(a) * 7, Math.sin(a) * 7, 30 + h);
/** How high the broken edge stands there. */
const edgeOf = (h, a) => -WIDE * Math.sqrt(1 - keptOf(h, a) ** 2) * 0.8 + rimOf(h, a);
/** The open side of half `h` at (x, z) of its own: how high, where on its steps, and how far those are cut there (0: raw rock). */
function faceOf(h, x, z) {
  const rho = Math.hypot(x, z) / WIDE, a = Math.atan2(z, x), cx = x / WIDE, cz = z / WIDE, e = rho / keptOf(h, a);
  const s = rho * STEPS + 1.2 * (folds3(cx * 2.3 + h * 9, cz * 2.3, h) - 0.5) * ease(0.08, 0.3, rho), i = Math.floor(s), q = Math.max(0, (i + ease(0.7, 1, s - i)) / STEPS);
  const cut = ease(0.3, 0.4, noise3(Math.cos(a) * 1.5 + h * 5, Math.sin(a) * 1.5, 3 + h * 2) + 0.16 * (folds3(cx * 9, cz * 9, h) - 0.5)) * (1 - ease(0.82, 0.93, e));
  const raw = -DEEP * (1 - rho ** 1.6) + 250 * (Math.abs(folds3(cx * 4 + h, cz * 4, 2) - 0.5) - 0.1) * ease(0, 0.3, rho) + 46 * (Math.abs(noise3(cx * 17, cz * 17, h) - 0.5) - 0.25);
  const y = raw + (-DEEP * (1 - q ** 1.25) - raw) * cut + 9 * (folds3(cx * 22, cz * 22, h) - 0.5);
  return { y: y + (edgeOf(h, a) - y) * ease(0.8, 1, e) ** 1.5, s, cut, a };
}
/** The moon's old outside, `n` a way out from its middle. */
function outsideOf(pits, h, n) {
  let d = 0.05 * (folds3(n.x * 2.6 + h, n.y * 2.6, n.z * 2.6) - 0.5) + 0.012 * (folds3(n.x * 14, n.y * 14, n.z * 14) - 0.5);
  for (const [at, w] of pits) { const o = n.distanceTo(at) / w; if (o < 1.5) d += w * (o < 1 ? 0.34 * (o * o - 1) + 0.07 : 0.07 * (1.5 - o) * 2); }
  return WIDE * (1 + d);
}

/** One half, its open side up: `aOn` is what it is (0 the old outside, 1 the cut, 2 a tunnel), then steps, turn and cut of `faceOf`. */
function half({ seed: h, bore }) {
  const r = createRng(40 + h).fork('draft half'), pits = Array.from({ length: 120 }, () => [V(r.range(-1, 1), r.range(-1, 0.3), r.range(-1, 1)).normalize(), 0.03 + 0.2 * r.next() ** 4]), n = V();
  const off = (v) => bore ? v.clone().sub(bore.from).cross(bore.way).length() : 1e9;
  return rolled(330, 620, (row, a, v) => {
    const c = Math.cos(a), s = Math.sin(a), kept = keptOf(h, a), low = Math.asin(kept), edge = outsideOf(pits, h, n.set(kept * c, -Math.cos(low), kept * s)) / WIDE;
    if (row < 0.36) {
      const u = row / 0.36, t = u * low;
      n.set(Math.sin(t) * c, -Math.cos(t), Math.sin(t) * s);
      v.copy(n).multiplyScalar(outsideOf(pits, h, n)); v.y += ease(0.72, 1, u) * (edgeOf(h, a) + WIDE * Math.cos(low) * edge);
      return [0, 0, a, 0];
    }
    const rho = (1 - (row - 0.36) / 0.64) * kept, f = faceOf(h, c * rho * WIDE, s * rho * WIDE), k = rho * WIDE * (1 + (edge - 1) * (rho / kept) ** 4);
    v.set(c * k, f.y, s * k);
    return [1, f.s, a, f.cut];
  }, (v) => off(v) > BORE * 0.8);
}
/** The tunnel's wall, as long on each side as the rock there. */
function tunnel({ seed: h, bore }) {
  const { from, way } = bore, x = V(0, 0, 1).cross(way).normalize(), y = way.clone().cross(x), p = V(), ends = new Map();
  const end = (a, sign) => { const k = `${a.toFixed(4)}${sign}`; if (!ends.has(k)) { let s = 0; for (; s < 1200; s += 3) { p.copy(from).addScaledVector(x, Math.cos(a) * BORE).addScaledVector(y, Math.sin(a) * BORE).addScaledVector(way, s * sign); if (p.length() > WIDE * 1.02 || p.y > faceOf(h, p.x, p.z).y) break; } ends.set(k, (s + 3) * sign); } return ends.get(k); };
  return rolled(150, 64, (row, a, v) => {
    const s = end(a, -1) * (1 - row) + end(a, 1) * row, inner = ease(0, 0.12, Math.min(row, 1 - row)), w = BORE * (1 + inner * (0.2 * (folds3(Math.cos(a) * 1.6, Math.sin(a) * 1.6, s * 0.03) - 0.55)));
    v.copy(from).addScaledVector(x, Math.cos(a) * w).addScaledVector(y, Math.sin(a) * w).addScaledVector(way, s);
    return [2, s, a, 0];
  });
}
{
  const from = MOUTH.clone().setY(faceOf(1, MOUTH.x, MOUTH.z).y - 150);
  LEFT.bore = { from, way: RIGHT.core.clone().applyMatrix4(LEFT.back).sub(from).normalize() };
}

const SKY = /* glsl */ `
varying vec3 vDir;
${PARS}
float many(vec3 p) { return fbm(p) * 0.8 + 0.2 * fbm(p * 5.3 + 3.0); }
const vec3 BELT = normalize(vec3(-0.34, 1.0, 0.12));
void main() {
  vec3 d = normalize(vDir), q = d * 1.7 + 5.0;
  float f = many(q), g = many(q * 2.1 + f * 2.6), e = many(q * 4.7 + g * 2.0), s = max(dot(d, uSunWay), 0.0);
  vec3 c = vec3(0.008, 0.016, 0.045);
  c += vec3(0.01, 0.055, 0.12) * smoothstep(0.38, 0.7, f * 0.5 + g * 0.5) * (0.25 + 1.5 * e * e);
  c += vec3(0.0, 0.15, 0.17) * smoothstep(0.5, 0.78, g) * smoothstep(0.42, 0.65, f) * (0.1 + 2.2 * e * e);
  c += vec3(0.16, 0.06, 0.13) * smoothstep(0.52, 0.8, e) * smoothstep(0.5, 0.3, f);
  vec3 cell = floor(d * 240.0); float star = n3(cell * 1.37 + 0.5), big = n3(floor(d * 90.0) * 1.91 + 0.5);
  c += vec3(0.8, 0.9, 1.0) * smoothstep(0.975, 1.0, star) * smoothstep(0.5, 0.1, length(fract(d * 240.0) - 0.5)) * 1.3;
  c += mix(vec3(0.6, 0.8, 1.0), vec3(1.0, 0.75, 0.5), fract(big * 37.0)) * smoothstep(0.985, 1.0, big) * smoothstep(0.22, 0.02, length(fract(d * 90.0) - 0.5)) * 2.2;
  // the belt itself, far off: streams of dust with the glint of its rock, seen nearly along its plane
  float up = dot(d, BELT), a = atan(d.z, d.x), wave = 0.03 * sin(a * 3.0) + 0.05 * (many(vec3(d.xz * 2.0, 1.0)) - 0.5), y = (up - wave) / 0.13;
  float body = exp(-y * y), lanes = smoothstep(0.3, 0.62, fbm(vec3(y * 2.6, a * 0.5, 3.0)) * 0.7 + 0.45 * fbm(vec3(y * 7.0, a * 1.6, 8.0))), lump = many(d * 9.0 + g);
  vec3 tone = mix(vec3(0.16, 0.32, 0.46), vec3(0.72, 0.5, 0.33), smoothstep(0.3, 0.7, n3(vec3(y * 1.7 + 4.0, a * 2.0, 2.0)) * 0.6 + 0.5 * pow(max(s, 0.0), 1.5)));
  c = mix(c, tone * (0.16 + 0.55 * lump * lump) * (0.55 + 1.2 * pow(max(s, 0.0), 3.0)), body * lanes * 0.8);
  for (int i = 0; i < 3; i++) {
    float k = 90.0 + float(i) * 95.0; vec3 p = d * k, o = fract(p) - 0.5; float n = n3(floor(p) * 1.73 + 0.5 + float(i) * 9.0);
    float lit = dot(normalize(o + 1e-4), uSunWay) * 0.5 + 0.5;
    c = mix(c, tone * (0.15 + 1.1 * lit * lit), smoothstep(0.92 - 0.3 * body * lanes, 1.0, n + 0.12) * smoothstep(0.34, 0.26, length(o * vec3(1.0, 1.5, 1.1))) * body * smoothstep(0.1, 0.5, lanes));
  }
  c += vec3(1.0, 0.9, 0.74) * (0.07 * pow(max(s, 0.0), 5.0) + 0.3 * pow(max(s, 0.0), 60.0) + 9.0 * smoothstep(0.99978, 0.99989, s));
  gl_FragColor = vec4(held(c) + max(vec3(0.0), c - 2.0), 1.0);
}`;

/** The dust in the gap, walked along each ray: the sun's shafts where the halves let it by, and the glow of the hearts. */
const AIR = /* glsl */ `
const vec3 HEART = ${glsl(RIGHT.core)}, EMBER = ${glsl(LEFT.core)}, MID = ${glsl(MIDDLE)};
const vec3 AMBER = vec3(1.0, 0.4, 0.09);
float openAt(vec3 at) { vec3 p = (uSunMatrix * vec4(at, 1.0)).xyz; return any(lessThan(p, vec3(0.002))) || any(greaterThan(p, vec3(0.998))) ? 1.0 : sunOne(p, vec2(0.0)); }
vec3 dusty(vec3 lit, vec3 at) {
  vec3 d = at - cameraPosition; float l = length(d); d /= l;
  vec3 o = cameraPosition - MID; float b = dot(o, d), h = b * b - dot(o, o) + 9.6e5;
  if (h <= 0.0) return lit;
  h = sqrt(h); float from = max(-b - h, 0.0), to = min(-b + h, l);
  if (to <= from) return lit;
  float leap = (to - from) / 22.0, t = from + leap * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), thick = 0.0, face = max(dot(d, uSunWay), 0.0);
  vec3 sum = vec3(0.0), sunny = vec3(1.0, 0.7, 0.42) * (0.36 + 0.8 * face * face * face);
  for (int i = 0; i < 22; i++) {
    vec3 p = cameraPosition + d * t, e = (p - MID) / 980.0; float n = textureLod(uNoise, p * 0.0011 + 0.3, 1.0).g, k = smoothstep(1.0, 0.15, dot(e, e)) * (0.05 + 1.9 * smoothstep(0.46, 0.76, n)) * leap * 0.00036;
    vec3 a = p - HEART, c = p - EMBER;
    sum += k * exp(-thick) * (sunny * openAt(p) + vec3(0.035, 0.07, 0.11) + AMBER * (1.6 * exp(-length(a) / 150.0) + 0.9 * exp(-length(c) / 90.0)));
    thick += k; t += leap;
  }
  return lit * exp(-thick) + sum;
}
vec3 hazed(vec3 lit, vec3 at) {
  vec3 d = at - cameraPosition; float l = length(d);
  return dusty(mix(lit, textureLod(uSky, d, 5.0).rgb * 1.1 + vec3(0.012, 0.022, 0.04), 1.0 - exp(-l * l / 1.6e7)), at);
}
vec3 glowOn(vec3 at, vec3 f) {
  vec3 a = HEART - at, b = EMBER - at; float la = length(a), lb = length(b);
  return AMBER * (3.4 * max(dot(f, a / la) * 0.75 + 0.25, 0.0) / (1.0 + la * la / 4.5e4) + 1.7 * max(dot(f, b / lb) * 0.75 + 0.25, 0.0) / (1.0 + lb * lb / 1.5e4));
}
vec3 lightOn(vec3 c, float sun, vec3 f) { return c * (vec3(1.75, 1.42, 1.04) * sun + vec3(0.055, 0.105, 0.19) * (0.65 + 0.35 * f.y) + vec3(0.02, 0.03, 0.05) * max(-dot(f, uSunWay), 0.0)); }`;

/** Paint of all rock: `layered` its strata by how deep it lay (`r`, the moon's radius being 1), `belted` the belt's own. */
const ROCKS = /* glsl */ `
vec3 layered(vec3 own, float r, out float ore, out float hard) {
  float s = r + 0.04 * (fbm(own * 0.009) - 0.5) + 0.014 * (fbm(own * 0.05 + 3.0) - 0.5) + 0.005 * (fbm(own * 0.21) - 0.5);
  float broad = n3(vec3(s * 15.0, 0.5, 4.5)), mid = n3(vec3(s * 52.0, 3.5, 1.5)), fine = n3(vec3(s * 170.0, 1.5, 2.5)), hair = n3(vec3(s * 420.0, 6.5, 2.5));
  // grey and umber stone for the most part, its beds of many thicknesses; the coloured ones are thin and come in groups
  vec3 c = mix(vec3(0.085, 0.085, 0.11), vec3(0.36, 0.265, 0.185), smoothstep(0.25, 0.75, mid * 0.6 + broad * 0.4));
  c = mix(c, vec3(0.34, 0.095, 0.04), smoothstep(0.52, 0.64, n3(vec3(s * 31.0, 8.5, 1.5))) * 0.85);
  c = mix(c, vec3(0.02, 0.24, 0.25), smoothstep(0.6, 0.67, n3(vec3(s * 44.0, 2.5, 9.5))) * 0.9);
  c = mix(c, vec3(0.5, 0.45, 0.37), smoothstep(0.74, 0.8, n3(vec3(s * 73.0, 5.5, 3.5))) * 0.9);
  c = mix(c, vec3(0.035, 0.04, 0.075), smoothstep(0.68, 0.74, n3(vec3(s * 60.0, 9.5, 6.5))));
  c = mix(c, vec3(0.2, 0.21, 0.25), smoothstep(0.93, 0.965, s));
  c = mix(c, vec3(0.05, 0.035, 0.04), smoothstep(0.56, 0.47, s) * 0.85);
  c *= (0.5 + 0.6 * fine + 0.35 * hair) * (0.72 + 0.56 * fbm(own * 0.03 + 11.0));
  ore = smoothstep(0.045, 0.0, abs(fbm(own * 0.014 + 7.0) - 0.5)) * smoothstep(0.44, 0.58, fbm(own * 0.005 + 1.0)) * smoothstep(0.35, 0.6, fbm(own * 0.06));
  hard = fine; return c;
}
float high(vec3 p) { return fbm(p) + 0.5 * fbm(p * 2.7 + 4.0) + 0.24 * fbm(p * 8.3) + 0.11 * fbm(p * 23.0); }
vec3 rough(vec3 p, float e, out float h) { h = high(p); return vec3(high(p + vec3(e, 0, 0)), high(p + vec3(0, e, 0)), high(p + vec3(0, 0, e))) - h; }
vec3 leant(vec3 f, vec3 dip, float by) { dip -= f * dot(dip, f); return normalize(f - dip * min(by, 0.8 / max(length(dip), 1e-4))); }`;

const HALF = (bore) => /* glsl */ `
varying vec3 vAt, vOwn, vFace; varying vec4 vOn; uniform mat3 uTurn;
${PARS}
${SHADOW}
${AIR}
${ROCKS}
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
void main() {
  ${bore ? `if (vOn.x < 1.5 && length(cross(vOwn - ${glsl(bore.from)}, ${glsl(bore.way)})) < ${BORE.toFixed(1)} * 0.985) discard;` : ''}
  vec3 f = normalize(vFace); float r = length(vOwn) / ${WIDE.toFixed(1)}, h, ore, hard;
  vec3 dip = uTurn * rough(vOwn * (vOn.x > 1.5 ? 0.13 : 0.045), 0.05, h), c = layered(vOwn, r, ore, hard), more = vec3(0.0);
  float far = length(vAt - cameraPosition), along = dot(f, uTurn[1]);
  float inside = step(0.5, vOn.x), tube = step(1.5, vOn.x), cut = vOn.w * inside * (1.0 - tube);
  // the old outside: grey dust, blue in its hollows, bright where pits broke it
  vec3 dust = mix(vec3(0.2, 0.22, 0.27), vec3(0.5, 0.47, 0.44), smoothstep(0.55, 1.15, h)) * (0.8 + 0.5 * fbm(vOwn * 0.008 + 2.0));
  c = mix(dust, c * (0.55 + 0.55 * h), inside);
  f = leant(f, dip, 5.5);
  // copper bled down from the blue layers, in streaks
  float bleed = smoothstep(0.46, 0.66, fbm(vec3(vOn.z * 9.0, r * 3.0, 1.0))) * smoothstep(0.4, 0.65, fbm(vOwn * 0.03 + 5.0)); c = mix(c, vec3(0.02, 0.3, 0.28) * (0.4 + h * 0.7), bleed * inside * (1.0 - tube) * 0.85);
  c = mix(c, vec3(1.0, 0.56, 0.2), ore * inside * 0.85); more += vec3(1.0, 0.4, 0.1) * ore * inside * 0.1;
  // the steps: trodden flats with their cart roads, risers with galleries
  float at = fract(vOn.y), step_ = floor(vOn.y), run = vOn.z * (step_ + 0.85) * ${(WIDE / STEPS).toFixed(1)};
  float flat_ = smoothstep(0.72, 0.9, along) * cut; c = mix(c, vec3(0.27, 0.22, 0.18) * (0.5 + 0.6 * h), flat_ * 0.6);
  c *= 1.0 - 0.45 * flat_ * (smoothstep(0.035, 0.015, abs(at - 0.3)) + smoothstep(0.035, 0.015, abs(at - 0.4)));
  float cell = run / 21.0, k = floor(cell), x = (fract(cell) - 0.5) * 21.0, y = (at - 0.76) * 130.0, arch = max(abs(x) - 5.2, max(-y, length(vec2(x, max(y - 9.0, 0.0))) - 5.2 - max(9.0 - y, 0.0) * 9.0));
  float busy = step(0.42, hash(vec2(floor(k / 7.0), step_))) * step(0.14, hash(vec2(k, step_ + 9.0))) * step(0.6, cut) * smoothstep(0.9, 0.7, along) * step(1.0, step_), edge = fwidth(run) * 0.7 + 0.15;
  float hole = smoothstep(edge, -edge, arch) * busy, frame = smoothstep(1.7 + edge, 1.7 - edge, arch) * busy - hole;
  c = mix(c, vec3(0.34, 0.32, 0.3), frame * 0.8); c *= 1.0 - 0.92 * hole;
  vec3 tint = mix(vec3(1.0, 0.56, 0.2), vec3(0.45, 0.9, 1.0), step(0.86, hash(vec2(k, step_ + 3.0))));
  more += hole * tint * (0.25 + 1.5 * smoothstep(0.0, 13.0, y) * hash(vec2(k, 5.0))) + tint * busy * (1.0 - hole) * 0.16 * exp(-max(arch, 0.0) * 0.22) * (0.4 + c);
  // the tunnel: ribs of the bore, a lamp at each rib's crown throwing light about it
  float rib = (vOn.y - 74.0) / 46.0 + 0.5, near = (fract(rib) - 0.5) * 46.0; c = mix(c, mix(vec3(0.24, 0.19, 0.16), c, 0.55) * (0.35 + 0.75 * h) * (0.82 + 0.3 * sin(vOn.y * 0.9 + 3.0 * vOn.z)), tube);
  f = tube > 0.5 ? leant(f, uTurn * (rough(vOwn * 0.5, 0.05, h)), 2.5) : f;
  more += tube * c * vec3(1.0, 0.6, 0.28) * (0.35 + 0.9 * h) * 1.0 * exp(-abs(near) * 0.09) * (0.25 + 0.75 * pow(max(abs(cos(vOn.z * 2.0 - 2.2 - 1.57)), 0.0), 4.0));
  // the heart's heat in the cracks about it
  float hot = smoothstep(0.54, 0.45, r) * inside * (1.0 - tube), crack = smoothstep(0.05, 0.0, abs(fbm(vOwn * 0.028 + 2.0) - 0.5)) + 0.6 * smoothstep(0.03, 0.0, abs(fbm(vOwn * 0.07) - 0.5));
  more += AMBER * hot * hot * crack * 0.9;
  float sun = max(dot(f, uSunWay), 0.0) * smoothstep(-0.1, 0.15, dot(normalize(vFace), uSunWay)); if (sun > 0.0) sun *= sunAt(vAt + normalize(vFace) * 2.0);
  vec3 lit = held(hazed(lightOn(c, sun, f) + c * glowOn(vAt, f) + more * 0.35, vAt));
  gl_FragColor = vec4(lit + more * 0.75, 1.0);
  ${OUT}
}`;

const ROCK = /* glsl */ `
varying vec3 vAt, vOwn, vFace; varying vec4 vLook; varying mat3 vTurn;
${PARS}
${SHADOW}
${AIR}
${ROCKS}
void main() {
  float wide = vLook.x, h, ore, hard; vec3 p = vOwn * (1.6 + wide * 0.045) + vLook.z * 7.0, f = normalize(vFace);
  vec3 dip = vTurn * rough(p, 0.06, h), c = layered(vOwn * wide + vLook.z * 300.0, 0.5 + vLook.z * 0.3 + dot(vOwn, vec3(0.3, 0.9, 0.2)) * wide / 640.0, ore, hard);
  vec3 dull = mix(vec3(0.15, 0.17, 0.22), vec3(0.44, 0.4, 0.37), smoothstep(0.5, 1.2, h)); dull = mix(dull, dull * vec3(1.35, 0.85, 0.62), step(0.62, vLook.z)); dull = mix(dull, dull * vec3(0.62, 1.05, 1.18), step(vLook.z, 0.28));
  c = mix(dull, c * (0.5 + 0.6 * h), vLook.y);
  c = mix(c, vec3(0.06, 0.4, 0.4), smoothstep(0.56, 0.72, fbm(p * 0.7 + 9.0)) * step(0.5, fract(vLook.z * 13.0)) * 0.7);
  float vein = smoothstep(0.045, 0.0, abs(fbm(p * 0.8 + 2.0) - 0.5)) * step(0.66, fract(vLook.z * 7.0)); c = mix(c, vec3(1.0, 0.55, 0.2), max(vein * 0.8, ore * vLook.y));
  f = leant(f, dip, 4.5);
  float sun = max(dot(f, uSunWay), 0.0); if (sun > 0.0) sun *= sunAt(vAt + normalize(vFace) * 1.4);
  float crack = smoothstep(0.07, 0.0, abs(fbm(p * 0.9) - 0.5)) + 0.5 * smoothstep(0.04, 0.0, abs(fbm(p * 2.1) - 0.5)); vec3 hot = vec3(1.0, 0.3, 0.05) * vLook.w * (crack * 0.9 + 0.05);
  gl_FragColor = vec4(held(hazed(lightOn(c, sun, f) + c * glowOn(vAt, f), vAt)) + hot, 1.0);
  ${OUT}
}`;
const HEART = /* glsl */ `
varying vec3 vAt, vOwn, vFace; varying vec4 vOn;
${PARS}
${SHADOW}
${AIR}
void main() {
  vec3 p = vOwn * 0.021; float a = fbm(p + 0.3 * fbm(p * 3.0)), crack = smoothstep(0.05, 0.0, abs(a - 0.5)), fine = smoothstep(0.05, 0.0, abs(fbm(p * 2.9 + 4.0) - 0.5)), heat = fbm(p * 0.8 + vec3(0.0, uTime * 0.02, 0.0));
  float k = clamp(0.05 + 0.4 * smoothstep(0.42, 0.75, heat) + crack + 0.5 * fine, 0.0, 1.6) * (0.55 + 0.45 * max(dot(normalize(vFace), normalize(cameraPosition - vAt)), 0.0));
  vec3 c = mix(vec3(0.16, 0.025, 0.01), vec3(0.72, 0.17, 0.02), smoothstep(0.1, 0.75, k)); c = mix(c, vec3(1.0, 0.52, 0.14), smoothstep(0.7, 1.6, k));
  gl_FragColor = vec4(hazed(c, vAt), 1.0);
  ${OUT}
}`;

const SET = 'varying vec3 vAt, vOwn, vFace; attribute vec4 aOn; varying vec4 vOn; void main() { vOwn = position; vOn = aOn; vAt = (modelMatrix * vec4(position, 1.0)).xyz; vFace = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }';
const MANY = /* glsl */ `
attribute vec4 aLook; varying vec3 vAt, vOwn, vFace; varying vec4 vLook; varying mat3 vTurn;
void main() { vOwn = position; vLook = aLook; vec3 s = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
  vTurn = mat3(instanceMatrix[0].xyz / s.x, instanceMatrix[1].xyz / s.y, instanceMatrix[2].xyz / s.z); vFace = normalize(vTurn * (normal / s)); vAt = (instanceMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }`;

/** A rock: a ball with `cuts` flat breaks and dents. */
function lump(r, detail, cuts) {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, v = V(), faces = Array.from({ length: cuts }, () => [V(r.range(-1, 1), r.range(-1, 1), r.range(-1, 1)).normalize(), r.range(0.5, 0.88)]), k = r.range(0, 40), deep = detail > 6 ? 1 : 0.4;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    v.multiplyScalar(0.78 + 0.5 * folds3(v.x * 1.5 + k, v.y * 1.5, v.z * 1.5) + deep * 0.14 * Math.abs(noise3(v.x * 5 + k, v.y * 5, v.z * 5) - 0.5));
    for (const [way, off] of faces) { const o = v.dot(way) - off; if (o > 0) v.addScaledVector(way, -o * 0.9); }
    p.setXYZ(i, ...v);
  }
  g.computeVertexNormals();
  return g;
}

const YELLOW = 0xd08a26, DARK = 0x30363d, PALE = 0xcfc6b2, TEAL = 0x2b747a, RUST = 0x93442a, WARM = 0xffb765, COLD = 0x9fe8ff, STEEL = 0x8d949a;

/** What stands on the steps of a half: halls, tanks, cranes, head frames and bridges, lamps along the edges. */
function workings(b, h, r) {
  const stand = (x, z, turn = null) => { const e = 6, y = faceOf(h.seed, x, z).y, n = V(-(faceOf(h.seed, x + e, z).y - y) / e * 0, 1, 0), out = turn ?? V(x, 0, z).normalize(), side = n.clone().cross(out); return b.on(h.frame.clone().multiply(new THREE.Matrix4().makeBasis(side, n, out).setPosition(x, y, z))); };
  const on = (step, a) => { let best = null; for (let k = step; k < step + 1.4; k += 0.02) { const rho = k / STEPS, x = Math.cos(a) * rho * WIDE, z = Math.sin(a) * rho * WIDE, f = faceOf(h.seed, x, z); if (f.cut > 0.9 && f.s - Math.floor(f.s) > 0.24 && f.s - Math.floor(f.s) < 0.32) best ??= [x, z]; } return best; };
  for (let step = 1; step < STEPS - 0.5; step++) for (let a = 0; a < Math.PI * 2; a += 24 / ((step + 0.7) * 80)) {
    const s = on(step, a); if (!s || (h.bore && V(s[0], faceOf(h.seed, ...s).y, s[1]).sub(h.bore.from).cross(h.bore.way).length() < BORE * 1.5)) continue;
    stand(...s);
    b.beam([0, 0, -22], [0, 7, -22], 0.35, DARK).box([0, 7.4, -22], [1.7, 0.9, 1.7], r.next() < 0.14 ? COLD : WARM, 2.6);
    const busy = noise3(Math.cos(a) * 3 + h.seed * 7, Math.sin(a) * 3, step * 0.8), what = r.next(); if (busy < 0.47) continue;
    if (what < 0.26) { // a hall against the riser
      const w = r.range(15, 21), t = r.range(9, 17), c = r.pick([PALE, PALE, RUST, TEAL]); b.box([0, t / 2, 4], [w, t, 15], c).box([0, t + 0.8, 4], [w + 1.4, 1.6, 16.4], DARK);
      for (let k = 0; k < 4; k++) for (let j = 0; j < (t > 13 ? 2 : 1); j++) if (r.next() < 0.8) b.box([(k - 1.5) * w / 4.6, t * 0.4 + j * 5.4, -3.7], [2.1, 2.5, 0.4], WARM, 1.9);
      if (r.next() < 0.5) b.beam([w * 0.3, t, 7], [w * 0.3, t + 17, 7], 1.1, RUST).box([w * 0.3, t + 18, 7], [1.3, 1.3, 1.3], 0xff5436, 3);
    } else if (what < 0.38) { for (let k = 0; k < 2; k++) b.drum([k * 11 - 5.5, 7, 5], 4.9, 14, k ? PALE : TEAL).drum([k * 11 - 5.5, 14.6, 5], 3.4, 1.5, DARK).drum([k * 11 - 5.5, 11, 5], 5.05, 1.2, RUST); } // tanks
    else if (what < 0.47) { b.truss([0, 0, 0], [0, 44, 0], 5, 7, YELLOW).truss([0, 42, 14], [0, 46, -40], 4, 8, YELLOW).beam([0, 54, 0], [0, 44, 0], 0.6, DARK).beam([0, 54, 0], [0, 47, -38], 0.25, DARK).beam([0, 45, -36], [0, 14, -36], 0.25, DARK).box([0, 12, -36], [5, 4, 5], RUST).box([0, 43, 5], [5, 5, 6], PALE).box([0, 43, 1.8], [4, 2, 0.5], WARM, 2).box([0, 55, 0], [1.3, 1.3, 1.3], 0xff5436, 3); } // a crane
    else if (what < 0.57 && step < STEPS - 2) b.truss([0, 5, 8], [0, 48, 62], 5, 9, STEEL).box([0, 50, 64], [12, 11, 12], PALE).box([0, 51, 57.6], [9, 3, 0.5], WARM, 1.9).box([0, 4, 2], [11, 9, 12], RUST); // a lift up the riser
    else if (what < 0.7) for (let k = 0; k < 5; k++) b.box([(k % 3) * 6.4 - 6, 2.4 + (k > 2 ? 4.8 : 0), 2], [5.8, 4.6, 9], r.pick([RUST, TEAL, YELLOW, PALE])); // crates
  }
}

/** The boring machine, its teeth toward +z, 340 long. */
function borer(b, r) {
  const ring = (z, w, d, c, glow = 0) => b.part(new THREE.CylinderGeometry(w, w, d, 56, 1).rotateX(Math.PI / 2).toNonIndexed(), new THREE.Matrix4().makeTranslation(0, 0, z), c, glow), at = (a, w, z) => [Math.cos(a) * w, Math.sin(a) * w, z];
  const cone = (from, to, w, c) => b.part(new THREE.ConeGeometry(w, 1, 7).toNonIndexed(), new THREE.Matrix4().compose(V(...from).lerp(V(...to), 0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(...to).sub(V(...from)).normalize()), V(1, V(...to).distanceTo(V(...from)), 1)), c);
  // the head: a dished wheel, its rim a ring of teeth, arms with cutters, a spike in the middle
  ring(150, 47, 20, STEEL); ring(137, 49.5, 5, YELLOW); ring(161, 43, 3, DARK);
  for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2; cone(at(a, 45, 156), at(a + 0.05, 51, 176), 6.2, i % 2 ? 0x59616a : STEEL); cone(at(a + 0.11, 48, 146), at(a + 0.15, 57, 155), 4.4, 0x59616a); }
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; b.beam(at(a, 6, 166), at(a, 43, 163), 3.6, YELLOW, { square: true }); for (let k = 0; k < 4; k++) cone(at(a, 12 + k * 9, 165), at(a + 0.05, 13 + k * 9, 178 - k * 1.2), 3.1, STEEL); for (let k = 0; k < 3; k++) b.ball(at(a + 0.39, 16 + k * 10, 163), 1.3, WARM, 2.2); }
  ring(166, 12, 8, RUST); cone([0, 0, 168], [0, 0, 196], 9, STEEL);
  // the shield and the body: staves, bands, ports, pipes
  ring(105, 45, 56, YELLOW); for (const z of [80, 92, 104, 116, 128]) ring(z, 46, 1.8, DARK);
  for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; b.beam(at(a, 45.4, 79), at(a, 45.4, 131), 1.5, i % 5 ? YELLOW : DARK, { square: true }); if (i % 2) b.ball(at(a, 47, 122), 1.5, WARM, 2.6); }
  ring(30, 37, 96, PALE); for (let z = -14; z <= 74; z += 11) ring(z, 38.2, 2.4, z % 2 ? RUST : DARK);
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; b.beam(at(a, 39.5, -18), at(a, 39.5, 78), i % 3 ? 1.5 : 3, i % 3 ? TEAL : RUST); for (let z = -8; z < 70; z += 22) if (r.next() < 0.75) b.box(at(a + 0.26, 37.4, z), [3, 3, 7], WARM, 1.7); }
  // four gripping arms braced on the rock
  for (const a of [0.7, 2.3, 3.9, 5.5]) for (const z of [64, -30]) { b.beam(at(a, 30, z), at(a, 70, z - 10), 4.2, STEEL).beam(at(a, 34, z - 22), at(a, 66, z - 11), 2.2, DARK); b.beam(at(a, 69, z - 24), at(a, 69, z + 5), 9, YELLOW, { square: true }); }
  // the train behind: open frames with engines, tanks, a bridge house and its boom
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; b.beam(at(a, 31, -20), at(a, 31, -150), 1.5, RUST, { square: true }); }
  for (let z = -40; z >= -150; z -= 22) { ring(z, 7, 20, DARK); for (let i = 0; i < 8; i++) b.beam(at(i / 8 * Math.PI * 2, 31, z), at((i + 1) / 8 * Math.PI * 2, 31, z), 1.5, YELLOW, { square: true }); for (const a of [0.4, 2.5, 4.6]) b.beam(at(a, 17, z), at(a, 17, z - 15), 7, r.pick([TEAL, PALE, RUST])); }
  b.box([0, 39, -92], [26, 17, 62], PALE).box([0, 48.6, -92], [29, 2.2, 66], DARK).box([0, 54, -76], [17, 9, 24], RUST).box([0, 55, -63.6], [14, 4, 0.5], WARM, 2.2);
  for (let k = 0; k < 7; k++) for (const s of [-1, 1]) b.box([s * 13.3, 41, -118 + k * 8.6], [0.5, 4, 4.4], WARM, 1.8);
  b.truss([0, 30, -130], [0, 74, -212], 9, 9, YELLOW).truss([0, -20, -150], [0, -26, -260], 12, 8, RUST).box([0, 76, -214], [11, 8, 11], DARK).ball([0, 84, -214], 1.8, 0xff5436, 3);
  for (let k = 1; k < 7; k++) b.ball([0, -17 - k, -150 - k * 17], 1.4, WARM, 2.4);
}

/** Everything under one group: `object`, `update(time, camera)`; `bake(renderer)` once before. */
export function createBelt() {
  const r = createRng(9).fork('draft belt'), object = new THREE.Group(), uTime = { value: 0 };
  const ball = new THREE.SphereGeometry(1000, 48, 24), sky = createCubeBake(ball, { vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: SKY, uniforms: { uNoise, uSunWay: { value: SUN }, uSky: { value: null }, uTime } }, null, { face: 2048, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const sun = sunPicture(SUN, MIDDLE, 1350), uniforms = { uNoise, uSky: { value: sky.texture }, uSunWay: { value: SUN }, uTime, ...sun.uniforms }, casts = [];
  const add = (mesh, cast = true) => { mesh.frustumCulled = false; object.add(mesh); if (cast) casts.push(mesh); return mesh; };
  const dome = new THREE.Mesh(ball, new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms, vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0)).xyww; }', fragmentShader: `varying vec3 vDir; ${PARS}\n${SHADOW}\n${AIR}\nvoid main() { gl_FragColor = vec4(dusty(textureLod(uSky, vDir, 0.0).rgb, cameraPosition + normalize(vDir) * 9000.0), 1.0); ${OUT} }` }));
  dome.renderOrder = 100; add(dome, false);
  const works = builder();
  for (const h of [LEFT, RIGHT]) {
    const turn = new THREE.Matrix3().setFromMatrix4(h.frame), paint = new THREE.ShaderMaterial({ uniforms: { ...uniforms, uTurn: { value: turn } }, vertexShader: SET, fragmentShader: HALF(h.bore) });
    for (const g of h.bore ? [half(h), tunnel(h)] : [half(h)]) add(new THREE.Mesh(g, paint)).applyMatrix4(h.frame);
    const core = rolled(60, 90, (row, a, v) => { const t = row * Math.PI; v.set(Math.sin(t) * Math.cos(a), -Math.cos(t), Math.sin(t) * Math.sin(a)); v.multiplyScalar(h.heart * (0.8 + 0.4 * folds3(v.x * 2, v.y * 2, v.z * 2 + h.seed))); return [0, 0, 0, 0]; });
    add(new THREE.Mesh(core, new THREE.ShaderMaterial({ uniforms, vertexShader: SET, fragmentShader: HEART })), false).position.copy(h.core);
    workings(works, h, r);
  }
  // collars at the tunnel's mouth and ribs within; the bridge that joined the halves, snapped
  const { from, way } = LEFT.bore, x = V(0, 0, 1).cross(way).normalize(), y = way.clone().cross(x), ribs = (s) => LEFT.frame.clone().multiply(new THREE.Matrix4().makeBasis(x.clone().negate(), y.clone().negate(), way).setPosition(from.clone().addScaledVector(way, s)));
  const deepest = (s) => from.clone().addScaledVector(way, s).length() < WIDE * 0.9;
  for (let s = 74; deepest(s); s -= 46) {
    works.on(ribs(s));
    for (let i = 0; i < 32; i++) { const at = (k, w) => [Math.cos(k / 32 * Math.PI * 2) * w, Math.sin(k / 32 * Math.PI * 2) * w, 0]; works.beam(at(i, BORE - 4), at(i + 1, BORE - 4), 4, i % 8 ? 0x4b535b : YELLOW, { square: true }); if (i % 8 === 3) works.box(at(i + 0.5, BORE - 8), [2, 2, 5], WARM, 1.9); }
    works.beam([-34, -BORE + 15, 23], [34, -BORE + 15, 23], 3, RUST, { square: true }); // sleepers, rails and the lines along the walls
    for (const x of [-11, 11]) works.beam([x, -BORE + 18, 0], [x, -BORE + 18, 46], 2, STEEL, { square: true });
    for (const [a, w, c] of [[0.35, 3, TEAL], [0.45, 2, RUST], [2.75, 2.4, STEEL], [2.84, 1.6, YELLOW]]) works.beam([Math.cos(a) * (BORE - 7), Math.sin(a) * (BORE - 7), 0], [Math.cos(a) * (BORE - 7), Math.sin(a) * (BORE - 7), 46], w, c);
  }
  works.on(new THREE.Matrix4().compose(BORER, new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), BORER_WAY), V(1, 1, 1)));
  borer(works, r);
  add(works.mesh(builtPaint(AIR, uniforms, [0.5, 0.42, 0.34], { lamps: 'vec3 lampOn(vec3 at, vec3 f) { return glowOn(at, f); }' })));

  const paint = new THREE.ShaderMaterial({ uniforms, vertexShader: MANY, fragmentShader: ROCK });
  const stand = (geometry, list, cast = true) => {
    const mesh = new THREE.InstancedMesh(geometry, paint, list.length), look = new Float32Array(list.length * 4), m = new THREE.Matrix4(), q = new THREE.Quaternion();
    list.forEach(({ at, size, turn, layers = 0, hot = 0, kind = r.next() }, i) => { m.compose(at, q.setFromEuler(new THREE.Euler(...turn)), size); mesh.setMatrixAt(i, m); look.set([Math.max(size.x, size.y), layers, kind, hot], i * 4); });
    geometry.setAttribute('aLook', new THREE.InstancedBufferAttribute(look, 4));
    return add(mesh, cast);
  };
  const shape = (s) => ({ size: V(s * r.range(0.8, 1.35), s * r.range(0.6, 0.95), s * r.range(0.8, 1.2)), turn: [r.range(-3, 3), r.range(-3, 3), r.range(-3, 3)] });
  // the rock the machine is fast in, and the moon's pieces strung out from heart to heart
  const held = new THREE.Vector3().copy(BORER_WAY).multiplyScalar(14).add(BORER);
  stand(lump(r, 46, 12), [{ at: held, size: V(128, 104, 74), turn: [0.15, Math.atan2(BORER_WAY.x, BORER_WAY.z), 0.3], layers: 1, kind: 0.31 }]);
  const string = (n, size, spread) => Array.from({ length: n }, () => {
    for (let i = 0; i < 60; i++) {
      const t = r.range(0.12, 0.88), at = LEFT.core.clone().lerp(RIGHT.core, t).add(V(r.range(-1, 1), r.range(-1, 1), r.range(-1, 1)).multiplyScalar(spread * (0.5 + r.next()))), s = size();
      at.y += 90 * Math.sin(t * 9) - 30;
      if (at.distanceTo(BORER) < 190 + s || Math.hypot(at.x - 20, at.y + 20) < 60 + s || at.clone().applyMatrix4(LEFT.back).sub(from).cross(way).length() < 75 + s) continue;
      return { at, ...shape(s), layers: 1, hot: s > 5 && at.distanceTo(t > 0.5 ? RIGHT.core : LEFT.core) < 330 && r.next() < 0.45 ? 1 : 0 };
    }
    return { at: V(0, -3000, 0), ...shape(1) };
  });
  for (let k = 0; k < 2; k++) { stand(lump(r, 20, 9), string(9, () => r.range(22, 62), 260)); stand(lump(r, 5, 8), string(170, () => 3 + 15 * r.next() ** 2.4, 240)); stand(lump(r, 1, 5), string(1300, () => 0.7 + 3 * r.next() ** 3, 270)); }
  // the belt: streams with clean lanes between them, bent round the moon
  const pole = V(-0.34, 1, 0.12).normalize(), out = V(0.5, 0.2, 0.85).projectOnPlane(pole).normalize(), run = pole.clone().cross(out);
  const stream = (o) => ease(0.1, 0.75, Math.sin(o * 0.0052 + 0.7) + 0.35 * Math.sin(o * 0.0137 + 2));
  const belt = (n, reach, thick, size, clear = 0) => Array.from({ length: n }, () => {
    const s = size();
    for (let i = 0; i < 80; i++) {
      const o = r.range(-reach, reach), a = r.range(-reach, reach), at = V(0, -150, 0).addScaledVector(out, o).addScaledVector(run, a).addScaledVector(pole, (r.next() + r.next() + r.next() - 1.5) * thick + 60 * Math.sin(a * 0.0016));
      if (r.next() > stream(o + 120 * Math.sin(a * 0.0013)) || [LEFT, RIGHT].some((h) => at.distanceTo(h.at) < WIDE * 1.08 + s) || at.distanceTo(MIDDLE) < 560 + s) continue;
      if (at.z > -300 && at.distanceTo(V(0, 60, 760)) < 170 + s * 4 + clear) continue;
      if (at.z > -200 && at.z < 760 && Math.abs(at.x) < 200 + (760 - at.z) * 0.55 && at.y > -250 - (760 - at.z) * 0.1) continue;
      return { at, ...shape(s) };
    }
    return { at: V(0, -5000, 0), ...shape(1) };
  });
  for (let k = 0; k < 3; k++) { stand(lump(r, 15, 9), belt(34, 2100, 420, () => r.range(30, 125))); stand(lump(r, 3, 8), belt(620, 2400, 300, () => 6 + 20 * r.next() ** 3)); stand(lump(r, k ? 0 : 1, 5), belt(4600, 2600, 260, () => 1 + 5 * r.next() ** 4), false); }
  return { object, sun: SUN, bake(renderer) { sky.bake(renderer); sun.draw(renderer, casts); }, update(time) { uTime.value = time; } };
}
