// Drafts only (see index.js): the Bloom's own world. A wood of bone spires over terraces of pale shell, whose pools of acid
// green light it from below, and at its end one vast shell standing open, chamber within chamber.
import * as THREE from 'three';
import { createRng } from '../../core/rng.js';
import { createCubeBake } from '../cubebake.js';
import { uNoise } from '../roguenoise.js';
import { OUT, PARS, SHADOW_TWO, sunPicture } from './kit.js';
import { V, ease, folds, groundOf, hash, noise } from './shapes.js';

const SUN = V(-0.82, 0.4, 0.36).normalize(), TAU = Math.PI * 2, mix = (a, b, t) => a + (b - a) * t;
/** One landing's numbers: where the great shell stands, how far back it leans and turns, its size; the terraces' step; how many spires. */
const PLAN = { shell: [20, 440, -1380], lean: 0.6, yaw: 0.16, wide: 720, grow: 3, turns: 3.3, mouth: 2.15, hall: 2.7, rooms: 17, step: 34, spires: 190, far: 850, seed: 31 };

const SKY = /* glsl */ `
varying vec3 vDir;
${PARS}
float gas(vec3 p) { return fbm(p) * 0.68 + 0.32 * fbm(p * 3.7 + 4.0); }
/** One of the two rings, seen from the ground of the world it goes round: how far out of it a look falls, in the world's own radii. */
vec2 ringAt(vec3 d, vec3 n) { float e = dot(d, n), t = -n.y / (abs(e) < 1e-4 ? 1e-4 : e); return vec2(length(d * t + vec3(0.0, 1.0, 0.0)), step(0.0, t)); }
void main() {
  vec3 d = normalize(vDir); float up = max(d.y, 0.0), s = max(dot(d, uSunWay), 0.0);
  vec3 p = d * vec3(1.5, 2.6, 1.5); p += 1.3 * (vec3(fbm(p + 1.0), fbm(p + 5.0), fbm(p + 9.0)) - 0.5); float a = gas(p * 1.1 + 2.0), b = gas(p * 1.7 + 11.0), c0 = gas(p * 0.8 + 23.0), lit = smoothstep(-0.07, 0.09, a - gas(p * 1.1 + 2.0 + uSunWay * 0.13));
  vec3 c = mix(vec3(0.19, 0.105, 0.24), vec3(0.035, 0.016, 0.075), smoothstep(0.0, 0.75, pow(max(up, 0.0), 0.7)));
  c = mix(c, vec3(0.42, 0.17, 0.44) * (0.45 + 0.9 * lit), smoothstep(0.43, 0.66, a) * 0.85);
  c = mix(c, vec3(0.16, 0.5, 0.2) * (0.35 + 0.9 * lit), smoothstep(0.49, 0.68, b) * 0.85 * smoothstep(0.02, 0.2, up));
  c += vec3(0.5, 0.85, 0.3) * pow(max(smoothstep(0.5, 0.72, b) * smoothstep(0.46, 0.62, a), 0.0), 2.0) * 0.6; c *= 0.55 + 0.75 * smoothstep(0.36, 0.6, c0);
  float star = n3(d * 260.0); c += vec3(0.85, 0.8, 1.0) * smoothstep(0.94, 1.0, star) * smoothstep(0.25, 0.7, up) * (1.0 - smoothstep(0.42, 0.6, a));
  for (int i = 0; i < 2; i++) { vec2 r = ringAt(d, i == 0 ? normalize(vec3(0.34, 0.5, 0.8)) : normalize(vec3(-0.34, 0.6, 0.72))); float x = i == 0 ? (r.x - 1.72) / 0.5 : (r.x - 2.75) / 0.42; if (r.y < 0.5 || x < 0.0 || x > 1.0) continue;
    float band = (0.3 + 0.7 * smoothstep(0.25, 0.7, n3(vec3(x * 7.0, 3.0 + float(i), 1.0)))) * (0.7 + 0.45 * n3(vec3(x * 34.0, 7.0, 2.0))) * (0.85 + 0.3 * n3(vec3(x * 110.0, 3.0, 2.0))), gap = 1.0 - 0.9 * smoothstep(0.035, 0.015, abs(x - 0.62)), edge = smoothstep(0.0, 0.04, x) * smoothstep(1.0, 0.95, x);
    c = mix(c, (i == 0 ? vec3(0.52, 0.38, 0.46) : vec3(0.24, 0.42, 0.22)) * (0.3 + 0.8 * band * band), min(band * 1.5, 1.0) * gap * edge * smoothstep(0.02, 0.2, d.y) * (i == 0 ? 0.94 : 0.8)); }
  c = mix(c, vec3(0.27, 0.2, 0.27), pow(max(1.0 - up, 0.0), 16.0) * 0.8); c += vec3(0.5, 0.34, 0.42) * 0.3 * pow(max(s, 0.0), 9.0) + vec3(1.0, 0.92, 0.84) * (0.22 * pow(max(s, 0.0), 90.0) + 1.6 * smoothstep(0.9993, 0.9996, s));
  gl_FragColor = vec4(c, 1.0);
}`;

