// Communion's sky (sim/starwakecommunion.js; the boss design, "Communion"): the Bloom from within, and its eyes, which were
// the stars. Its folds go up and over you in great arches round the one great eye; they are dear, so they are worked out once, into a
// cube map, in tiles as the sector loads, and one shader lights them, breathes, tears them and lets the light eat them. It
// lies over the true sky, near enough to hide whatever stands far off, and is a draw only while there is something of it.
// (small lights stand in rows in it: a third.) The eyes are one draw, at their places from the sector's start: until the sky opens each is a star among the others.
import * as THREE from 'three';
import { createRng } from '../core/rng.js';
import { COMMUNION, HEART, REACH, STRIP } from '../sim/starwakecommunion.js';
import { NOISE_GLSL } from './glsl.js';
import { drawOnce } from './skybake.js';

const FACE = 2048, CUT = [2, 4];          // the folds' map: a face's side in pixels, drawn in so many tiles each way…
const FAR = 1250, EYES_AT = 1235, NEAR = 0.2;    // how far off the wall and the eyes are drawn: past any ship, before anything far; the wall so much nearer when it is but light
const EYES = 1800, ROWS = 26;
const OUT = Object.freeze({ blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, premultipliedAlpha: true }); // laid over what is there by its own alpha, its light already in it

const E = new THREE.Vector3().fromArray(HEART), EX = new THREE.Vector3(-E.z, 0, E.x).normalize(), EY = new THREE.Vector3().crossVectors(EX, E).negate();
const vec = (v) => `vec3(${v.toArray().map((x) => x.toFixed(6)).join(', ')})`;
const smooth = (x) => { const u = Math.min(1, Math.max(0, x)); return u * u * (3 - 2 * u); };

/** One tile of the folds' map: across and down them (the slope, in the two ways along the sky), how high, and how ragged a tear is there. */
const FOLDS = /* glsl */ `
varying vec2 vUv;
uniform int uFace;
uniform float uSide;
${NOISE_GLSL}
const vec3 E = ${vec(E)}, EX = ${vec(EX)}, EY = ${vec(EY)};
vec3 wayOf(vec2 p) {
  if (uFace == 0) return vec3(1.0, -p.y, -p.x);
  if (uFace == 1) return vec3(-1.0, -p.y, p.x);
  if (uFace == 2) return vec3(p.x, 1.0, p.y);
  if (uFace == 3) return vec3(p.x, -1.0, -p.y);
  return uFace == 4 ? vec3(p.x, -p.y, 1.0) : vec3(-p.x, -p.y, -1.0);
}
// Round the great eye: how far from it, and which way.
vec2 roundIt(vec3 d) {
  vec3 w = d + 0.09 * vec3(snoise(d * 1.4), snoise(d * 1.4 + 11.0), snoise(d * 1.4 + 23.0)) + 0.025 * vec3(snoise(d * 4.0 + 5.0), snoise(d * 4.0 + 17.0), 0.0);
  w = normalize(w);
  return vec2(acos(clamp(dot(w, E), -1.0, 1.0)), atan(dot(w, EY), dot(w, EX)));
}
float lobe(float x) { return pow(max(0.00001, abs(sin(x))), 0.62); }
// Great arches round the eye that go up and over you, thinner folds across them, and skin.
float high(vec3 d) {
  vec2 q = roundIt(d);
  float a = lobe(q.x * 6.8), across = lobe(q.y * 9.0 + 1.6 * snoise(d * 1.8 + 3.0) + q.x * 2.0);
  return a * 1.01 + 0.33 * across * smoothstep(0.25, 0.8, q.x) * a + 0.10 * snoise(vec3(q.x * 26.0, 2.6 * cos(q.y), 2.6 * sin(q.y))) * a + 0.022 * fbm(d * 24.0, 2);
}
void main() {
  vec3 d = normalize(wayOf(gl_FragCoord.xy / uSide * 2.0 - 1.0));
  vec3 t1 = normalize(cross(d, vec3(0.03, 1.0, 0.02))), t2 = cross(d, t1);
  float e = 0.0016, h = high(d);
  vec2 slope = clamp(vec2(high(normalize(d + t1 * e)) - high(normalize(d - t1 * e)), high(normalize(d + t2 * e)) - high(normalize(d - t2 * e))) / e * 0.08, -2.2, 2.2); // (across a crease, not down it)
  float jag = snoise(d * 4.0) * 0.55 + snoise(d * vec3(8.0, 15.0, 8.0)) * 0.32 + snoise(d * 34.0) * 0.07;
  gl_FragColor = vec4(slope / (1.0 + abs(slope)) * 0.5 + 0.5, h * 0.7, jag * 0.5 + 0.5);
}`;

