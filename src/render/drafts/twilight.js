// Draft only (see index.js): the twilight strip. One side of this world always burns, the other always freezes; between them a
// valley of mist, a standing roll of storm cloud, a river from the ice to the fire, and a city on rails that creeps along to stay
// in the mild light. Every shape comes from the numbers below and the noise, so a seed can move them.
import * as THREE from 'three';
import { createRng } from '../../core/rng.js';
import { OUT, PARS, SHADOW_TWO, builder, builtPaint } from '../places/kit.js';
import { V, ease, folds, groundOf, offLine, reliefOf } from '../places/shapes.js';
import { parts, stage } from '../places/stage.js';

const SUN = V(0.73, 0.165, -0.66).normalize(), DISC = V(0.73, 0.012, -0.66).normalize(), RELIEF = 1600;
/** The river, from under the ice to where it boils away; the track's bed and the decks that roll on it. */
const RIVER = [[-620, 560], [-300, 470], [-130, 300], [90, 235], [330, 120], [620, 90], [1000, -60]], BED = { half: 104, y: 30 }, DECK = 82, CARS = [-130, -395, -660, -925];
/** Buttes of the burning side: where, how wide, how high. */
const BUTTES = [[640, -620, 90, 190], [900, -1150, 150, 270], [560, -1500, 110, 230], [780, 420, 80, 120], [1350, -700, 170, 210], [470, -1000, 46, 130], [1180, 250, 120, 150], [1000, -2300, 240, 330]];
/** Falls of meltwater down the ice: where along it, how wide. */
const FALLS = [[520, 70], [60, 34], [-330, 52], [-760, 26], [-1180, 60]];

const sway = (z) => 70 * Math.sin(z * 0.0021 + 0.6) + 46 * Math.sin(z * 0.0057);
const river = (x, z) => { let d = 1e5; for (let i = 1; i < RIVER.length; i++) d = Math.min(d, offLine(x, z, RIVER[i - 1], RIVER[i])); return d + 26 * (folds(x * 0.012, z * 0.012) - 0.5); };
function heightOf(x, z) {
  const a = x + sway(z), lump = folds(x * 0.006 + 3, z * 0.006), fine = folds(x * 0.021, z * 0.021 + 4), crag = Math.abs(2 * folds(x * 0.011 + 6, z * 0.011) - 1);
  let h = 6 + 26 * lump + 7 * fine;
  // the ice: two great steps, each edge bitten into, then a plateau that rises to peaks
  const bite = a + 150 * (folds(4, z * 0.0062) - 0.5) + 70 * (crag - 0.4), high = 150 + 120 * folds(x * 0.002, z * 0.0023 + 7);
  h += high * 0.62 * ease(-395, -428, bite) + high * 0.5 * ease(-500, -540, bite + 40 * (fine - 0.5)) + 60 * (lump - 0.3) * ease(-540, -700, bite);
  const out = ease(-900, -3600, x), ridge = 1 - Math.abs(2 * folds(x * 0.0009 + 1, z * 0.0009 + 5) - 1); h += out * 1500 * ridge ** 3;
  // the burning side: low broken steps, flat topped, and the buttes on them
  const hot = ease(250, 420, a); h += hot * (16 * Math.round(3.4 * folds(x * 0.0042, z * 0.0042 + 9)) - 20 + 5 * (fine - 0.5));
  for (const [bx, bz, r, top] of BUTTES) { const e = (Math.hypot(x - bx, (z - bz) * 1.25) / r) * (0.75 + 0.5 * lump + 0.3 * (crag - 0.4)); if (e < 1.7) h = Math.max(h, h + (top - h) * (0.66 * ease(0.98, 0.84, e) + 0.26 * ease(0.78, 0.68, e) + 0.08 * ease(0.6, 0.5, e)) * (0.94 + 0.1 * fine) + 22 * ease(1.7, 0.98, e)); }
  const wet = river(x, z), w = 46 - 24 * ease(250, 900, x); h -= (h + 9) * ease(w + 46, w - 4, wet) * (1 - ease(950, 1050, x)) * ease(-640, -520, x);
  if (Math.abs(x) < 240) h += (BED.y - 2 - h) * ease(150, BED.half, Math.abs(x)) * ease(w + 26, w + 56, wet);
  return Math.max(h, -12) - 130 * ease(2500, 7000, x);
}