/** What every surface here shares: the pools' light from below (the ground's own map, read coarse), the air, and how bone takes light. */
const HALF = 1650, AIR = /* glsl */ `
uniform sampler2D uLand;
const vec3 ACID = vec3(0.4, 1.0, 0.1);
vec2 landAt(vec2 p) { return p / ${HALF * 2}.0 + 0.5; }
float poolsBy(vec2 p, float wide) { vec2 u = landAt(p); vec2 in2 = smoothstep(vec2(0.0), vec2(0.08), u) * smoothstep(vec2(1.0), vec2(0.92), u); return mix(0.22, smoothstep(0.0, 0.55, textureLod(uLand, u, wide).b), in2.x * in2.y); }
vec3 hazed(vec3 lit, vec3 at) {
  vec3 w = at - cameraPosition; float l = length(w); w /= l;
  vec3 air = textureLod(uSky, normalize(vec3(w.x, 0.04 + max(w.y, 0.0) * 0.6, w.z)), 5.0).rgb, c = mix(lit, air, 1.0 - exp(-max(l - 250.0, 0.0) / 5200.0));
  float far = min(l, 2600.0), sum = 0.0; for (int i = 0; i < 4; i++) { float q = far * (float(i) + 0.5) / 4.0; vec3 p = cameraPosition + w * q; sum += exp(-max(p.y - 20.0, 0.0) / 75.0) * poolsBy(p.xz, 7.0); }
  return c + vec3(0.17, 0.42, 0.1) * sum * 0.25 * (1.0 - exp(-far / 1500.0)) * 0.3;
}
vec3 lightOn(vec3 c, float sun, vec3 f) { return c * (vec3(1.6, 1.4, 1.12) * sun + mix(vec3(0.045, 0.028, 0.075), vec3(0.13, 0.1, 0.22), f.y * 0.5 + 0.5)); }
vec3 fromPools(vec3 at, vec3 f, float base) { float y = max(at.y - base, 0.0); return ACID * poolsBy(at.xz + f.xz * 40.0, 5.5) * (0.62 - 0.38 * f.y) * (0.95 * exp(-y / 38.0) + 0.14 * exp(-y / 170.0)); }
`;
const HEAD = `varying vec3 vAt, vFace; varying vec2 vU, vShape; varying vec4 vOn;\n${PARS}\n${SHADOW_TWO}\n${AIR}\n`;

/** Bone, horn and shell, in the world or set down many times; `aOn`: seed, kind (0 horn, 1 the great shell within, 2 its worn rim, 3 its back), how lit, the ground under it; `aShape`: its own light, how deep a fold. */
const PUT = /* glsl */ `
attribute vec4 aOn; attribute vec2 aShape; varying vec3 vAt, vFace; varying vec2 vU, vShape; varying vec4 vOn;
void main() {
  mat4 m = modelMatrix;
  #ifdef USE_INSTANCING
  m = m * instanceMatrix;
  #endif
  vAt = (m * vec4(position, 1.0)).xyz; vFace = mat3(m) * normal; vU = uv; vShape = aShape; vOn = aOn; gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0);
}`;
const BONE = /* glsl */ `${HEAD}
float skin(vec3 p) { return n3(p) + 0.5 * n3(p * 2.7 + 4.0); }
void main() {
  vec3 f = normalize(vFace) * (gl_FrontFacing ? 1.0 : -1.0), e = vAt - cameraPosition; vec3 f0 = f; float l = length(e), kind = vOn.y, near = exp(-l / 900.0); e /= l;
  float size = kind > 0.5 ? 0.035 : 0.05; vec3 q = vAt * size, o = vec3(0.35, 0.0, 0.0); float at0 = skin(q); vec3 g = vec3(skin(q + o.xyy), skin(q + o.yxy), skin(q + o.yyx)) - at0; f = normalize(f - (g - f * dot(g, f)) * (kind > 1.5 && kind < 2.5 ? 1.5 : 0.55) * (0.25 + 0.75 * near));
  // it grew a little at a time: fine lines all the way up, and broad ones between good years and poor
  float fine = sin(vU.y * 1.9 + 3.0 * at0), broad = n3(vec3(vU.y * 0.045, vOn.x * 40.0, 2.0)), fold = clamp(vShape.y, 0.0, 1.0);
  vec3 c = mix(vec3(0.5, 0.44, 0.36), vec3(0.76, 0.71, 0.6), broad); c = mix(c, vec3(0.24, 0.1, 0.24), fold * 0.8); c *= 0.95 + 0.05 * fine * near; c = mix(c, vec3(0.33, 0.2, 0.34), smoothstep(0.5, 0.85, n3(vAt * 0.013 + vOn.x * 9.0)) * 0.5);
  if (kind > 1.5 && kind < 2.5) { float bed = n3(vec3(vU.x * 0.0016, vU.y * 0.19, 5.0)) * 0.6 + 0.4 * n3(vec3(vU.x * 0.005, vU.y * 0.55, 8.0)); c = mix(vec3(0.25, 0.15, 0.24), vec3(0.72, 0.62, 0.5), smoothstep(0.32, 0.62, bed)) * (0.72 + 0.4 * at0); }
  if (kind > 0.5 && kind < 1.5) { float r = smoothstep(0.3, 0.7, n3(vec3(vU.y * 0.06, vU.x * 0.01, 4.0))); c = mix(c, mix(vec3(0.5, 0.3, 0.54), vec3(0.3, 0.58, 0.36), r), 0.72); }
  float sun = max(dot(f, uSunWay), 0.0); sun = sun > 0.0 ? sun * smoothstep(0.0, 0.22, dot(f0, uSunWay)) * sunAt(vAt + f0 * 6.0) : 0.0;
  vec3 lit = lightOn(c, sun, f) * (1.0 - 0.6 * fold); lit += c * fromPools(vAt, f, vOn.w) * 2.2;
  // polished where it is smooth: the sky in it at a slant, green and plum by turns
  float slant = pow(clamp(1.0 + dot(e, f), 0.0, 1.0), 3.0); lit += textureLod(uSky, reflect(e, f), 4.0).rgb * (0.07 + 0.4 * slant) * (kind > 1.5 ? 0.25 : 1.0); lit += vec3(0.9, 0.86, 0.78) * pow(max(dot(reflect(e, f), uSunWay), 0.0), 26.0) * sun * (kind > 1.5 ? 0.0 : 0.3);
  // its own light, through it and out of it
  float glow = vShape.x * vOn.z; lit += c * ACID * glow * 0.75 * (0.6 + 0.6 * at0) + ACID * pow(max(glow, 0.0), 2.0) * 0.26;
  gl_FragColor = vec4(hazed(held(lit), vAt) + vec3(0.5, 1.0, 0.2) * max(glow - 1.0, 0.0) * 0.6, 1.0); ${OUT}
}`;