/** What the wall and the eyes are cut by: over 0 it is torn away here (each strip: its axis, how far off it, how far open). Its ragged edge is the folds' map's. */
const TORN = /* glsl */ `
${NOISE_GLSL}
uniform samplerCube uFolds;
uniform vec4 uStrip[2];
uniform vec2 uOpen;
float strip(vec3 d, vec4 s, float k) {
  const float WIDE = ${STRIP.wide.toFixed(3)};
  float across = dot(d, s.xyz) - s.w;
  if (k <= 0.0 || abs(across) > WIDE * 2.1) return -1.0;
  float jag = textureCube(uFolds, d).w * 2.0 - 1.0, strand = 0.0;
  if (k < 1.0) { // its last strands, stretching and snapping
    vec3 u = normalize(cross(s.xyz, vec3(0.3, 0.1, 1.0))), v = cross(s.xyz, u);
    strand = smoothstep(0.72 + 0.26 * k, 1.0, 1.0 - abs(snoise(vec3(atan(dot(d, v), dot(d, u)) * 11.0 + across * 2.5, across * 2.2, s.w * 30.0)))) * smoothstep(1.0, 0.8, k);
  }
  return WIDE * k * (1.0 + 0.5 * jag) - abs(across + 0.12 * jag) - 0.02 * (1.0 - k) - strand * WIDE * 1.6;
}
float torn(vec3 d) { return max(strip(d, uStrip[0], uOpen.x), strip(d, uStrip[1], uOpen.y)); }`;

const COLOURS = '#include <tonemapping_fragment>\n#include <colorspace_fragment>';
const wallMaterial = (uniforms) => new THREE.ShaderMaterial({
  ...OUT, uniforms, transparent: true, side: THREE.BackSide, depthWrite: true,
  vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */ `
uniform float uShown, uAir, uGreat, uMist, uBright, uEaten, uTime;
uniform vec3 uToward;
uniform sampler2D uSkin;
varying vec3 vD;
const vec3 E = ${vec(E)};
${TORN}
void main() {
  vec3 d = normalize(vD);
  float near = max(0.0, dot(d, uToward)), s = torn(d);
  vec3 lit = uMist > 0.0 ? mix(vec3(0.34, 0.215, 0.125), vec3(0.71, 0.565, 0.375), pow(max(0.0, near), 9.0)) * uMist * uBright * (0.35 + 0.65 * pow(max(0.0, near), 5.0)) * (1.0 + 0.09 * (sin(d.x * 4.1 + 2.0 * sin(d.y * 3.3 + uTime * 0.1)) + sin(d.z * 4.7 + 1.7 * sin(d.x * 3.1)))) : vec3(0.0);
  float left = 0.0;
  vec3 c = vec3(0.0);
  if (s <= 0.0 && uShown > 0.0 && uEaten < 1.0) {
    vec4 b = textureCube(uFolds, d);
    vec2 slope = b.xy * 2.0 - 1.0;
    slope = slope / (1.0 - min(abs(slope), 0.96)) * (0.94 + 0.12 * uAir); // it breathes: its folds stand higher
    float flat_ = smoothstep(0.55, 0.75, abs(d.z)); // its skin, finer than the map: laid on from before, and from aside
    slope += (mix(texture2D(uSkin, d.zy * 6.0).xy, texture2D(uSkin, d.xy * 6.0).xy, flat_) - 0.5) * 0.34 * smoothstep(0.25, 0.7, b.z / 0.7);
    vec3 t1 = normalize(cross(d, vec3(0.03, 1.0, 0.02))), t2 = cross(d, t1), n = normalize(-d - t1 * slope.x - t2 * slope.y);
    float deep = smoothstep(0.15, 1.05, b.z / 0.7), off = acos(clamp(dot(d, E), -1.0, 1.0));
    float key = max(0.0, dot(n, normalize(vec3(-0.45, 0.8, 0.5)))), from = max(0.0, dot(n, normalize(E * 0.9 - d * 0.35))), rim = 1.0 - max(0.0, dot(n, -d));
    float gloss = pow(max(0.0, dot(reflect(d, n), normalize(vec3(-0.3, 0.75, 0.55)))), 14.0);
    c = mix(vec3(0.010, 0.004, 0.015), vec3(0.070, 0.026, 0.068), deep) * (0.09 + 0.85 * key * key + 0.34 * rim * rim) + vec3(0.085, 0.055, 0.070) * gloss * deep;
    c += vec3(0.07, 0.045, 0.018) * from * from * deep * (0.10 + 0.7 * uGreat) * exp(-off * 1.3); // the great eye's own light on them
    c += vec3(0.034, 0.006, 0.013) * (1.0 - deep) * (0.3 + 0.7 * uAir); // warm in its creases, more as it breathes in
    float some = sin(d.x * 1.9 + 1.3 * sin(d.y * 2.3 + 1.0)) + sin(d.y * 2.1 + 1.6 * sin(d.z * 1.7 + 4.0)); // lighter here, darker there
    c = c * (0.80 + 0.12 * some + 0.12 * uAir) * uShown;
    if (s > -0.9) c += vec3(0.62, 0.20, 0.22) * (exp(s * 200.0) * 0.55 + exp(s * 24.0) * 0.12); // raw along its torn edge
    left = min(1.0, uShown * 3.0) * (1.0 - smoothstep(-0.25, 0.25, uEaten * 1.5 - 0.25 - 0.75 * deep)); // the light eats it from its creases out
  }
  gl_FragColor = vec4(c * left + lit, 1.0);
  ${COLOURS}
  gl_FragColor.a = max(left, uMist); // at its height the light hides what is behind it: the real sky comes back through it as it thins
}` });