const SKY = /* glsl */ `
varying vec3 vDir;
${PARS}
vec3 clear_(vec3 d) {
  float s = dot(normalize(vec3(d.x, 0.0, d.z) + 1e-5), normalize(vec3(uSunWay.x, 0.0, uSunWay.z))), up = max(d.y, 0.0), day = smoothstep(-0.3, 0.97, s);
  vec3 low = mix(vec3(0.03, 0.075, 0.19), vec3(0.2, 0.34, 0.37), smoothstep(0.0, 0.42, day)); low = mix(low, vec3(0.5, 0.33, 0.2), smoothstep(0.38, 0.8, day)); low = mix(low, vec3(0.7, 0.47, 0.21), smoothstep(0.78, 1.0, day));
  vec3 high = mix(vec3(0.006, 0.012, 0.045), vec3(0.07, 0.17, 0.3), day); return mix(low, high, smoothstep(0.0, 0.62, pow(max(up, 0.0), 0.72)));
}
float roll(vec3 p, out float r) {
  vec2 q = p.xy - vec2(30.0 - 1100.0 * (1.0 - exp(-p.z * p.z / 2.6e7)), 760.0 + 50.0 * sin(p.z * 0.0011)); r = length(q * vec2(0.6, 1.45)) / 300.0; float t = atan(q.y, q.x) + 1.5 * r; // wound like a rope, longer and longer along the strip
  vec3 on = vec3(cos(t) * 1.7, sin(t) * 1.7, p.z * 0.0026 + 0.45 * t) + r * 0.6; float n = fbm(on) * 0.62 + 0.38 * fbm(on * vec3(3.1, 3.1, 4.0) + 4.0);
  return smoothstep(0.06, 0.34, 1.0 - r + 1.5 * (n - 0.56));
}
void main() {
  vec3 d = normalize(vDir), c = clear_(d), sun = normalize(vec3(${DISC.toArray().map((v) => v.toFixed(4)).join(', ')})); float s = dot(d, sun), day = smoothstep(-0.3, 0.97, dot(normalize(d.xz + 1e-5), normalize(uSunWay.xz))), up = max(d.y, 0.0);
  // the night's stars, and a faint curtain of light over the ice
  vec3 g = d * 190.0, i = floor(g), f = fract(g) - 0.5; float k = fract(sin(dot(i, vec3(12.9898, 78.233, 37.719))) * 43758.5453), dark = smoothstep(0.5, 0.1, day) * smoothstep(0.02, 0.2, up);
  c += dark * smoothstep(0.34, 0.0, length(f)) * smoothstep(0.962, 1.0, k) * vec3(1.5, 1.7, 2.1); c += dark * vec3(0.05, 0.07, 0.13) * smoothstep(0.45, 0.8, fbm(d * vec3(2.2, 3.0, 2.2)));
  float along = atan(d.x, -d.z), veil = smoothstep(0.1, 0.0, abs(d.y - 0.3 - 0.1 * sin(along * 5.0) - 0.16 * (fbm(vec3(along * 3.0, 1.0, 2.0)) - 0.5)) - 0.02); c += dark * veil * (0.35 + 0.65 * fbm(vec3(along * 30.0, 2.0, 5.0))) * vec3(0.03, 0.26, 0.2);
  // high thin streaks, gold on the sun's side
  vec2 q = d.xz / (up + 0.14); float thin = fbm(vec3(q.x * 0.5 - q.y * 0.25, q.y * 1.6 + q.x * 0.9, 2.0)) * 0.7 + 0.3 * fbm(vec3(q * 2.9, 6.0)); c = mix(c, mix(vec3(0.05, 0.08, 0.16), vec3(0.72, 0.4, 0.2), day), smoothstep(0.5, 0.74, thin) * smoothstep(0.015, 0.1, up) * (0.12 + 0.55 * day));
  // the sun, half under the edge of the world
  c += vec3(1.3, 0.86, 0.4) * (0.13 * pow(max(s, 0.0), 14.0) + 0.5 * pow(max(s, 0.0), 260.0)); c = mix(c, vec3(3.4, 2.7, 1.5), smoothstep(0.99495, 0.9955, s));
  // the storm that stands over the strip, seen from under it
  vec3 o = vec3(0.0, 190.0, 0.0); float a = clamp(300.0 / max(d.y, 0.01), 200.0, 16000.0), b = min(900.0 / max(d.y, 0.01), 16000.0), left = 1.0; vec3 sum = vec3(0.0);
  if (b > a && d.y > 0.0) { float dt = (b - a) / 96.0, r, r2; for (int k2 = 0; k2 < 96; k2++) { vec3 p = o + d * (a + dt * (float(k2) + 0.5)); float h = roll(p, r); if (h > 0.01) {
    float lit = clamp(0.5 + 1.5 * (h - roll(p + vec3(75.0, 12.0, -60.0), r2)), 0.0, 1.0), side = smoothstep(-420.0, 420.0, p.x - 30.0 + 1100.0 * (1.0 - exp(-p.z * p.z / 2.6e7))), under = smoothstep(1050.0, 620.0, p.y), flash = exp(-pow(max(abs(mod(p.z, 5200.0) - 3050.0) / 330.0, 0.0), 2.0)) * smoothstep(1.0, 0.2, r);
    vec3 col = mix(vec3(0.03, 0.055, 0.1), vec3(0.13, 0.19, 0.24), lit) * (1.15 - 0.45 * under) + lit * lit * side * vec3(0.72, 0.37, 0.16) + 0.06 * side * vec3(1.0, 0.6, 0.34) + flash * vec3(0.5, 0.65, 1.0) * (0.3 + lit);
    col = mix(col, clear_(normalize(vec3(d.x, 0.03, d.z))), 1.0 - exp(-length(p) / 9000.0)); float q2 = 1.0 - exp(-h * dt * 0.011); sum += left * q2 * col; left *= 1.0 - q2; } } }
  c = c * left + sum; c = mix(c, clear_(vec3(d.x, 0.0, d.z)) * 0.8, smoothstep(0.004, -0.02, d.y) * (1.0 - smoothstep(0.9949, 0.9956, s)));
  gl_FragColor = vec4(c, 1.0);
}`;
const AIR = /* glsl */ `
float across(vec2 p) { return p.x + 70.0 * sin(p.y * 0.0021 + 0.6) + 46.0 * sin(p.y * 0.0057); }
vec3 hazed(vec3 lit, vec3 at) {
  vec3 w = at - cameraPosition; float l = length(w); w /= l; vec3 air = textureLod(uSky, normalize(vec3(w.x, 0.03 + max(w.y, 0.0) * 0.4, w.z)), 5.0).rgb; air = min(air, vec3(0.64, 0.45, 0.24)); // the sun's own disc is no part of the haze
  float s = max(dot(normalize(w.xz + 1e-5), normalize(uSunWay.xz)), 0.0);
  // the mist that lies in the valley where the two airs meet
  float far = min(l, 3600.0), sum = 0.0; for (int i = 0; i < 7; i++) { vec3 p = cameraPosition + w * far * (float(i) + 0.5) / 7.0; float a = across(p.xz); sum += smoothstep(-470.0, -260.0, a) * smoothstep(520.0, 180.0, a) * exp(-max(p.y, 0.0) / 46.0) * (0.25 + 1.5 * smoothstep(0.36, 0.66, fbm(vec3(p.xz * 0.006, p.y * 0.01 + uTime * 0.01)))); }
  float mist = 1.0 - exp(-sum * far / 7.0 / 760.0), deep = (1.0 - exp(-max(l - 250.0, 0.0) / mix(6800.0, 3400.0, s * s))) * 0.94;
  return mix(mix(lit, mix(vec3(0.23, 0.31, 0.3), air, 0.55), mist * 0.9), air, deep);
}
vec3 lightOn(vec3 c, float sun, vec3 f) { float to = 0.5 + 0.5 * dot(f, normalize(vec3(uSunWay.x, 0.25, uSunWay.z))); return c * (vec3(3.3, 2.15, 1.12) * sun + mix(vec3(0.075, 0.13, 0.25), vec3(0.5, 0.36, 0.24), to * to) * (0.75 + 0.35 * f.y)); }
vec3 heat(float t) { return mix(mix(vec3(0.0), vec3(0.5, 0.06, 0.01), smoothstep(0.02, 0.35, t)), vec3(1.5, 0.62, 0.14), smoothstep(0.3, 0.95, t)); }
vec3 plates(vec2 p) { vec2 i = floor(p), f = p - i, who = vec2(0.0); float a = 9.0, b = 9.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)), o = vec2(n3(vec3(i + g, 5.0)), n3(vec3(i + g, 19.0))), q = g + o - f; float e = dot(q, q); if (e < a) { b = a; a = e; who = i + g; } else if (e < b) b = e; } return vec3(sqrt(b) - sqrt(a), n3(vec3(who, 31.0)), n3(vec3(who, 47.0))); }`;
const HEAD = `varying vec3 vAt, vFace; varying vec4 vOn;\n${PARS}\n${SHADOW_TWO}\n${AIR}\n`;
/** The ground, and (uLoose 1) the blocks that lie on it: ice, moss or baked rock by where they are. */
const LAND = /* glsl */ `
uniform sampler2D uRelief; uniform float uLoose;
${HEAD}
void main() {
  vec2 p = vAt.xz, on = p / ${(RELIEF * 2).toFixed(1)} + 0.5; vec3 plain = normalize(vFace), f = plain, e = normalize(vAt - cameraPosition); float l = distance(vAt, cameraPosition), near = smoothstep(900.0, 200.0, l);
  if (uLoose < 0.5) { vec2 r = texture2D(uRelief, on).xy; f = normalize(mix(f, vec3(r.x, sqrt(max(1.0 - dot(r, r), 0.0)), r.y), smoothstep(0.5, 0.47, max(abs(on.x - 0.5), abs(on.y - 0.5))) * 0.85)); plain = f; }
  float mid = fbm(vAt * 0.018), fine = fbm(vAt * 0.15), grit = fbm(vAt * 0.8), a = across(p) + 90.0 * (mid - 0.5), cold = smoothstep(-210.0, -360.0, a + 60.0 * (fine - 0.5)), hot = smoothstep(150.0, 330.0, a + 60.0 * (fine - 0.5)), steep = smoothstep(0.8, 0.55, f.y + 0.16 * (fine - 0.5));
  f = normalize(f + 0.55 * (vec3(fine, 0.5, fbm(vAt * 0.15 + 9.0)) - 0.5) + near * 0.5 * (vec3(grit, 0.5, fbm(vAt * 0.8 + 4.0)) - 0.5));
  // the mild ground: moss and wet stone, rime on it toward the ice, dry grass toward the fire
  vec3 moss = mix(mix(vec3(0.05, 0.075, 0.05), vec3(0.16, 0.2, 0.1), fine), vec3(0.17, 0.17, 0.16) * (0.6 + 0.8 * grit), max(steep, smoothstep(0.55, 0.66, mid))); moss = mix(moss, vec3(0.3, 0.21, 0.1) * (0.7 + 0.6 * grit), smoothstep(40.0, 190.0, a)); moss = mix(moss, vec3(0.55, 0.64, 0.7), smoothstep(-90.0, -230.0, a) * smoothstep(0.35, 0.6, fine) * 0.8);
  // ice: white above, blue and banded where it is broken
  float band = fbm(vec3(p * 0.006, vAt.y * 0.055 + 2.0 * mid)), flute = fbm(vec3(p * 0.05, vAt.y * 0.006)), blue = clamp(steep * 1.1 - 0.35 * smoothstep(0.5, 0.7, band), 0.0, 1.0); vec3 ice = mix(vec3(0.5, 0.58, 0.68) * (0.8 + 0.3 * mid), mix(vec3(0.035, 0.12, 0.23), vec3(0.2, 0.37, 0.5), flute * 0.7 + 0.4 * (band - 0.3)), blue);
  // burnt: pale baked plates, each leaning its own way, and banded cliffs
  vec3 A = plates(p * 0.019 + 0.35 * vec2(mid, fine)), B = plates(p * 0.071 + 3.0); float crack = smoothstep(0.085, 0.012, A.x), small = smoothstep(0.1, 0.02, B.x) * near, flat_ = hot * (1.0 - steep) * (1.0 - uLoose);
  vec3 burnt = mix(vec3(0.15, 0.09, 0.06), vec3(0.42, 0.29, 0.19), 0.5 * A.y + 0.5 * fine); burnt = mix(burnt, mix(vec3(0.14, 0.06, 0.035), vec3(0.5, 0.26, 0.12), fbm(vec3(p * 0.003, vAt.y * 0.09))), steep); f = normalize(f + flat_ * 0.3 * vec3(A.y - 0.5, 0.0, A.z - 0.5));
  vec3 c = mix(mix(moss, ice, cold), burnt, hot); c *= 1.0 - flat_ * 0.8 * max(crack, small * 0.5);
  float sun = max(dot(f, uSunWay), 0.0) * smoothstep(-0.02, 0.1, dot(plain, uSunWay)); if (sun > 0.0) sun *= sunAt(vAt + normalize(vFace) * 3.0); vec3 lit = lightOn(c, sun, f);
  // light that has gone into the ice, and the sheen of all that is wet or glazed
  lit += cold * (0.25 + blue) * vec3(0.01, 0.05, 0.085) * (0.3 + flute); float rim = pow(max(1.0 - clamp(dot(f, -e), 0.0, 1.0), 0.0), 4.0); vec3 back = reflect(e, f); back.y = abs(back.y); lit += textureLod(uSky, back, 4.0).rgb * rim * (0.12 + 0.35 * cold + 0.16 * hot) + sun * (cold + hot * 0.6) * vec3(1.4, 0.95, 0.5) * pow(max(dot(normalize(uSunWay - e), f), 0.0), 26.0) * 0.5;
  float deep = smoothstep(240.0, 520.0, a) * (0.7 + 0.9 * smoothstep(0.36, 0.62, mid)); vec3 burn = heat(flat_ * deep * (crack + 0.45 * small)) + vec3(0.5, 0.13, 0.03) * flat_ * deep * smoothstep(0.3, 0.02, A.x) * 0.3;
  gl_FragColor = vec4(held(hazed(lit, vAt)) + burn * exp(-l / 3800.0), 1.0); ${OUT}
}`;
const WATER = /* glsl */ `
${HEAD}
void main() {
  vec2 p = vAt.xz; vec3 e = normalize(vAt - cameraPosition); float a = across(p), slow = uTime * 0.35, n = fbm(vec3(p * 0.045 - vec2(slow, 0.0), 1.0)), m = fbm(vec3(p * 0.16 - vec2(slow * 2.0, 0.0), 4.0)); vec3 f = normalize(vec3(0.16 * (n - 0.5) + 0.1 * (m - 0.5), 1.0, 0.16 * (fbm(vec3(p * 0.045, 7.0)) - 0.5)));
  vec3 back = reflect(e, f); back.y = abs(back.y) + 0.02; float rim = 0.06 + 0.9 * pow(max(1.0 - clamp(dot(f, -e), 0.0, 1.0), 0.0), 3.0); vec3 c = mix(vec3(0.02, 0.16, 0.19), vec3(0.07, 0.12, 0.1), smoothstep(-350.0, 0.0, a)) + textureLod(uSky, back, 2.0).rgb * rim;
  float floe = plates(p * 0.045).x; c = mix(c, vec3(0.42, 0.56, 0.66) * (0.6 + 0.6 * m), smoothstep(0.16, 0.22, floe) * smoothstep(-120.0, -330.0, a + 200.0 * (n - 0.5))); c += vec3(0.6, 0.5, 0.4) * smoothstep(0.56, 0.7, m) * smoothstep(150.0, 400.0, a);
  gl_FragColor = vec4(held(hazed(c, vAt)), 1.0); ${OUT}
}`;
const FALL = /* glsl */ `
${HEAD}
void main() {
  float u = vOn.x, side = abs(u - 0.5) * 2.0, run = vOn.y + uTime * 26.0, strand = fbm(vec3(u * vOn.z * 0.16, run * 0.012, 2.0 + vOn.z)), thread = fbm(vec3(u * vOn.z * 0.6, run * 0.03, 6.0)), thick = 1.05 - side + 1.7 * (strand - 0.5) + 0.5 * (thread - 0.5); if (thick < 0.12) discard;
  vec3 c = mix(vec3(0.2, 0.4, 0.5), vec3(0.72, 0.84, 0.9), smoothstep(0.35, 0.65, thread * 0.6 + strand * 0.4)); float sun = sunAt(vAt + vec3(6.0, 2.0, -4.0)); gl_FragColor = vec4(held(hazed(c * (vec3(0.34, 0.45, 0.6) + vec3(1.3, 0.85, 0.5) * sun), vAt)), 1.0); ${OUT}
}`;
/** Trees of the mild land: every crown a dish turned to the sun that never moves. */
const TREE = /* glsl */ `
${HEAD}
void main() {
  vec3 f = normalize(vFace), e = normalize(vAt - cameraPosition); if (dot(f, e) > 0.0) f = -f; float leaf = fbm(vAt * 0.9 + vOn.x * 7.0); if (vOn.w > 0.5) f = normalize(f + 0.9 * (vec3(leaf, fbm(vAt * 0.9 + 3.0), fbm(vAt * 0.9 + 6.0)) - 0.5));
  vec3 c = vOn.w > 0.5 ? mix(mix(vec3(0.045, 0.1, 0.07), vec3(0.2, 0.22, 0.07), vOn.x), vec3(0.3, 0.12, 0.05), smoothstep(0.7, 1.0, vOn.x) * 0.8) * (0.4 + 1.3 * leaf) : vec3(0.075, 0.06, 0.055); float sun = max(dot(f, uSunWay), 0.0) * sunAt(vAt + uSunWay * 2.5), through = vOn.w * max(dot(e, uSunWay), 0.0);
  gl_FragColor = vec4(held(hazed(lightOn(c, sun, f) + c * vec3(2.2, 1.7, 0.5) * through * sunAt(vAt + uSunWay * 3.0), vAt)), 1.0); ${OUT}
}`;
/** glow -1: a wall of windows; -2: glass over growing things; -3: a mirror. */
const KINDS = /* glsl */ `
vec3 eye = normalize(vAt - cameraPosition), back = reflect(eye, f); float rim = pow(max(1.0 - clamp(dot(f, -eye), 0.0, 1.0), 0.0), 4.0), dusk = smoothstep(0.35, -0.35, dot(f, normalize(vec3(uSunWay.x, 0.0, uSunWay.z)))); back.y = abs(back.y);
if (vPaint.a < -2.5) lit = mix(min(textureLod(uSky, back, 1.5).rgb, vec3(0.75, 0.55, 0.3)), vec3(0.06), seam) * 0.8 + vec3(0.3, 0.19, 0.08) + vec3(0.75, 0.5, 0.22) * pow(max(dot(back, uSunWay), 0.0), 24.0);
else if (vPaint.a < -1.5) { vec2 q = on / vec2(4.0, 5.0), ln = abs(fract(q) - 0.5), fw = fwidth(q); float bar = max(smoothstep(0.43 - fw.x, 0.47, ln.x), smoothstep(0.44 - fw.y, 0.48, ln.y)); vec3 green = mix(vec3(0.04, 0.16, 0.05), vec3(0.34, 0.5, 0.12), fbm(vAt * 0.5)) * (0.8 + 0.7 * smoothstep(0.35, 0.7, fbm(vAt * 0.17))); lit = held(hazed(mix(green + textureLod(uSky, back, 2.0).rgb * (0.14 + 0.7 * rim) + sun * vec3(0.9, 0.6, 0.3) * 0.5, vec3(0.3, 0.26, 0.2), bar * 0.8), vAt)); }
else if (vPaint.a < -0.5 && abs(f.y) < 0.5) { vec2 q = on / vec2(4.6, 6.2), id = floor(q), r = abs(fract(q) - 0.5), fw = fwidth(q); float pane = smoothstep(0.34 + fw.x, 0.3, r.x) * smoothstep(0.32 + fw.y, 0.27, r.y), who = n3(vec3(id, 3.0) + floor(vPaint.r * 40.0)), lamp = step(0.48 - 0.2 * dusk, who) * (0.35 + 0.9 * dusk), far = smoothstep(0.25, 0.9, max(fw.x, fw.y)); pane = mix(pane, 0.36, far);
  vec3 glass = hazed(textureLod(uSky, back, 2.0).rgb * (0.25 + 0.7 * rim) + 0.01, vAt); lit = mix(lit, mix(held(glass), mix(vec3(1.25, 0.6, 0.2), vec3(0.7, 0.85, 1.0), step(0.86, who)) * (0.3 + 0.75 * n3(vec3(id, 9.0))) * exp(-distance(vAt, cameraPosition) / 4200.0), mix(lamp, 0.55 * dusk, far)), pane); }`;