/** The ground: shell, laid down in terraces with a worn lip to each, and the pools they hold. */
const LAND = /* glsl */ `${HEAD}
void main() {
  vec3 e = vAt - cameraPosition; float l = length(e); e /= l; vec2 u = landAt(vAt.xz); bool in2 = all(greaterThan(u, vec2(0.004))) && all(lessThan(u, vec2(0.996)));
  vec4 land = in2 ? texture2D(uLand, u) : vec4(0.0, 0.0, 0.0, 0.3); vec3 f = in2 ? normalize(vec3(land.r, sqrt(max(1.0 - dot(land.rg, land.rg), 0.02)), land.g)) : normalize(vFace);
  vec3 s = (uIn * vec4(vAt, 1.0)).xyz; float turn = atan(s.y, s.x); float rim = ${PLAN.wide}.0 * pow(max(${PLAN.grow}.0, 0.0), -mod(turn - ${PLAN.mouth}, 6.283185) / 6.283185); vec3 o = s / (rim * vec3(1.02, 1.02, 0.5)); if (s.z < 0.0 && dot(o, o) < 1.0) discard;
  float near = exp(-l / 700.0), water = smoothstep(0.02, 0.05, land.b), rise = clamp(land.a, 0.0, 1.0), a = n3(vAt * 0.06), b = n3(vAt * 0.21 + 3.0); vec3 q = vAt * vec3(0.16, 0.025, 0.16);
  float bed = n3(vec3(vAt.y * 0.34, vAt.xz * 0.004)) * 0.6 + 0.4 * n3(vec3(vAt.y * 0.95, vAt.xz * 0.007)), flute = n3(vec3(vAt.xz * 0.16, vAt.y * 0.025)), high = fract(vAt.y / ${PLAN.step}.0 + 0.02);
  vec3 c = mix(vec3(0.5, 0.45, 0.4), vec3(0.72, 0.69, 0.6), smoothstep(0.25, 0.75, n3(vec3(vAt.xz * 0.011, 1.0)))) * (0.94 + 0.1 * a); c = mix(c, vec3(0.5, 0.54, 0.47), smoothstep(0.5, 0.75, n3(vec3(vAt.xz * 0.02, 7.0))) * 0.4 * (1.0 - rise));
  c = mix(c, mix(vec3(0.2, 0.12, 0.23), c * 1.08, smoothstep(0.3, 0.62, bed) * 0.75 + 0.25 * smoothstep(0.3, 0.6, flute)), rise * 0.9); c *= mix(1.0, smoothstep(0.0, 0.35, high) * 0.6 + 0.4, rise);
  if (!in2) c = mix(c, vec3(0.4, 0.3, 0.42), 0.35);
  vec3 g = vec3(n3(vAt * 0.21 + vec3(0.3, 0.0, 0.0) + 3.0) - b, 0.0, n3(vAt * 0.21 + vec3(0.0, 0.0, 0.3) + 3.0) - b) + rise * 1.4 * vec3(n3(q + vec3(0.3, 0.0, 0.0)) - n3(q), 0.0, n3(q + vec3(0.0, 0.0, 0.3)) - n3(q)); f = normalize(f - g * 1.1 * near);
  float sun = max(dot(f, uSunWay), 0.0); sun = sun > 0.0 ? sun * sunAt(vAt + vec3(0.0, 2.0, 0.0)) : 0.0; vec3 lit = lightOn(c, sun, f);
  float by = poolsBy(vAt.xz, 3.5); lit += c * ACID * (0.14 + 0.95 * rise) * by + c * ACID * (in2 ? 0.0 : smoothstep(0.55, 0.75, n3(vec3(vAt.xz * 0.0024, 6.0))) * 1.1);
  if (water > 0.0) {
    float deep = clamp(land.b, 0.0, 1.0); vec2 r = (vec2(n3(vec3(vAt.xz * vec2(0.13, 0.3), uTime * 0.4)), n3(vec3(vAt.xz * vec2(0.13, 0.3) + 40.0, uTime * 0.4))) + 0.6 * vec2(n3(vec3(vAt.xz * vec2(0.5, 0.9), uTime * 0.7)), n3(vec3(vAt.xz * vec2(0.5, 0.9) + 20.0, uTime * 0.7))) - 0.8) * 0.045 * near; vec3 up = normalize(vec3(r.x, 1.0, r.y)), back = reflect(e, up); back.y = abs(back.y); float slant = 0.05 + 0.95 * pow(clamp(1.0 + dot(e, up), 0.0, 1.0), 3.6);
    // bright over the shallows, where the lit shell lies just under; dark and clear where it is deep, with slow veils of light far down
    vec2 w = vAt.xz * 0.006; w += 1.6 * vec2(fbm(vec3(w, 2.0 + uTime * 0.01)), fbm(vec3(w + 9.0, 5.0))); float veil = smoothstep(0.42, 0.72, fbm(vec3(w * 1.7 - e.xz * 0.35, 8.0))), d2 = clamp(deep + 0.35 * (fbm(vec3(vAt.xz * 0.02, 4.0)) - 0.5), 0.0, 1.0);
    vec3 glow = mix(vec3(0.62, 1.0, 0.16), vec3(0.14, 0.46, 0.04), smoothstep(0.0, 0.3, d2)); glow = mix(glow, vec3(0.008, 0.075, 0.035), smoothstep(0.2, 0.85, d2)) + vec3(0.2, 0.55, 0.05) * veil * smoothstep(0.1, 0.6, d2) * 0.6;
    lit = mix(lit, mix(glow, textureLod(uSky, back, 4.0).rgb * 1.7, min(slant * 1.5, 0.92)), water) + vec3(1.0, 0.95, 0.85) * pow(max(dot(back, uSunWay), 0.0), 90.0) * water * 0.12;
  }
  gl_FragColor = vec4(hazed(held(lit), vAt), 1.0); ${OUT}
}`.replace('void main', 'uniform mat4 uIn;\nvoid main');