/** Its times, by the vision's own seconds: the folds come up from black; the eyes open in a wave, over so long; the great one, last. */
const SHOWS = [2.8, 5.8], WAVE = [3.6, 3.6], GREAT = [8.6, 4.4], BREATH = 6;
const eyesMaterial = (uniforms) => new THREE.ShaderMaterial({
  ...OUT, uniforms, transparent: true, side: THREE.DoubleSide, depthWrite: false,
  vertexShader: /* glsl */ `
attribute vec4 aPlace; // where, and how far it reaches (radians)
attribute vec3 aEast;  // the way its slit runs
attribute vec4 aOwn;   // its number, when in the wave it opens, how far it opens, whether it is the great one
attribute vec4 aHow;   // four more numbers of its own
uniform float uV, uCalled, uAir, uPixel, uFleshy, uK;
uniform vec2 uYou;
uniform vec3 uWink; // which of them is a hint of what they are: how far it has grown, how far shut
varying vec2 vP, vLook, vWink;
varying float vPx, vStar, vOpen;
varying vec3 vD;
flat varying vec4 vOwn;
float ease(float x) { x = clamp(x, 0.0, 1.0); return x * x * (3.0 - 2.0 * x); }
float shuts(float u) { return u <= 0.0 || u >= 1.0 ? 0.0 : pow(max(0.0, sin(3.14159 * u)), 0.6); }
void main() {
  float own = aOwn.x, great = aOwn.w, opens = great > 0.5 ? ${GREAT[0].toFixed(2)} : ${WAVE[0].toFixed(2)} + ${WAVE[1].toFixed(2)} * aOwn.y, lasts = great > 0.5 ? ${GREAT[1].toFixed(2)} : 1.1 + 1.3 * aHow.x + aPlace.w * 14.0;
  float open = ease((uV - opens) / lasts) * aOwn.z;
  if (great < 0.5) open *= 1.0 - shuts((mod(uV - opens - lasts, 9.0 + 14.0 * own) - 5.0 * own - 2.0) / 0.7) * step(opens + lasts, uV);
  // It looks elsewhere first, then, a little late, at you; called, every one of them turns to you wide open, the greatest last.
  float turned = ease((uV - opens - lasts * 0.45 - 0.7 * aHow.y) / (great > 0.5 ? 2.2 : 1.3)), come = great > 0.5 ? ease((uCalled - 0.75) / 0.9) : ease((uCalled - 0.3 * aHow.z) / 0.55), a = aHow.w * 6.2832;
  vec2 aside = great > 0.5 ? vec2(-0.3, -0.1) : vec2(cos(a) * 0.34, sin(a) * 0.14), to = uYou + (1.0 - great) * vec2(0.16 * (aHow.x - 0.5), 0.10 * (aHow.y - 0.5));
  vLook = (1.0 - come) * mix(aside, to, turned);
  vOpen = open = mix(open, great > 0.5 ? 0.95 : 1.0, come);
  vStar = (1.0 - great) * (1.0 - shuts((uV - 1.0 - 2.6 * aHow.z) / 0.7) * step(aHow.x, 0.35)); // (the great one's slit has none: it is found last)
  vec3 d = aPlace.xyz, north = cross(aEast, d);
  float stray = 0.022 * ease(uV / 3.0) * (1.0 - ease((uV - 2.6) / 3.4)); // the stars go out of step, each by itself
  float wide = max(aPlace.w, 0.0062) * (1.0 + 0.02 * uAir), reach = uFleshy > 0.0 ? max(wide * (1.02 + 0.23 * great), 5.0 * uPixel) : min(wide * 1.25, 9.0 * uPixel);
  vP = position.xy * reach / wide;
  vPx = uPixel / wide;
  vOwn = vec4(own, aHow.x, aPlace.w, great);
  vWink = gl_InstanceID == int(uWink.x) ? uWink.yz : vec2(0.0);
  vD = d + (aEast * position.x + north * position.y) * reach + aEast * sin(uV * (0.5 + own) + own * 40.0) * stray + north * cos(uV * (0.4 + 0.8 * own) + own * 70.0) * stray;
  gl_Position = (uFleshy <= 0.0 && great > 0.5) || uK <= 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * modelViewMatrix * vec4(normalize(vD) * ${EYES_AT.toFixed(1)}, 1.0);
}`,
  fragmentShader: /* glsl */ `
uniform float uFleshy, uShown, uAir, uBeam, uEaten, uV, uK;
varying vec2 vP, vLook, vWink;
varying float vPx, vStar, vOpen;
varying vec3 vD;
flat varying vec4 vOwn;
${TORN}
void main() {
  vec2 p = vP;
  float own = vOwn.x, great = vOwn.w, open = vOpen, px = vPx, fleshy = uFleshy > 0.0 && torn(normalize(vD)) <= 0.0 ? uFleshy : 0.0;
  if (great > 0.5) { p.y += 0.075 * snoise(vec3(p.x * 1.5, 0.4, 7.0)) + 0.018 * snoise(vec3(p * 5.0, 3.0)) + 0.09 * p.x; p.x += 0.09 * (1.0 - p.x * p.x); }
  bool fine = px < 0.06; // large enough on the screen for its grain to be seen
  vec4 c = vec4(0.0);
  float r = length(p * vec2(1.0, 1.25));
  if (fleshy > 0.0 && r < 1.0) {
    float ax = min(1.0, abs(p.x)), arch = pow(max(0.0, 1.0 - pow(max(0.0, ax), 2.1)), 0.9), seam = -0.03 * arch, some = smoothstep(0.0, 0.12, open);
    float up = (0.07 + 0.55 * open) * arch - 0.07 - great * 0.05 * open * abs(sin(p.x * 7.0 + 1.0)) * arch, low = -(0.42 * open) * arch - 0.042 * arch;
    up = mix(seam, up, some);
    low = mix(seam, low, some);
    float hole = min(up - p.y, p.y - low), into = smoothstep(0.0, max(px * 1.2, 0.006), hole) * step(ax, 0.995) * smoothstep(0.0, 0.03, open);
    vec3 lid = vec3(0.0), eye = vec3(0.0);
    float glows = 1.0; // (in its own light, only what shines of it is left)
    if (into < 1.0) { // the lids: folds that follow the slit, pale along their lips
      float off = p.y > (up + low) * 0.5 ? p.y - up : low - p.y, folds = abs(sin(sqrt(max(off, 0.0)) * 13.0 + own * 3.0)), dome = sqrt(max(0.0, 1.0 - r * r * 0.8));
      float light = (0.35 + 0.65 * smoothstep(-0.7, 0.9, p.y * 0.8 + dome * 0.6 - 0.35 * folds)) * (0.55 + 0.45 * folds);
      lid = mix(vec3(0.010, 0.004, 0.014), vec3(0.075, 0.029, 0.066), light * light) * (fine ? 0.9 + 0.15 * snoise(vec3(p * 4.0, own * 40.0)) : 0.9);
      lid = mix(lid, vec3(0.17, 0.115, 0.115) * (0.4 + 0.6 * light), smoothstep(mix(0.06, 0.016, great), 0.0, abs(off - mix(0.03, 0.010, great))) * mix(0.7, 0.5, great));
      if (great > 0.5) {
        float w = off * 34.0 + 2.2 * snoise(vec3(p * 2.2, 3.0)) + 0.6 * snoise(vec3(p * 9.0, 5.0));
        lid = mix(lid, mix(vec3(0.006, 0.002, 0.009), vec3(0.080, 0.034, 0.072), pow(max(0.0001, abs(sin(w))), 0.7) * light) * 1.1, smoothstep(0.05, 0.12, off));
      }
      lid *= 0.35 + 0.65 * smoothstep(0.0, 0.06, off + (1.0 - into) * 0.02);
    }
    if (into > 0.0) { // the eye: black and wet, the Bloom's green round a heart of gold
      vec2 g = p - vLook;
      float q = length(g) / mix(mix(0.36, 0.70, fract(own * 13.0)), 0.80, great), fib = 0.0, thin = 0.0;
      if (fine) { vec2 way = g / max(length(g), 1e-4); fib = snoise(vec3(way * 6.0, q * 1.2 + own * 30.0)); thin = snoise(vec3(way * 19.0, q * 2.0 + own * 9.0)); }
      glows = mix(1.0, smoothstep(1.2, 0.55, q), uBeam);
      vec3 wet = vec3(0.010, 0.006, 0.014) + vec3(0.05, 0.014, 0.03) * smoothstep(0.3, 1.0, ax);
      float iris = smoothstep(1.0, mix(0.90, 0.55, great), q), heart = smoothstep(0.36, 0.20, q + 0.03 * fib) * mix(1.0, 0.25, step(0.72, fract(own * 5.0))), ring = smoothstep(0.30, 0.42, q + 0.05 * thin);
      vec3 green = mix(vec3(0.115, 0.215, 0.030), vec3(0.012, 0.060, 0.022), smoothstep(0.32, 0.9, q)) * (0.55 + 0.42 * fib + 0.42 * thin) * (0.8 + 0.2 * uAir), gold;
      if (great > 0.5) { // its heart is a well of small lights, thousands: everybody it took in
        ring = max(smoothstep(0.16, 0.40, q + 0.03 * thin), 0.1);
        green += vec3(0.26, 0.19, 0.03) * smoothstep(0.66, 0.34, q) * ring * (0.55 + 0.6 * thin);
        green *= (0.55 + 0.45 * smoothstep(0.75, 0.3, q)) * smoothstep(0.34, 0.62, q) * 0.62;
        heart = smoothstep(0.44, 0.33, q + 0.05 * fib);
        vec2 k = g * 54.0, i = floor(k), f = fract(k) - 0.5;
        float who = fract(sin(dot(i, vec2(12.9898, 78.233))) * 43758.5453);
        f += 0.62 * (vec2(who, fract(who * 57.0)) - 0.5);
        gold = vec3(0.050, 0.020, 0.006) * smoothstep(0.4, 0.0, q) + vec3(1.0, 0.56, 0.18) * exp(-dot(f, f) * 60.0) * step(q * 2.2 - 0.05, who) * (0.25 + 1.3 * fract(who * 91.0)) * (0.8 + 0.2 * sin(uV * 0.8 + who * 40.0));
      } else {
        green += vec3(0.26, 0.19, 0.03) * smoothstep(0.66, 0.34, q) * ring * (0.55 + 0.6 * thin);
        green *= mix(0.35, 1.15, fract(own * 23.0));
        green = mix(green, green.grr * vec3(0.9, 0.8, 0.5), 0.55 * step(0.8, fract(own * 31.0)));
        gold = vec3(0.95, 0.52, 0.14) * (0.65 + 0.35 * smoothstep(0.3, 0.0, q)) * (0.85 + 0.15 * uAir);
      }
      eye = vec3(0.012, 0.006, 0.012) * great + mix(wet, mix(green * ring, gold, heart), iris) * mix(0.25, 1.0, smoothstep(0.0, 0.24, up - p.y)) * mix(0.5, 1.0, smoothstep(0.0, 0.08, p.y - low));
      eye += (vec3(0.07, 0.13, 0.02) * iris + vec3(1.0, 0.68, 0.30) * smoothstep(0.6, 0.0, q)) * uBeam * mix(0.8, 0.5, great);
    }
    float body = great > 0.5 ? smoothstep(1.0, 0.42, r) : smoothstep(0.98, 0.5, length(p * vec2(1.0, mix(2.6, 1.25, open)))) * smoothstep(1.0, 0.8, r);
    body *= 1.0 - smoothstep(0.0, 0.4, uEaten); // the light eats its lids first
    c.a = mix(body, glows, into) * smoothstep(0.1, 0.75, fleshy);
    c.rgb = mix(lid * (0.85 + 0.15 * uAir), eye, into) * mix(smoothstep(0.0, 1.0, fleshy), 1.0, into) * c.a;
  }
  // The star it was: a glint on the wet slit, and then on the eye itself.
  if (vStar > 0.0) {
    float slit = smoothstep(0.1, 0.7, fleshy) * (1.0 - open);
    vec2 w = (p - vec2((own - 0.5) * 0.5, mix(-0.02, 0.17, open)) * smoothstep(0.0, 0.1, uFleshy)) / px;
    w.x /= 1.0 + slit * 2.6;
    w /= vec2(1.0 + 1.7 * vWink.x, (1.0 + 0.9 * vWink.x) * max(0.02, 1.0 - vWink.y)); // a hint: it swells, and shuts to a line, and to nothing
    float star = exp(-dot(w, w) / mix(0.9, 2.6, smoothstep(0.006, 0.03, vOwn.z))) * vStar * mix(1.0, 0.32, slit) * mix(1.0, 0.30, open * (1.0 - uEaten)); // (whole again as the light goes)
    c.rgb += mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.93, 0.85), fleshy) * star * mix(mix(0.2, 1.3, pow(max(0.0, fract(own * 7.0)), 1.6)), 1.5 * (1.0 - smoothstep(0.85, 1.0, vWink.y)), vWink.x);
  }
  if (c.a <= 0.0 && max(c.r, c.b) < 0.002) discard;
  float a = c.a;
  gl_FragColor = vec4(c.rgb * uK, 1.0);
  ${COLOURS}
  gl_FragColor.a = a * uK;
}` });