const IRON = 0x4a5058, DARK = 0x22262c, RUST = 0x7a4326, PALE = 0xb8b0a0, TEAL = 0x2c6a6c, BRASS = 0xb07a35, WARM = 0xffb25a, COOL = 0xa8dcff, RED = 0xff4226;
const VAULT = new THREE.CylinderGeometry(1, 1, 1, 18, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).toNonIndexed(), HALF = new THREE.SphereGeometry(1, 26, 9, 0, Math.PI * 2, 0, Math.PI / 2).toNonIndexed(), DISH = new THREE.SphereGeometry(1, 30, 6, 0, Math.PI * 2, 0, 0.62).rotateX(Math.PI).translate(0, 1, 0).toNonIndexed();
const put = (x, y, z, sx, sy = sx, sz = sx) => new THREE.Matrix4().makeScale(sx, sy, sz).setPosition(x, y, z);

/** The track on its bed, its rails and sleepers, and the arches over the river. */
function track(b) {
  b.at(0, 0, 0); const y = BED.y;
  for (const x of [-76, -28, 28, 76]) { for (const e of [-7, 7]) b.box([x + e, y + 4, -2600], [2.6, 5, 8600], IRON); b.box([x, y + 0.4, -2600], [30, 2, 8600], DARK); for (let z = 1500; z > -1700; z -= 11) b.box([x, y + 2, z], [25, 2, 5], RUST); }
  b.box([0, y - 7, 270], [BED.half * 2, 12, 400], PALE); for (const e of [-1, 1]) { b.box([e * 102, y + 1, -600], [5, 9, 4200], PALE); for (let z = 1450; z > -2200; z -= 90) { b.beam([e * 104, y, z], [e * 104, y + 34, z], 1.3, IRON).box([e * 98, y + 34, z], [14, 1.6, 2.5], IRON).box([e * 92, y + 32.6, z], [5, 1.4, 3], e < 0 ? WARM : RED, 2.4); } }
  for (let k = 0; k < 7; k++) { const z = 90 + k * 60; b.box([0, 5, z], [196, 52, 13], PALE).box([0, -10, z], [214, 18, 20], IRON); for (const s of [-1, 1]) b.beam([-96, y - 24, z + s * 7], [-96, y - 11, z + s * 27], 4, PALE).beam([96, y - 24, z + s * 7], [96, y - 11, z + s * 27], 4, PALE); }
}
/** One platform of the city at `z`; `k` which, 0 the first. */
function car(b, r, k, z) {
  const W = 232, L = 238; b.at(0, DECK, z);
  b.box([0, -5, 0], [W, 10, L], IRON).box([0, 1, 0], [W + 8, 2, L + 6], PALE).box([0, -15, 0], [W - 24, 12, L - 14], DARK);
  // wheels: four rails' worth, in bogies of three with a spring beam over each
  for (const x of [-76, -28, 28, 76]) for (let q = -1; q <= 1; q++) { const c = q * 78; for (let n = -1; n <= 1; n++) { const at = c + n * 25, w = [x, BED.y + 18 - DECK, at]; b.beam([x - 8, w[1], at], [x + 8, w[1], at], 12, DARK).beam([x - 9.5, w[1], at], [x + 9.5, w[1], at], 8.5, RUST).beam([x - 11, w[1], at], [x + 11, w[1], at], 3.2, BRASS); } b.box([x, -26, c], [14, 9, 70], RUST).beam([x, -24, c - 20], [x, -12, c - 30], 4, IRON).beam([x, -24, c + 20], [x, -12, c + 30], 4, IRON); }
  for (const e of [-1, 1]) { b.truss([e * 118, -10, -L / 2], [e * 118, -10, L / 2], 12, 20, e < 0 ? TEAL : RUST, 1); for (let q = 0; q < 21; q++) { b.box([e * 119, 5, -115 + q * 11.5], [1, 7, 1], PALE); if (e < 0) b.ball([-121, -3, -115 + q * 11.5], 1.5, q % 4 ? WARM : COOL, 2.4); } b.box([e * 119, 8.5, 0], [1.2, 1, L], PALE); }
  // towers: a street down the middle, the highest on the second platform
  const peak = [150, 300, 205, 130][k]; for (const e of [-1, 1]) for (let q = 0; q < 5; q++) for (let n = 0; n < 2; n++) {
    const x = e * (26 + n * 36) + r.range(-4, 4), at = -92 + q * 46 + r.range(-5, 5), h = peak * (1 - 0.13 * Math.abs(q - 2) - 0.34 * n) * r.range(0.5, 0.88), w = r.range(22, 31), c = r.pick([PALE, IRON, TEAL, RUST, PALE]); if (e > 0 && n) continue;
    b.box([x, 5, at], [w + 5, 10, w + 7], DARK); if (r.next() < 0.3) { b.drum([x, h * 0.5, at], w * 0.5, h, c, -1).drum([x, h + 2, at], w * 0.56, 4, BRASS).part(HALF, put(x, h + 3, at, w * 0.5, w * 0.42), TEAL); } else { b.box([x, h * 0.36, at], [w, h * 0.72, w * 1.1], c, -1).box([x, h * 0.72 + 1, at], [w + 3, 3, w * 1.1 + 3], BRASS).box([x, h * 0.86, at], [w * 0.7, h * 0.28, w * 0.75], c, -1).box([x, h + 1, at], [w * 0.8, 3, w * 0.85], DARK); b.box([x - w * 0.12, h + 5, at], [w * 0.4, 7, w * 0.4], IRON); }
    b.beam([x, h, at], [x, h + r.range(16, 44), at], 0.8, IRON); if (n) for (let u = 0; u < 3; u++) b.box([x - w * 0.5 - 2, 14 + u * r.range(14, 30), at], [5, 1.4, w * 0.8], BRASS).box([x - w * 0.5 - 3, 12.6 + u * 16, at], [1, 1, w * 0.6], WARM, 2);
  }
  // the bright side: vaults of green under glass, and mirrors above them on long arms
  for (const at of [-64, 22]) { b.box([88, 5, at + 10], [46, 8, 78], PALE).part(VAULT, new THREE.Matrix4().makeRotationY(Math.PI / 2).multiply(put(0, 0, 0, 74, 26, 21)).setPosition(88, 9, at + 10), TEAL, -2); for (let q = 0; q < 4; q++) b.rim([88, 9, at - 24 + q * 22], 2, BRASS); }
  const aim = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(SUN.clone().setY(0.42), V(), V(0, 1, 0)));
  for (let q = 0; q < 5; q++) { const at = -96 + q * 48, y = 58 + 16 * (q % 2), x = 148 + 10 * (q % 2); b.beam([112, 2, at], [x, y - 3, at], 2.4, IRON).beam([112, 30, at], [x, y - 3, at], 1.3, BRASS).beam([112, 0, at], [112, 32, at], 1.8, IRON).ball([x, y, at], 4, BRASS);
    b.on(new THREE.Matrix4().compose(V(x, DECK + y, z + at), aim, V(1, 1, 1))).box([0, 0, 2], [44, 30, 2], DARK).box([0, 0, 3.6], [41, 27, 1], PALE, -3).at(0, DECK, z); }
  // what couples it to the next
  if (k < CARS.length - 1) for (const x of [-60, 0, 60]) b.beam([x, -12, -L / 2], [x, -12, -L / 2 - 28], 5, BRASS).box([x * 0.9, 2, -L / 2 - 14], [18, 2, 30], RUST);
}
function city(b, r) {
  CARS.forEach((z, k) => car(b, r, k, z)); const z = CARS[1], front = CARS[0] + 119;
  // the great hall and its spire, the dish that turns the sun down into it
  b.at(0, DECK, z).drum([0, 14, 0], 62, 28, PALE, -1).drum([0, 30, 0], 65, 4, BRASS).drum([0, 90, 0], 38, 120, PALE, -1).drum([0, 152, 0], 46, 6, BRASS).drum([0, 210, 0], 29, 112, TEAL, -1).drum([0, 268, 0], 38, 7, BRASS).drum([0, 290, 0], 21, 40, PALE, -1).part(HALF, put(0, 310, 0, 24, 22), BRASS).beam([0, 320, 0], [0, 410, 0], 1.8, IRON).ball([0, 411, 0], 4, RED, 3);
  for (let k = 0; k < 10; k++) { const t = (k / 10) * 6.283, s = Math.sin(t), c = Math.cos(t); b.beam([s * 60, 30, c * 60], [s * 38, 118, c * 38], 3, BRASS).ball([s * 47, 156, c * 47], 2, WARM, 2.4).ball([s * 39, 272, c * 39], 1.7, WARM, 2.4); }
  const turn = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), SUN.clone().setY(0.35).normalize()); b.beam([20, 200, -10], [70, 226, -52], 5, IRON).beam([24, 168, -12], [68, 220, -50], 3, BRASS); b.on(new THREE.Matrix4().compose(V(72, DECK + 228, z - 54), turn, V(62, 62, 62))).part(DISH, new THREE.Matrix4(), PALE, -3).part(DISH, put(0, -0.05, 0, 1.04), IRON); b.at(0, DECK, z);
  // the head of the train: a prow of plates, lamps on the way ahead, a crane that mends the track
  b.at(0, DECK, front).box([0, 4, 8], [180, 22, 22], RUST).box([0, -18, 14], [200, 26, 10], IRON).box([0, 26, 0], [120, 26, 30], PALE, -1).box([0, 41, 2], [128, 5, 40], BRASS).box([0, 52, -4], [70, 18, 22], TEAL, -1).box([0, 63, -4], [78, 4, 28], DARK); for (const e of [-1, 1]) { b.beam([e * 70, 4, 14], [e * 70, 4, 24], 11, IRON).beam([e * 70, 4, 24], [e * 70, 4, 25.5], 9, WARM, { glow: 3.2 }).beam([e * 34, 4, 14], [e * 34, 4, 22], 7, IRON).beam([e * 34, 4, 22], [e * 34, 4, 23.5], 5.5, WARM, { glow: 3 }); b.truss([e * 92, 6, 0], [e * 78, 74, 74], 9, 9, BRASS, 1).beam([e * 92, 60, -10], [e * 78, 74, 74], 1, IRON).beam([e * 78, 74, 74], [e * 78, 4, 76], 0.7, IRON).ball([e * 78, 80, 76], 2, RED, 3).box([e * 78, 2, 76], [18, 5, 22], IRON); }
  for (let q = -4; q <= 4; q++) b.box([q * 20, -20, 21], [12, 22, 3], q % 2 ? BRASS : DARK);
  // lamps and wires strung between the platforms' towers on the dark side
  b.at(0, 0, 0); for (let k = 0; k < 3; k++) for (const x of [-70, -44]) for (let q = 0; q <= 16; q++) { const t = q / 16, at = [x, DECK + 92 - 50 * 4 * t * (1 - t) * 0.5, CARS[k] - 60 - t * 150]; b.ball(at, 1.3, WARM, 2.4); }
}