// ---- the great shell ----
const lean = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-PLAN.lean, PLAN.yaw, 0, 'YXZ')).setPosition(...PLAN.shell), IN = lean.clone().invert(), END = PLAN.turns * TAU;
/** How far out the shell's wall is after `t` of its turning, and where a place on it lies: across the cut by `r`, `w` out of it. */
const wall = (t) => PLAN.wide * PLAN.grow ** ((t - END) / TAU), angle = (t) => PLAN.mouth + END - t, shellAt = (t, r, w) => V(Math.cos(angle(t)) * r, Math.sin(angle(t)) * r, w).applyMatrix4(lean);

/** A sheet of `n` by `m` points, `at(i/n, j/m)` answering [place, u, v, light, fold]. */
function sheets() {
  const P = [], U = [], O = [], S = [], I = [];
  return {
    lay(n, m, seed, kind, lit, at) { const from = P.length / 3; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const [p, u, v, glow = 0, fold = 0] = at(i / n, j / m); P.push(p.x, p.y, p.z); U.push(u, v); O.push(seed, kind, lit, 92); S.push(glow, fold); } for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = from + i * (m + 1) + j; I.push(a, a + 1, a + m + 1, a + 1, a + m + 2, a + m + 1); } },
    mesh(material) { const g = new THREE.BufferGeometry(); for (const [name, data, n] of [['position', P, 3], ['uv', U, 2], ['aOn', O, 4], ['aShape', S, 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(data, n)); g.setIndex(I); g.computeVertexNormals(); return new THREE.Mesh(g, material); },
  };
}