/** Where the eyes lie, none over another, thick in some places and thin in others, the great one alone in its own: `{ d, r, east, own, order, far }`. */
function layEyes() {
  const rng = createRng(77).fork('the eyes'), eyes = [{ d: E.clone(), r: REACH, east: EX.clone(), order: 0, far: 0.72 }], cells = new Map(), first = new THREE.Vector3(0.25, -0.35, -1).normalize();
  const size = (i) => (i < 12 ? rng.range(0.07, 0.125) : i < 90 ? 0.03 + 0.035 * rng.next() ** 1.5 : i < 1000 ? 0.013 + 0.015 * rng.next() ** 1.6 : rng.range(0.0055, 0.012));
  const shoal = ({ x, y, z }) => Math.min(1, Math.max(0, 0.5 + 0.31 * (Math.sin(x * 5.1 + 2.2 * Math.sin(y * 4.3)) + Math.sin(y * 6.1 + 1.9 * Math.sin(z * 3.7)) + Math.sin(z * 5.3 + 2.1 * Math.sin(x * 4.9)))));
  const cell = (v) => Math.floor(v / 0.26), north = new THREE.Vector3();
  for (let tries = 0; tries < 20000 && eyes.length < EYES; tries++) {
    const y = rng.range(-1, 1), a = rng.range(0, 2 * Math.PI), q = Math.sqrt(1 - y * y), d = new THREE.Vector3(Math.cos(a) * q, y, Math.sin(a) * q), r = size(eyes.length - 1);
    if (d.angleTo(E) < REACH * 1.12 + r || (r < 0.03 && rng.next() > 0.25 + 1.1 * shoal(d))) continue;
    const [cx, cy, cz] = [cell(d.x), cell(d.y), cell(d.z)];
    let free = true;
    for (let k = 0; free && k < 27; k++) free = !(cells.get(`${cx + (k % 3) - 1},${cy + (Math.floor(k / 3) % 3) - 1},${cz + Math.floor(k / 9) - 1}`) ?? []).some((o) => o.d.distanceTo(d) < (o.r + r) * 0.98);
    if (!free) continue;
    // Its slit runs as the folds do, across the way to the great eye, a little off it.
    const east = new THREE.Vector3().crossVectors(E, d).normalize();
    north.crossVectors(east, d);
    if (north.y < 0) east.negate();
    east.applyAxisAngle(d, rng.range(-0.25, 0.25));
    const key = `${cx},${cy},${cz}`, eye = { d, r, east, order: Math.min(1, (1 - d.dot(first)) / 1.5) * 0.75 + 0.25 * rng.next(), far: r < 0.05 && rng.chance(0.16) ? 0 : rng.range(0.28, 1) };
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(eye);
    eyes.push(eye);
  }
  return eyes.map((e, i) => ({ ...e, own: i === 0 ? 0.5 : rng.next(), how: [rng.next(), rng.next(), rng.next(), rng.next()] }));
}
/** The small lights in the walls, as in the great eye's heart: rows of them like a ship's windows, some dark, each row bending as the folds do. Every light's way, and a number of its own. */
function layRows() {
  const rng = createRng(83).fork('the small lights'), way = [], own = [], at = new THREE.Vector3(), east = new THREE.Vector3(), north = new THREE.Vector3(), p = new THREE.Vector3(), eyes = eyesNow().slice(1, 90), taken = [];
  for (let tries = 0; tries < 400 && taken.length < ROWS; tries++) {
    const y = rng.range(-0.8, 0.8), a = rng.range(0, 2 * Math.PI), q = Math.sqrt(1 - y * y);
    at.set(Math.cos(a) * q, y, Math.sin(a) * q);
    if (at.angleTo(E) < REACH * 1.9 || taken.some((o) => o.angleTo(at) < 0.5)) continue;
    taken.push(at.clone());
    north.crossVectors(E, at).normalize().applyAxisAngle(at, rng.range(-0.3, 0.3)); // (they run out from the great eye, down the folds)
    east.crossVectors(north, at);
    const lines = rng.int(2, 5), long = rng.int(14, 34), gap = rng.range(0.0085, 0.012), bend = rng.range(-1.2, 1.2);
    for (let j = 0; j < lines; j++) for (let i = 0; i < long; i++) {
      if (rng.chance(0.3)) continue;
      const u = (i - long / 2) * gap;
      p.copy(at).addScaledVector(east, u).addScaledVector(north, (j - lines / 2) * gap * 2.1 + bend * u * u).normalize();
      if (eyes.some((o) => o.d.distanceTo(p) < o.r * 1.1)) continue;
      way.push(...p.toArray());
      own.push(rng.next());
    }
  }
  return { way, own };
}
const rowsMaterial = (uniforms) => new THREE.ShaderMaterial({
  uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */ `
attribute float aOwn;
uniform float uShown, uV, uEaten, uDot;
uniform vec4 uStrip[2];
uniform vec2 uOpen;
varying vec3 vC;
void main() {
  float gone = max(uOpen.x * step(abs(dot(position, uStrip[0].xyz) - uStrip[0].w), ${(STRIP.wide * 1.25).toFixed(3)}), uOpen.y * step(abs(dot(position, uStrip[1].xyz) - uStrip[1].w), ${(STRIP.wide * 1.25).toFixed(3)}));
  float lit = smoothstep(0.0, 1.0, (uV - 9.0 - 3.5 * aOwn) / 0.8) * uShown * (1.0 - uEaten) * (1.0 - gone) * (0.8 + 0.2 * sin(uV * 0.8 + aOwn * 40.0));
  vC = mix(vec3(0.75, 0.20, 0.07), vec3(1.0, 0.58, 0.22), fract(aOwn * 13.0)) * lit * (0.35 + 0.75 * fract(aOwn * 57.0));
  gl_PointSize = uDot * (0.8 + 0.5 * fract(aOwn * 91.0));
  gl_Position = lit <= 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * modelViewMatrix * vec4(position * ${EYES_AT.toFixed(1)}, 1.0);
}`,
  fragmentShader: /* glsl */ `
varying vec3 vC;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  gl_FragColor = vec4(vC * exp(-dot(p, p) * 3.2), 1.0);
  ${COLOURS}
}` });
let laid = null;
/** The eyes' places, the great one's first. */
export const eyesNow = () => (laid ??= layEyes());