/** Everything under one group; `bake(renderer)` once before `update(time)`. */
export function createTwilight() {
  const r = createRng(23).fork('draft twilight'), object = new THREE.Group(), s = stage({ sky: SKY, sun: SUN, near: [V(20, 120, 0), 900], wide: [V(100, 100, -900), 3200] }), relief = { uRelief: { value: reliefOf(heightOf, 1024, RELIEF) }, uLoose: { value: 0 } }, loose = { ...relief, uLoose: { value: 1 } };
  const land = new THREE.Mesh(groundOf(heightOf, 450, 1100, 11000), s.paint(LAND, undefined, relief)), water = new THREE.Mesh(new THREE.PlaneGeometry(1700, 1000).rotateX(-Math.PI / 2).translate(200, -5, 230), s.paint(WATER)), turn = new THREE.Quaternion(), up = V(0, 1, 0), lean = SUN.clone().setY(0.9).normalize();
  // blocks fallen from the ice, and baked ones off the buttes
  const blocks = []; for (let i = 0; i < 90000 && blocks.length < 5200; i++) { const cold = r.next() < 0.66, x = cold ? r.range(-820, -230) : r.range(330, 1300), z = r.range(-1900, 1150), h = heightOf(x, z), drop = Math.abs(heightOf(x + 14, z) - h) + Math.abs(heightOf(x, z + 14) - h); if (drop > 46 || (drop < 13 && r.next() > (cold ? 0.05 : 0.03))) continue; if (h < -6) continue; const big = (cold ? 3 : 4) + (cold ? 13 : 20) * r.next() ** 4; blocks.push(new THREE.Matrix4().compose(V(x, h + big * 0.1, z), turn.setFromEuler(new THREE.Euler(r.range(-0.35, 0.35), r.range(0, 6.3), r.range(-0.35, 0.35))).clone(), V(big, big * r.range(0.7, drop > 20 ? 2.6 : 1.3), big * r.range(0.6, 1)))); }
  const trees = []; for (let i = 0; i < 60000 && trees.length < 7000; i++) { const x = r.range(-330, 330), z = 1000 - 3400 * r.next() ** 1.4; if (Math.abs(x) < 128 || river(x, z) < 74 || folds(x * 0.009 + 5, z * 0.009) < 0.47) continue; const a = x + sway(z); if (a < -300 || a > 260) continue; const size = 7 + 10 * r.next() ** 2; trees.push(new THREE.Matrix4().compose(V(x, heightOf(x, z) - 1, z), turn.setFromAxisAngle(up, r.range(-0.25, 0.25)).clone(), V(size, size * r.range(0.9, 1.5), size))); }
  const crown = (y, w, x) => new THREE.SphereGeometry(w, 10, 2, 0, 6.2832, 0, 1.2).scale(1, 0.5, 1).translate(0, -w * 0.2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, lean)).translate(x, y, -x), tree = parts([new THREE.CylinderGeometry(0.035, 0.07, 1.5, 5, 1, true).translate(0, 0.75, 0), 0], [crown(1.62, 0.72, 0.1), 1], [crown(1.2, 0.5, -0.3), 1], [crown(1.0, 0.36, 0.34), 1]);
  // falls: a sheet before the ice from its lip to its foot
  const position = [], on = [], index = []; for (const [z, wide] of FALLS) { let x = -900; while (x < -250 && !(heightOf(x, z) > 90 && heightOf(x + 16, z) < heightOf(x, z) - 26 && heightOf(x + 60, z) < 90)) x += 4; const lip = heightOf(x, z), base = position.length / 3; for (let k = 0; k <= 40; k++) for (let i = 0; i <= 12; i++) { const u = i / 12, t = k / 40, y = lip + 4 - (lip + 8) * Math.max(0, t - 0.12) / 0.88; let q = x - 60 * (0.12 - Math.min(t, 0.12)) / 0.12; while (heightOf(q, z + (u - 0.5) * wide) > y - 3 && q < x + 130) q += 5; position.push(q + 7, y, z + (u - 0.5) * wide * (1 + 0.5 * t)); on.push(u, t * lip, wide, 0); if (k < 40 && i < 12) { const a = base + k * 13 + i; index.push(a, a + 13, a + 1, a + 13, a + 14, a + 1); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('aOn', new THREE.Float32BufferAttribute(on, 4)); g.setIndex(index); g.computeVertexNormals();
  const b = builder(); track(b); city(b, r);
  const built = b.mesh(builtPaint(AIR, s.uniforms, [0.2, 0.2, 0.19], { shadow: SHADOW_TWO, kinds: KINDS, stain: 'c = mix(c, c * vec3(0.55, 0.42, 0.34) + vec3(0.05, 0.02, 0.01), smoothstep(0.52, 0.7, streak * 0.6 + wear * 0.5) * 0.5);', lamps: 'vec3 lampOn(vec3 at, vec3 f) { float y = at.y - 82.0; return vec3(1.5, 0.8, 0.34) * smoothstep(40.0, -110.0, at.x) * (exp(-abs(y) / 16.0) * 0.7 + 0.1) * step(at.z, 40.0); }' }));
  const puffs = []; for (let k = 0; k < 46; k++) { const t = r.next(), x = 430 + 620 * t, z = 108 - 190 * Math.max(0, t - 0.3) + r.range(-40, 40), q = k / 46; puffs.push([x - 60 * q, 20 + 330 * q * (0.5 + 0.5 * t), z, 70 + 130 * q, 60 + 90 * q]); } for (const [z, w] of FALLS) for (let k = 0; k < 3; k++) puffs.push([-395 + 20 * k - sway(z), 14 + 15 * k, z, w * 0.7, w * 0.45]); for (let k = 0; k < 40; k++) { const z = 700 - 3000 * r.next(); puffs.push([r.range(-330, 260), 12 + 10 * r.next(), z, 90 + 90 * r.next(), 13 + 14 * r.next()]); }
  const steam = s.soft(puffs, AIR, 'float warm = smoothstep(200.0, 420.0, vAt.x); vec3 air = textureLod(uSky, normalize(vec3(vAt.x - cameraPosition.x, 30.0, vAt.z - cameraPosition.z)), 5.0).rgb; air = min(air, vec3(0.64, 0.45, 0.24)); c = mix(mix(vec3(0.2, 0.28, 0.3), air, 0.5) * (0.7 + 0.6 * n), vec3(0.95, 0.68, 0.42) * (0.2 + 1.1 * n), warm); a *= mix(0.24, 0.5, warm);');
  const casts = [land, built, s.many(parts([new THREE.DodecahedronGeometry(1, 0), 0]), blocks, LAND, loose), s.many(tree, trees, TREE, {}, THREE.DoubleSide)], fall = new THREE.Mesh(g, s.paint(FALL, undefined, {}, THREE.DoubleSide));
  object.add(...casts, water, fall, steam);
  return s.place(object, casts, [land]);
}