function greatShell(r, material) {
  const s = sheets(), from = TAU * 0.35, thick = (t) => 0.03 * wall(t), inner = (t) => wall(t - TAU) + thick(t - TAU) * 0.6, outer = (t) => wall(t) - thick(t) * 0.6, deep = 0.9, last = END - PLAN.hall, each = TAU / PLAN.rooms;
  // the lights of its rooms: each its own, and the hall at its mouth lit from far inside
  const bright = (t) => t > last ? 0.8 * (1 - ease(last, END - 0.9, t)) ** 1.5 : 0.5 + 0.8 * hash(Math.floor((last - t) / each), 7), lines = (t) => 1 - 0.012 * Math.max(0, Math.sin(t * 46)) ** 2;
  s.lay(900, 22, 0.3, 1, 1, (i, j) => { const t = mix(from, END, i), a = inner(t), b = outer(t), h = (b - a) / 2, f = j * Math.PI, e = Math.sin(f); return [shellAt(t, (a + b) / 2 + h * Math.cos(f) * lines(t), -h * deep * e * lines(t)), t * wall(t), j * h * 3, bright(t) * e ** 2.2, 0.95 * e]; });
  // the cut edge of its wall, rounded, all the way in
  s.lay(900, 6, 0.5, 0, 0, (i, j) => { const t = mix(from - TAU, END - TAU, i), h = thick(t), f = j * Math.PI; return [shellAt(t, wall(t) + h * 0.62 * Math.cos(f), h * 0.9 * Math.sin(f) - h * 0.05), j, t * wall(t) * 0.2]; });
  // the walls between its rooms, each a dish turned to the mouth
  for (let t0 = last, k = 0; t0 > from + 0.5; t0 -= each, k++) { const a = inner(t0), b = outer(t0), h = (b - a) / 2, th = thick(t0) * 0.42 / wall(t0); for (const side of [-1, 1]) s.lay(20, 10, 0.1 * k, 1, 1, (i, j) => { const q = -1 + 2 * i, e = j, d = 1 - q * q, t = t0 - 0.62 * each * d * (1 - 0.3 * e * e) + side * th, A = inner(t), B = outer(t); return [shellAt(t, (A + B) / 2 + ((B - A) / 2) * q, -h * deep * Math.sqrt(d) * e), q * h, e * h, bright(t0 + side * each * 0.5) * e ** 2, 0.8 * e]; });
    s.lay(20, 4, 0.1 * k, 0, 0, (i, j) => { const q = -1 + 2 * i, d = 1 - q * q, f = j * Math.PI, t = t0 - 0.62 * each * d + th * Math.cos(f); return [shellAt(t, (inner(t) + outer(t)) / 2 + ((outer(t) - inner(t)) / 2) * q, th * wall(t0) * 1.2 * Math.sin(f)), j, q * h]; }); }
  // one thread of light through them all
  s.lay(700, 7, 0.2, 1, 1.45, (i, j) => { const t = mix(from + 0.4, last + 0.45, i), a = inner(t), b = outer(t), h = (b - a) / 2, f = j * TAU, w = h * 0.03 * (1 - ease(last, last + 0.45, t) * 0.96); return [shellAt(t, (a + b) / 2 - h * 0.1 + w * Math.cos(f), -h * 0.42 + w * Math.sin(f)), i, j, 1 - 0.6 * ease(last - 1, last + 0.3, t)]; });
  // the rim of the last turn, worn like a cliff: beds, bites and fallen edges
  const open = END - TAU, bed = (v, n) => { const k = v * n, i = Math.floor(k); return (i + ease(0.55, 1, k - i)) / n; }, worn = (t, j) => bed(folds(t * 2.6 + 3, j * 1.7 + 2), 5) + 0.35 * (folds(t * 11, j * 5 + 9) - 0.5), edge = (t) => wall(t) * (1.05 + 0.1 * bed(folds(t * 3.1 + 30, 4), 4));
  s.lay(1100, 16, 0.7, 2, 0, (i, j) => { const t = mix(open, END, i), a = wall(t) - thick(t) * 0.6, b = edge(t), up = 0.12 * wall(t) * Math.sin(Math.PI * Math.min(1, 0.06 + j * 0.9)) ** 0.5 * (0.25 + 1.1 * worn(t, j)) * ease(0, 0.12, 1 - i + 0.03); return [shellAt(t, mix(a, b, j), up), t * wall(t), up + 30 * j, 0, 0.3 * (1 - worn(t, j))]; });
  // its back: one great whorl, ribbed
  s.lay(560, 26, 0.9, 3, 0, (i, j) => { const t = mix(open, END, i), R = edge(t), rib = Math.sin(t * 34) , f = j * Math.PI * 0.5; return [shellAt(t, R * Math.cos(f) * (1 + 0.012 * rib * Math.sin(2 * f)), 0.03 * R * (1 - j) - 0.52 * R * Math.sin(f) * (1 + 0.012 * rib)), j * R, t * R * 0.5, 0, 0.35 - 0.35 * rib]; });
  s.lay(12, 24, 0.9, 2, 0, (i, j) => { const f = j * Math.PI, a = inner(END), b = outer(END), h = (b - a) / 2, R = edge(END), F = Math.min(1, j * 1.08) * Math.PI * 0.5, p = shellAt(END, (a + b) / 2 + h * Math.cos(f), -h * deep * Math.sin(f)), q = shellAt(END, Math.max(a, R * Math.cos(F)), 0.03 * R * (1 - j) - 0.52 * R * Math.sin(F)); return [p.lerp(q, i).add(shellAt(END + 0.05 * Math.sin(Math.PI * i), 400, 0).sub(shellAt(END, 400, 0))), j * 900, i * 60]; });
  return s.mesh(material);
}

// ---- the ground ----
const cells = (x, z) => { const i = Math.floor(x), j = Math.floor(z); let near = 9; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const h = hash(i + a, j + b), g = hash(i + a + 57, j + b - 31), d = (i + a + 0.15 + 0.7 * h - x) ** 2 + (j + b + 0.15 + 0.7 * g - z) ** 2; if (d < near) near = d; } return Math.sqrt(near); };
/** The way in, winding a little: how far (x, z) is from it. */
const aside = (x, z) => Math.abs(x - 46 * Math.sin(z * 0.0031 + 0.6) - 20 * ease(0, -1300, z));
const slope = (x, z) => { const side = aside(x, z), off = Math.hypot(x, z + 500); return 90 * ease(980, -760, z) + 175 * ease(150, 1050, side) * (0.55 + 0.9 * noise(x * 0.0013 + 40, z * 0.0013 + 8)) + 56 * (noise(x * 0.0034 + 11, z * 0.0034 + 4) - 0.5) + 9 * noise(x * 0.011, z * 0.011) + 330 * ease(1500, 5200, off) * folds(x * 0.0006 + 9, z * 0.0006 + 3) ** 1.5 + 26 * cells(x / 165, z / 165); };
/** The ground at (x, z): [height, how deep a pool, how much of a step]. */
function laid(x, z) {
  const k = slope(x, z) / PLAN.step, L = Math.floor(k), f = k - L, lip = Math.exp(-(((f - 0.05) / 0.035) ** 2)) + Math.exp(-(((f - 1.05) / 0.035) ** 2)), dry = ease(0.56, 0.7, noiseOf(x, z) - 0.25 * ease(260, 60, aside(x, z)));
  return [L * PLAN.step + PLAN.step * ease(0.74, 1, f) + 2.4 * lip, Math.max(0, Math.min((f - 0.1) / 0.24, (0.74 - f) / 0.16)) * (1 - dry), ease(0.74, 0.86, f) + 0.5 * lip];
}
const noiseOf = (x, z) => folds(x * 0.0042 + 71, z * 0.0042 + 13), heightAt = (x, z) => laid(x, z)[0];
function landMap(side = 1792) {
  const high = new Float32Array(side * side), pool = new Float32Array(side * side), step = new Float32Array(side * side), d = (HALF * 2) / side, data = new Uint16Array(side * side * 4), to = THREE.DataUtils.toHalfFloat;
  for (let j = 0, k = 0; j < side; j++) for (let i = 0; i < side; i++, k++) [high[k], pool[k], step[k]] = laid((i + 0.5) * d - HALF, (j + 0.5) * d - HALF);
  for (let j = 0; j < side; j++) for (let i = 0; i < side; i++) { const k = j * side + i, x = (high[i ? k - 1 : k] - high[i < side - 1 ? k + 1 : k]) / (2 * d), z = (high[j ? k - side : k] - high[j < side - 1 ? k + side : k]) / (2 * d), n = Math.hypot(x, 1, z); data.set([to(x / n), to(z / n), to(Math.min(1, pool[k])), to(Math.min(1, step[k]))], k * 4); }
  return Object.assign(new THREE.DataTexture(data, side, side, THREE.RGBAFormat, THREE.HalfFloatType), { minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: 8, needsUpdate: true });
}