/** The hint's star (s): it swells for `grows`, takes `shuts` to shut and as long to open from `opens`, and is as it was at `ends`. */
const WINK = Object.freeze({ grows: 1, shuts: 1.1, opens: 2.7, ends: 5 });

/** How far strip `i` of `c` has torn. */
const opened = (c, i) => (c.strips[i] ? smooth((c.v - c.strips[i].at) / STRIP.opens) : 0);

/** What of the sky there is to see, by `c` (starwakecommunion.js): `{ shown, great, called (s since every eye was called, or -1), l (s of the light, or -1), beam, few (how far its beams have thinned to threads, once the light itself fills the sky), mist, bright (how bright that is), eaten, dark (how dark a shape a ship is before it), wake (how much brighter than in the duel its wake is, which alone tells the real one) }`, into `out`. `less` of it (settings, "Strange sights"): the folds and their light alone, no eye and no beam. */
export function lookOf(c, out, less = false) {
  const light = c.mode === 'light', l = light ? c.t - 1.5 : -1, over = c.mode === 'rests' || c.mode === 'none';
  out.shown = over ? 0 : smooth((c.v - SHOWS[0]) / SHOWS[1]);
  out.great = over ? 0 : smooth((c.v - GREAT[0]) / GREAT[1]);
  out.called = light ? c.t - 0.2 : -1;
  out.l = l;
  out.beam = smooth(l / 2.5) * (1 - smooth((l - 5.2) / 1.9));
  out.mist = l < 0 ? 0 : (0.22 * smooth(l / 2.5) + 0.78 * smooth((l - 3.2) / 2)) * (1 - smooth((l - 5.3) / 2.3));
  out.eaten = c.mode === 'rests' ? 1 : smooth((l - 3.5) / 1.8);
  out.few = smooth((l - 2.4) / 2.2);
  out.dark = l < 0 ? 0 : 0.95 * smooth((l - 0.2) / 1.6) * (1 - smooth((l - 6) / 1.6));
  out.bright = less ? 0.5 : 1;
  if (less) out.great = out.beam = 0;
  out.wake = c.mode === 'many' ? 1 + 2 * smooth(c.t / 0.8) : 1;
  return out;
}

/** Skin that repeats: how steep it is, both ways, in fine wrinkles, once for all. */
let skin = null;
function skinNow() {
  if (skin) return skin;
  const N = 256, rng = createRng(91).fork('skin'), h = new Float32Array(N * N), data = new Uint8Array(N * N * 4);
  for (const [cells, tall] of [[16, 0.5], [32, 0.32], [64, 0.2]]) {
    const at = Float32Array.from({ length: cells * cells }, () => rng.next()), step = N / cells;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = Math.floor(x / step), j = Math.floor(y / step), u = smooth(x / step - i), v = smooth(y / step - j), of = (a, b) => at[((b % cells) * cells) + (a % cells)];
      h[y * N + x] += tall * Math.abs(2 * ((of(i, j) * (1 - u) + of(i + 1, j) * u) * (1 - v) + (of(i, j + 1) * (1 - u) + of(i + 1, j + 1) * u) * v) - 1);
    }
  }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const k = 4 * (y * N + x), slope = (a, b) => 127.5 * (1 + Math.max(-1, Math.min(1, 6 * (a - b))));
    data[k] = slope(h[y * N + ((x + 1) % N)], h[y * N + ((x + N - 1) % N)]);
    data[k + 1] = slope(h[((y + 1) % N) * N + x], h[((y + N - 1) % N) * N + x]);
  }
  skin = new THREE.DataTexture(data, N, N);
  Object.assign(skin, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, needsUpdate: true });
  return skin;
}