// ---- the wood ----
/** What grows here, each from its foot (0) to its top (1): how wide round it at `a`, by how much it bends, [its light, its folds]. */
const GROWN = {
  // stacked turns, like a tall sea shell's
  turret: { bend: 0.05, wide: (y, a) => { const k = 8 * (1 - (1 - y) ** 1.5) + a / TAU, f = k - Math.floor(k); return 0.112 * (1 - y) ** 0.92 * (0.8 + 0.3 * ease(0, 0.3, f) * (1 - 0.62 * f)) + 0.006; }, shape: (y, a) => { const k = 8 * (1 - (1 - y) ** 1.5) + a / TAU, f = k - Math.floor(k); return [ease(0.62, 1, y) * 0.9 + 0.35 * ease(0.16, 0, f) * ease(0.2, 0.6, y), 1 - ease(0, 0.3, f) * ease(1, 0.86, f)]; } },
  // a horn with a slow twist
  twist: { bend: 0.16, wide: (y, a) => (0.1 * (1 - y) ** 0.8 + 0.012) * (1 + 0.14 * Math.cos(5 * (a + y * 5.5))) + 0.05 * (1 - y) ** 14, shape: (y, a) => [ease(0.7, 1, y) * 0.9, 0.5 - 0.5 * Math.cos(5 * (a + y * 5.5))] },
  // a horn that opens at the top, ribbed, a light in its cup
  cup: { bend: 0.1, cup: 0.3, wide: (y, a) => (0.062 + 0.05 * (1 - y) ** 5 + 0.13 * y ** 5) * (1 + 0.06 * Math.cos(10 * a)) * (1 + 0.05 * Math.cos(5 * a) * y ** 6), shape: (y, a) => [0.3 * ease(0.8, 1, y), 0.5 - 0.5 * Math.cos(10 * a)] },
};
/** One of them as a surface, a unit high, `n` rings of `m`. */
function grown({ bend, wide, shape, cup = 0 }, n, m) {
  const P = [], U = [], S = [], I = [], rows = cup ? n + Math.round(n * 0.3) : n;
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= m; j++) { const a = (j / m) * TAU, inside = i > n, q = inside ? (i - n) / (rows - n) : 0, y = inside ? 1 - cup * q : i / n, R = (inside ? wide(y, a) * (q === 1 ? 0.02 : 0.95 - 0.12 * q) : wide(y, a)) * (!cup && i === n ? 0.05 : 1), [glow, fold] = inside ? [0.35 + 1.25 * q, 0.3] : shape(y, a); P.push(Math.sin(a) * R + bend * y * y, y + (cup && y > 0.97 ? 0.012 * Math.cos(5 * a) : 0), Math.cos(a) * R); U.push(a * 20, y * 260); S.push(glow, fold); }
  for (let i = 0; i < rows; i++) for (let j = 0; j < m; j++) { const k = i * (m + 1) + j; I.push(k, k + 1, k + m + 1, k + 1, k + m + 2, k + m + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aShape', new THREE.Float32BufferAttribute(S, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}
function wood(r, material) {
  const near = [], far = [], tips = [], keys = Object.keys(GROWN), q = new THREE.Quaternion(), m4 = () => new THREE.Matrix4(), shellFrom = (x, z) => Math.hypot(x - PLAN.shell[0], (z - PLAN.shell[2] + 120) * 1.15);
  const plant = (list, kind, x, z, tall, stout, lit) => { const y = heightAt(x, z) - 8 - 0.035 * tall, yaw = r.next() * TAU, m = m4().compose(V(x, y, z), q.setFromEuler(new THREE.Euler(r.range(-0.07, 0.07), yaw, r.range(-0.07, 0.07))), V(tall * stout, tall, tall * stout)); list.push([kind, m, [r.next(), 0, lit, y + 8 + 0.035 * tall]]); return V(GROWN[kind].bend, GROWN[kind].cup ? 1 : 0.985, 0).applyMatrix4(m); };
  const clump = (list, x, z, big, stout = 1) => { const kind = keys[Math.floor(r.next() ** 1.2 * 3) % 3], short = kind === 'cup' ? 0.62 : 1; const tip = plant(list, kind, x, z, big * short, stout * (kind === 'cup' ? 1.5 : 1), r.range(0.5, 1)); if (list === near) tips.push(tip); for (let k = 0, n = list === near ? 2 + Math.floor(r.next() * 3) : 1; k < n; k++) { const a = r.next() * TAU, d = big * r.range(0.13, 0.24) * stout; plant(list, keys[Math.floor(r.next() * 3)], x + Math.sin(a) * d, z + Math.cos(a) * d, big * r.range(0.2, 0.52), stout * 1.15, r.range(0.5, 1)); } };
  // the gate on either hand as one arrives, then stands of them with room between
  for (const [x, z, h] of [[-225, 330, 430], [262, 250, 380], [-330, -60, 520], [350, -210, 560], [-430, -430, 430]]) clump(near, x, z, h, 1.05);
  for (let k = 0, tries = 0; k < PLAN.spires / 4 && tries < 6000; tries++) { const x = r.range(-1500, 1500), z = r.range(-1500, 1150); if (aside(x, z) < 210 + 90 * r.next() || shellFrom(x, z) < 860 || folds(x * 0.003 + 5, z * 0.003 + 50) < 0.47 || tips.some((t) => Math.hypot(t.x - x, t.z - z) < 130)) continue; clump(near, x, z, r.range(230, 520)); k++; }
  for (let k = 0; k < PLAN.far / 2;) { const R = 1500 + 6500 * r.next() ** 1.5, a = r.next() * TAU, x = Math.sin(a) * R, z = Math.cos(a) * R - 400; if (folds(x * 0.0016 + 5, z * 0.0016 + 50) < 0.44 || shellFrom(x, z) < 950) continue; clump(far, x, z, r.range(240, 640), 1.15); k++; }
  // small ones along the shores
  for (let k = 0, tries = 0; k < 420 && tries < 20000; tries++) { const x = r.range(-900, 900), z = r.range(-900, 1000), [, pool, rise] = laid(x, z); if (pool > 0.5 || rise > 0.4 || shellFrom(x, z) < 760 || folds(x * 0.012 + 5, z * 0.012 + 50) < 0.5) continue; plant(far, keys[Math.floor(r.next() * 3)], x, z, 14 + 52 * r.next() ** 2, r.range(1.3, 2), r.range(0.6, 1.2)); k++; }
  const meshes = []; for (const [list, n, m] of [[near, 46, 20], [far, 14, 10]]) for (const kind of keys) { const all = list.filter((i) => i[0] === kind), g = grown(GROWN[kind], n, kind === 'cup' && n > 20 ? 30 : m), mesh = new THREE.InstancedMesh(g, material, all.length); g.setAttribute('aOn', new THREE.InstancedBufferAttribute(new Float32Array(all.flatMap((i) => i[2])), 4)); all.forEach((i, k) => mesh.setMatrixAt(k, i[1])); mesh.userData.near = list === near; meshes.push(mesh); }
  return { meshes, tips };
}

/** Lines that always face the eye: `add([places], wide, seed)`. `uv`: along it in units, across it. */
function lines() {
  const P = [], T = [], U = [], O = [], I = [];
  return {
    add(pts, wide, seed, kind = 0) { let run = 0; const all = pts.reduce((a, p, i) => a + (i ? p.distanceTo(pts[i - 1]) : 0), 0); pts.forEach((p, i) => { const t = pts[Math.min(i + 1, pts.length - 1)].clone().sub(pts[Math.max(i - 1, 0)]).normalize(), k = P.length / 3; if (i) run += p.distanceTo(pts[i - 1]); for (const e of [-1, 1]) { P.push(p.x, p.y, p.z); T.push(t.x, t.y, t.z); U.push(run, e); O.push(seed, kind, run / all, wide); } if (i) I.push(k - 2, k - 1, k, k - 1, k + 1, k); }); },
    mesh(material) { const g = new THREE.BufferGeometry(); for (const [name, data, n] of [['position', P, 3], ['normal', T, 3], ['uv', U, 2], ['aOn', O, 4]]) g.setAttribute(name, new THREE.Float32BufferAttribute(data, n)); g.setIndex(I); const m = new THREE.Mesh(g, material); m.renderOrder = 120; return m; },
  };
}
const LINE = 'attribute vec4 aOn; varying vec3 vAt, vFace; varying vec2 vU, vShape; varying vec4 vOn; void main() { vec3 e = position - cameraPosition; float l = length(e), w = aOn.y > 0.5 ? aOn.w : max(aOn.w, l * 0.0011); vAt = position + normalize(cross(normal, e)) * uv.y * w; vFace = normal; vU = uv; vShape = vec2(aOn.w / w, 0.0); vOn = aOn; gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }';
const THREAD = `${HEAD}\nvoid main() { float l = distance(vAt, cameraPosition), pearl = pow(max(0.5 + 0.5 * cos(vU.x * 0.21 + vOn.x * 20.0), 0.0), 24.0), run = pow(max(0.5 + 0.5 * cos(vU.x * 0.02 - uTime * 0.9 + vOn.x * 50.0), 0.0), 8.0), a = smoothstep(1.0, 0.2, abs(vU.y)); gl_FragColor = vec4(vec3(0.55, 1.0, 0.42) * (0.42 + 0.7 * run + 1.1 * pearl) * vShape.x, a * 0.9 * exp(-l / 2600.0)); ${OUT} }`;
const BREATH = `${HEAD}\nvoid main() { float s = n3(vec3(vU.x * 0.004 + uTime * 0.22, vU.y * 1.7 + vOn.x * 30.0, vOn.x * 9.0)) * 0.65 + 0.35 * n3(vec3(vU.x * 0.013 + uTime * 0.6, vU.y * 4.0, vOn.x * 17.0)), a = smoothstep(0.42, 0.72, s) * smoothstep(1.0, 0.3, abs(vU.y)) * smoothstep(0.0, 0.3, vOn.z) * smoothstep(1.0, 0.6, vOn.z); gl_FragColor = vec4(mix(vec3(0.6, 0.52, 0.66), vec3(0.45, 0.8, 0.35), vOn.z), a * 0.085); ${OUT} }`;
/** The webs: threads hung from top to top, and threads between those. */
function webs(tips, r) {
  const l = lines(), hang = (a, b, sag, n = 18) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return a.clone().lerp(b, t).add(V(0, -sag * 4 * t * (1 - t), 0)); });
  const near = (a) => tips.filter((b) => b !== a && b.distanceTo(a) < 460).sort((b, c) => b.distanceTo(a) - c.distanceTo(a)).slice(0, 3);
  for (const a of tips) { const to = near(a).map((b) => hang(a, b, a.distanceTo(b) * 0.17)); to.forEach((h, i) => { l.add(h, 0.75, r.next()); const o = to[i + 1]; if (o) for (const k of [5, 9, 13]) l.add(hang(h[k], o[k], h[k].distanceTo(o[k]) * 0.1, 8), 0.5, r.next()); }); }
  return l;
}

const MOTE = `attribute vec4 aSeed; uniform float uTime; varying vec2 vU; varying float vBy;
void main() { vec3 p = vec3(aSeed.x - 0.5, 0.0, aSeed.z - 0.5) * 2800.0 + vec3(0.0, 0.0, -350.0); p.y = 30.0 + aSeed.y * aSeed.y * 560.0; float t = uTime * 0.05 + aSeed.w * 60.0; p += vec3(sin(t + aSeed.x * 9.0), 0.5 * sin(t * 1.3 + aSeed.z * 7.0), cos(t * 0.8 + aSeed.y * 11.0)) * 34.0;
  vec3 e = p - cameraPosition; float l = length(e), size = (3.0 + 8.0 * aSeed.w * aSeed.w) * (0.85 + 0.15 * sin(uTime * 0.7 + aSeed.w * 90.0)); vU = position.xy * 2.0; vBy = exp(-l / 1700.0) * smoothstep(30.0, 110.0, l); vec4 v = viewMatrix * vec4(p, 1.0); v.xy += position.xy * size * 2.0; gl_Position = projectionMatrix * v; }`;
const LAMP = `varying vec2 vU; varying float vBy; void main() { float d = length(vU), core = smoothstep(0.34, 0.02, d), halo = pow(max(1.0 - d, 0.0), 2.6); gl_FragColor = vec4(vec3(0.62, 1.0, 0.4) * (core * 1.5 + halo * 0.5), (core + halo * 0.5) * vBy); ${OUT} }`;