/** Drawn in `group` for `c`: `bakes` its map's tiles, each `(renderer)` once before it is seen; `update(dt, camera, high, less)` each frame, `high` the picture's height in pixels, `less` as lookOf's; `covers` whether nothing of the true sky is seen; `hint(camera)` one star shuts and opens; `dispose()`. */
export function createStarwakeSky(c, group) {
  const map = new THREE.WebGLCubeRenderTarget(FACE, { depthBuffer: false }), strips = [new THREE.Vector4(1, 0, 0, 0), new THREE.Vector4(1, 0, 0, 0)], opens = new THREE.Vector2(), look = {};
  const shared = { uFolds: { value: map.texture }, uStrip: { value: strips }, uOpen: { value: opens }, uAir: { value: 0 }, uShown: { value: 0 } };
  const w = { ...shared, uGreat: { value: 0 }, uMist: { value: 0 }, uBright: { value: 1 }, uEaten: { value: 0 }, uTime: { value: 0 }, uSkin: { value: skinNow() }, uToward: { value: new THREE.Vector3() } };
  const e = { ...shared, uFleshy: { value: 0 }, uV: { value: 0 }, uCalled: { value: -1 }, uPixel: { value: 1e-3 }, uBeam: { value: 0 }, uEaten: { value: 0 }, uK: { value: 1 }, uYou: { value: new THREE.Vector2() }, uWink: { value: new THREE.Vector3(-1, 0, 0) } };
  const sphere = new THREE.SphereGeometry(FAR, 64, 32), wall = new THREE.Mesh(sphere, wallMaterial(w));
  const list = eyesNow(), quad = new THREE.InstancedBufferGeometry();
  quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  quad.setIndex([0, 1, 2, 0, 2, 3]);
  quad.instanceCount = list.length;
  for (const [name, size, of] of [['aPlace', 4, (i) => [...i.d.toArray(), i.r]], ['aEast', 3, (i) => i.east.toArray()], ['aOwn', 4, (i) => [i.own, i.order, i.far, i === list[0] ? 1 : 0]], ['aHow', 4, (i) => i.how]]) {
    quad.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(of)), size));
  }
  const eyes = new THREE.Mesh(quad, eyesMaterial(e)), you = new THREE.Vector2(), _v = new THREE.Vector3();
  const rows = layRows(), dots = new THREE.BufferGeometry(), r = { uShown: shared.uShown, uStrip: shared.uStrip, uOpen: shared.uOpen, uV: { value: 0 }, uEaten: e.uEaten, uDot: { value: 3 } };
  dots.setAttribute('position', new THREE.Float32BufferAttribute(rows.way, 3));
  dots.setAttribute('aOwn', new THREE.Float32BufferAttribute(rows.own, 1));
  const lights = new THREE.Points(dots, rowsMaterial(r));
  wall.frustumCulled = eyes.frustumCulled = lights.frustumCulled = wall.visible = lights.visible = false;
  [wall.renderOrder, eyes.renderOrder, lights.renderOrder] = [-2, -1, -1]; // before anything else that is seen through
  group.add(wall, eyes, lights);
  const [ACROSS, UP] = CUT;
  // A step a frame: its memory; then a mere corner, for its shader is met in that frame; then the tiles.
  const bakes = [(renderer) => renderer.initRenderTarget(map), (renderer) => tile(renderer, 0, 0, 0, 4, 4)];
  for (let k = 0; k < 6 * ACROSS * UP; k++) bakes.push((renderer) => tile(renderer, Math.floor(k / (ACROSS * UP)), k % ACROSS, Math.floor(k / ACROSS) % UP, FACE / ACROSS, FACE / UP));
  function tile(renderer, face, x, y, wide, high) {
    map.scissorTest = true;
    map.scissor.set(x * wide, y * high, wide, high);
    drawOnce(renderer, map, FOLDS, { uFace: face, uSide: FACE }, face);
  }
  let winks = -1; // s since the hint began, below 0 none
  let gone = 1; // (cut short, it is let go of over half a second)
  return {
    wall, eyes, lights, bakes, look, strips: shared,
    get covers() { return c.v > COMMUNION.shuts && look.l < 3 && opens.x === 0 && wall.visible; },
    /** A hint, in the rounds before: a star before you, not at the very middle, shuts slowly and opens again. */
    hint(camera) {
      camera.getWorldDirection(_v);
      let best = Infinity;
      list.forEach(({ d }, i) => { const off = i === 0 ? Infinity : Math.abs(d.angleTo(_v) - 0.24); if (off < best) { best = off; e.uWink.value.set(i, 0, 0); } });
      winks = 0;
    },
    update(dt, camera, high, less = false) {
      if (winks >= 0) {
        winks += dt;
        const { grows, shuts, opens, ends } = WINK, k = smooth(winks / grows) * (1 - smooth((winks - opens - shuts) / (ends - opens - shuts)));
        e.uWink.value.y = k;
        e.uWink.value.z = smooth((winks - grows) / shuts) * (1 - smooth((winks - opens) / shuts));
        if (winks > ends) winks = -1;
      }
      const was = look.shown ?? 0, on = c.mode !== 'none';
      gone = on ? 0 : Math.min(1, gone + dt / 0.5);
      if (on || gone >= 1 || was === 0) lookOf(c, look, less);
      const k = on ? 1 : 1 - gone, fleshy = less ? 0 : look.shown * (1 - look.eaten) * k;
      wall.visible = look.shown * k > 0 || look.mist * k > 0;
      wall.material.depthWrite = look.shown > 0.4 && look.l < 3;
      wall.scale.setScalar(look.l < 3 ? 1 : NEAR); // the light lies before the nearest planet, and writes no depth
      wall.position.copy(camera.position);
      eyes.position.copy(camera.position);
      lights.position.copy(camera.position);
      lights.visible = c.v > 9 && shared.uShown.value > 0 && look.eaten < 1;
      r.uV.value = c.v;
      r.uDot.value = Math.max(2.5, high / 330);
      opens.set(opened(c, 0), opened(c, 1));
      for (let i = 0; i < c.strips.length; i++) { const { way, off } = c.strips[i]; strips[i].set(way.x, way.y, way.z, off); }
      shared.uShown.value = look.shown * k;
      shared.uAir.value = look.air = 0.5 - 0.5 * Math.cos((c.v / BREATH) * 2 * Math.PI);
      w.uGreat.value = look.great;
      w.uMist.value = look.mist * k;
      w.uBright.value = look.bright;
      w.uEaten.value = e.uEaten.value = look.eaten;
      w.uTime.value = on || fleshy > 0 ? c.v : 0;
      e.uV.value = less ? 0 : w.uTime.value; // (then they are stars, and stay so)
      camera.getWorldDirection(_v);
      w.uToward.value.copy(_v);
      e.uFleshy.value = fleshy;
      e.uCalled.value = less ? -1 : look.called;
      e.uBeam.value = look.beam;
      e.uPixel.value = (2 * Math.tan((camera.fov * Math.PI) / 360)) / Math.max(high, 1) * Math.max(1, high / 1000);
      // Where you look they feel you to be, a little late.
      you.lerp(_look.set(THREE.MathUtils.clamp(_v.dot(EX), -1, 1) * 0.16, THREE.MathUtils.clamp(_v.dot(EY), -1, 1) * 0.1 - 0.05), 1 - Math.exp(-dt / 0.7));
      e.uYou.value.copy(you);
    },
    dispose() {
      group.remove(wall, eyes, lights);
      for (const mesh of [wall, eyes, lights]) { mesh.geometry.dispose(); mesh.material.dispose(); }
      map.dispose();
    },
  };
}
const _look = new THREE.Vector2();