/** Everything under one group: `object`, `update(time, camera)`; `bake(renderer)` once before. */
export function createBloomworld() {
  const r = createRng(PLAN.seed).fork('draft bloom world'), object = new THREE.Group(), uTime = { value: 0 }, ball = new THREE.SphereGeometry(1000, 48, 24);
  const sky = createCubeBake(ball, { vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: SKY, uniforms: { uNoise, uSunWay: { value: SUN }, uSky: { value: null }, uTime } }, null, { face: 2048, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const sun = sunPicture(SUN, V(0, 250, 100), 620), wide = sunPicture(SUN, V(0, 350, -900), 1500, 'Wide');
  const uniforms = { uNoise, uSky: { value: sky.texture }, uSunWay: { value: SUN }, uTime, uLand: { value: landMap() }, uIn: { value: IN }, ...sun.uniforms, ...wide.uniforms }, paint = (fragmentShader, vertexShader = PUT, more = {}) => new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, ...more }), bone = paint(BONE, PUT, { side: THREE.DoubleSide });
  const shell = greatShell(r, bone), { meshes, tips } = wood(r, bone), light = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending };
  const land = new THREE.Mesh(groundOf(heightAt, 420, 1500, 14000), paint(LAND, 'varying vec3 vAt, vFace; varying vec2 vU, vShape; varying vec4 vOn; void main() { vAt = position; vFace = normal; vU = uv; vShape = vec2(0.0); vOn = vec4(0.0); gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }'));
  // the air it draws in, over its lip and round into it
  const air = lines(); for (let k = 0; k < 18; k++) { const a = r.range(0.45, 0.95), out = r.range(0.3, 1.1), w0 = r.range(90, 260), seed = r.next(); air.add(Array.from({ length: 70 }, (_, i) => { const t = i / 69, T = mix(END + out, END - 2.5, t), R = wall(T) * mix(a, 0.68, t); return shellAt(T, R, mix(w0, -0.14 * wall(T), ease(0, 0.85, t))); }), r.range(26, 60), seed, 1); }
  const seeds = new Float32Array(1500 * 4).map(() => r.next()), motes = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: { uTime }, vertexShader: MOTE, fragmentShader: LAMP, ...light }), 1500); motes.geometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4)); motes.renderOrder = 121;
  const over = new THREE.Mesh(ball, new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms, vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0)).xyww; }', fragmentShader: `varying vec3 vDir;\n${PARS}\nvoid main() { gl_FragColor = vec4(textureLod(uSky, normalize(vDir), 0.0).rgb, 1.0); ${OUT} }` })); over.renderOrder = 100;
  object.add(shell, ...meshes, land, webs(tips, r).mesh(paint(THREAD, LINE, light)), air.mesh(paint(BREATH, LINE, light)), motes, over); object.traverse((o) => { o.frustumCulled = false; });
  return { object, sun: SUN, bake(renderer) { sky.bake(renderer); sun.draw(renderer, [shell, ...meshes.filter((m) => m.userData.near)]); wide.draw(renderer, [shell, ...meshes]); }, update(time) { uTime.value = time; } };
}
