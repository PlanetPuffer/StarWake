// Draft only (see index.js): the sea of cloud. Flat-topped mountains stand out of an endless ocean of cloud at sunrise, woods of
// blossom on them, water pouring off their edges into mist; on the tallest an old observatory and monastery hung on the cliff,
// cable bridges, an airship at its mast. Every shape comes from the numbers below and the noise, so a seed can move them.
import * as THREE from 'three';
import { createRng } from '../../core/rng.js';
import { OUT, PARS, SHADOW_TWO, builder, builtPaint } from '../places/kit.js';
import { V, ease, folds, offLine } from '../places/shapes.js';
import { AT, parts, stage } from '../places/stage.js';
import { cloudOver } from './cloudpass.js';

const SUN = V(-0.9, 0.235, -0.34).normalize();
/** The tables: [x, z, how wide, how high]; the first is the great one, its flat cliff toward `FACE`. Then falls: [table, way, how wide, how long]. */
const TABLES = [[170, -420, 215, 600], [-500, -230, 135, 440], [770, -60, 150, 470], [-640, 420, 165, 320], [560, 540, 140, 350], [-270, -1010, 170, 530], [700, -960, 190, 520], [-1100, -560, 200, 500], [150, -1640, 240, 470], [1260, -420, 210, 430]];
const FALLS = [[0, 1.05, 26, 430], [0, 3.35, 15, 330], [1, 0.75, 14, 290], [2, 2.3, 20, 340], [3, 0.1, 18, 230], [4, 3.5, 14, 250], [5, 1.3, 24, 400], [6, 2.0, 30, 400], [7, 0.9, 20, 330], [8, 1.5, 34, 360], [9, 2.2, 26, 320]];
const FACE = Math.atan2(0.78, -0.62), DEEP = -170;

const turnOff = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
/** How far out a table's side lies at the way `t` and the height `y`. */
function rimOf([x, z, r, top], t, y) {
  const c = Math.cos(t), s = Math.sin(t), k = x * 0.013 + z * 0.007, down = (top - y) / top, flat = top === TABLES[0][3] && x === TABLES[0][0] ? ease(0.95, 0.6, turnOff(t, FACE)) : 0, on = r * 0.021;
  const big = 1 + (flat ? 0.5 : 0.85) * (folds(c * 1.2 + k, s * 1.2 + k) - 0.5), rib = folds(c * on + k, s * on + y * 0.0016), split = 1 - Math.abs(2 * folds(c * on * 1.7 + k + 9, s * on * 1.7 + y * 0.002) - 1);
  const bed = y / 31 + 1.4 * folds(c * 2 + k, s * 2), at = bed - Math.floor(bed), hard = folds(Math.floor(bed) * 3.1 + k, 2.5), shelf = (at < 0.8 ? at * 0.35 : 0.28 * (1 - (at - 0.8) / 0.2)) * (4 + 11 * hard);
  const rough = big + 0.4 * (rib - 0.5) - 0.2 * ease(0.78, 1, split) - 0.05 * ease(0.75, 1, 1 - Math.abs(2 * folds(c * on * 5 + k, s * on * 5 + y * 0.006) - 1));
  return r * (rough * (1 - flat) + 0.97 * flat) + shelf * (1 - 0.8 * flat) + r * (0.13 * down + 0.16 * ease(0.62, 1.05, down) * rib) - r * 0.05 * ease(0.1, 0, down);
}
const streamTo = (m, t) => [[m[0], m[1]], [m[0] + Math.cos(t) * m[2] * 1.3, m[1] + Math.sin(t) * m[2] * 1.3]];
const LINES = TABLES.map((m, i) => FALLS.filter(([k]) => k === i).map(([, t, w]) => [...streamTo(m, t), w]));
const wetAt = (i, x, z) => { let d = 99; for (const [a, b, w] of LINES[i] ?? []) d = Math.min(d, offLine(x + 22 * (folds(z * 0.02, 4) - 0.5), z + 22 * (folds(x * 0.02, 8) - 0.5), a, b) - w * 0.42); return d; };
/** The ground on top of table `i`. */
const topAt = (i, m, x, z) => { const q = Math.min(1, Math.hypot(x - m[0], z - m[1]) / m[2]); return m[3] + (1 - q * q) * (10 + 46 * (folds(x * 0.008 + 3, z * 0.008) - 0.3)) - 6 * ease(10, -3, wetAt(i, x, z)); };
const woods = (x, z) => folds(x * 0.011 + 5, z * 0.011 + 2);

/** Each table's mesh, in one: `n` round, `m` up its side, `o` over its top. `aOn`: how far under its top, whether it is the top, how wet, its own number. */
function tablesOf(list) {
  const position = [], on = [], index = [];
  for (const [i, table, n, m, o] of list) {
    const base = position.length / 3, [x, z, , top] = table, own = (i * 0.37) % 1;
    for (let j = 0; j <= m + o; j++) for (let k = 0; k < n; k++) {
      const t = (k / n) * Math.PI * 2, side = j <= m, u = side ? 1 - (1 - j / m) ** 1.25 : 1, y = DEEP + (top - 3 - DEEP) * u, q = side ? 1 : 1 - ((j - m) / o), far = rimOf(table, t, y) * q - (side ? 0 : 3 * q), px = x + Math.cos(t) * far, pz = z + Math.sin(t) * far;
      position.push(px, side ? y : topAt(i, table, px, pz) - (j === m + 1 ? 1 : 0), pz); on.push(side ? top - y : 0, side ? 0 : 1, side ? 99 : wetAt(i, px, pz), own);
    }
    for (let j = 0; j < m + o; j++) for (let k = 0; k < n; k++) { const a = base + j * n + k, b = base + j * n + ((k + 1) % n); index.push(a, a + n, b, b, a + n, b + n); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('aOn', new THREE.Float32BufferAttribute(on, 4)); g.setIndex(index); g.computeVertexNormals(); return g;
}

const SKY = /* glsl */ `
varying vec3 vDir;
${PARS}
void main() {
  vec3 d = normalize(vDir); float s = dot(d, uSunWay), up = max(d.y, 0.0), to = 0.5 + 0.5 * dot(normalize(d.xz + 1e-5), normalize(uSunWay.xz));
  vec3 low = mix(vec3(0.47, 0.29, 0.37), vec3(0.74, 0.43, 0.24), smoothstep(0.35, 1.0, to)), mid = mix(vec3(0.24, 0.26, 0.5), vec3(0.56, 0.34, 0.38), smoothstep(0.4, 1.0, to)), high = vec3(0.04, 0.1, 0.33);
  vec3 c = mix(mix(low, mid, smoothstep(0.0, 0.2, up)), high, smoothstep(0.1, 0.72, up));
  // a last pale moon, and the night's last stars
  vec3 m = normalize(vec3(0.42, 0.36, -0.83)), side = normalize(cross(m, vec3(0.0, 1.0, 0.0))); vec2 q = vec2(dot(d, side), dot(d, cross(side, m))) / 0.085; float r = length(q), disc = smoothstep(1.0, 0.975, r) * step(0.0, dot(d, m));
  if (disc > 0.0) { vec3 f = vec3(q, sqrt(max(1.0 - r * r, 0.0))); float day = smoothstep(-0.15, 0.5, dot(f, normalize(vec3(-0.85, 0.05, 0.4)))); c = mix(c, c + (0.1 + 0.2 * fbm(vec3(q * 2.2, 3.0))) * day * vec3(0.9, 0.86, 0.95), disc * 0.95); }
  vec3 g = d * 210.0, i = floor(g), f = fract(g) - 0.5; float k = fract(sin(dot(i, vec3(12.9898, 78.233, 37.719))) * 43758.5453); c += smoothstep(0.32, 0.0, length(f)) * smoothstep(0.975, 1.0, k) * smoothstep(0.35, 0.75, up) * (1.0 - disc) * vec3(0.5, 0.55, 0.7);
  // high ice cloud in long combed feathers, its edge to the sun alight
  vec2 w = d.xz / (up + 0.16); w = vec2(w.x * 0.8 + w.y * 0.6, w.y * 0.8 - w.x * 0.6); vec2 bend = vec2(fbm(vec3(w * 0.5, 1.0)), fbm(vec3(w * 0.5, 5.0))) - 0.5; w += bend * 1.6;
  float comb = fbm(vec3(w.x * 0.45, w.y * 2.6, 2.0)) * 0.6 + 0.4 * fbm(vec3(w.x * 1.3, w.y * 7.0, 7.0)), body = smoothstep(0.42, 0.66, fbm(vec3(w * vec2(0.34, 0.62), 9.0))), thin = smoothstep(0.34, 0.72, comb) * body * smoothstep(0.02, 0.16, up);
  c = mix(c, mix(vec3(0.5, 0.42, 0.6), vec3(0.82, 0.5, 0.42), smoothstep(0.2, 0.95, to)), thin * 0.72);
  // towers of cloud far off along the edge of the world
  float a = atan(d.x, -d.z), h = d.y / 0.17, lump = fbm(vec3(a * 5.0, h * 0.9, 3.0)) * 0.66 + 0.34 * fbm(vec3(a * 17.0, h * 3.0, 6.0)), tall = smoothstep(0.38, 0.7, fbm(vec3(a * 2.3, 1.5, 8.0))), tower = smoothstep(0.0, 0.1, lump * 1.5 * (0.35 + tall) - h * 0.72 - 0.16) * smoothstep(-0.01, 0.01, d.y);
  float lit = clamp(0.5 + 3.4 * (lump - (fbm(vec3(a * 5.0 - 0.3 * sign(sin(a + 1.2)), h * 0.9 + 0.22, 3.0)) * 0.66 + 0.34 * fbm(vec3(a * 17.0 - 0.3, h * 3.0 + 0.3, 6.0)))), 0.0, 1.0);
  c = mix(c, mix(mix(vec3(0.33, 0.31, 0.5), vec3(0.86, 0.56, 0.5), lit), low, 0.35 + 0.45 * smoothstep(0.7, 0.0, h)), tower * 0.85);
  c += vec3(1.2, 0.72, 0.36) * (0.1 * pow(max(s, 0.0), 10.0) + 0.3 * pow(max(s, 0.0), 220.0)); c = mix(c, vec3(3.6, 2.8, 1.8), smoothstep(0.99945, 0.9996, s));
  c = mix(c, low * 0.94, smoothstep(0.012, -0.012, d.y)); gl_FragColor = vec4(c, 1.0);
}`;
const AIR = /* glsl */ `
vec3 airOf(vec3 w) { float s = max(dot(w, uSunWay), 0.0); return min(textureLod(uSky, normalize(vec3(w.x, 0.05 + max(w.y, 0.0) * 0.5, w.z)), 5.0).rgb, vec3(0.66, 0.45, 0.4)) + vec3(0.3, 0.17, 0.07) * s * s * s * s; }
vec3 hazed(vec3 lit, vec3 at) { vec3 w = at - cameraPosition; float l = length(w); w /= l; float low = exp(-max(at.y, 0.0) / 210.0); return mix(lit, airOf(w) * mix(1.0, 0.86, low), (1.0 - exp(-max(l - 200.0, 0.0) * (0.5 + 0.7 * low) / 5600.0)) * 0.93); }
vec3 lightOn(vec3 c, float sun, vec3 f) { return c * (vec3(3.1, 1.95, 1.12) * sun + mix(vec3(0.42, 0.28, 0.33), vec3(0.24, 0.33, 0.64), 0.5 + 0.5 * f.y) * (0.8 + 0.25 * dot(f, uSunWay))); }`;
const HEAD = `varying vec3 vAt, vFace; varying vec4 vOn;\n${PARS}\n${SHADOW_TWO}\n${AIR}\n`;
const ROCK = /* glsl */ `
${HEAD}
void main() {
  vec3 plain = normalize(vFace), f = plain; float l = distance(vAt, cameraPosition), near = smoothstep(900.0, 150.0, l), fine = fbm(vAt * 0.09), grit = fbm(vAt * 0.42), mid = fbm(vAt * 0.022 + vOn.w * 9.0), top = smoothstep(0.55, 0.78, f.y + 0.25 * (fine - 0.5));
  f = normalize(f + 0.9 * (vec3(fine, 0.5, fbm(vAt * 0.09 + 7.0)) - 0.5) * (1.0 - 0.6 * top) + near * 0.8 * (vec3(grit, 0.5, fbm(vAt * 0.42 + 4.0)) - 0.5));
  // beds of stone, cream and ochre and violet, thin ones within thick ones, dark streaks where water has run
  float bed = vAt.y / 31.0 + 2.2 * (mid - 0.5), thin = fbm(vec3(vAt.xz * 0.004, vAt.y * 0.34)), band = fbm(vec3(3.0, bed * 1.3, vOn.w * 5.0)), run = fbm(vec3(vAt.xz * 0.11, vAt.y * 0.006));
  vec3 c = mix(mix(vec3(0.4, 0.24, 0.17), vec3(0.58, 0.43, 0.3), smoothstep(0.35, 0.65, band)), vec3(0.33, 0.22, 0.25), smoothstep(0.55, 0.75, fbm(vec3(bed * 0.8, 7.0, vOn.w * 3.0))) * 0.7); c *= 0.8 + 0.4 * thin; float crack = 1.0 - abs(2.0 * fbm(vec3(vAt.xz * 0.055, vAt.y * 0.0035 + 2.0)) - 1.0), joint = 1.0 - abs(2.0 * fbm(vec3(vAt.xz * 0.16, vAt.y * 0.012 + 5.0)) - 1.0); c *= 1.0 - (0.55 * smoothstep(0.84, 0.99, crack) + 0.3 * smoothstep(0.82, 1.0, joint) * near) * (1.0 - top); c *= 1.0 - 0.55 * smoothstep(0.52, 0.72, run) * smoothstep(260.0, 20.0, vOn.x); c *= 0.75 + 0.5 * grit * near + 0.25 * (1.0 - near);
  // green on the ledges, hanging thick from the top
  float hang = smoothstep(0.5, 0.64, run + 0.32 * exp(-max(vOn.x, 0.0) / 42.0) + 0.1 * (fine - 0.5)) * smoothstep(190.0, 20.0, vOn.x), ledge = smoothstep(0.2, 0.5, plain.y + 0.5 * (fine - 0.5)); vec3 green = mix(vec3(0.07, 0.12, 0.05), vec3(0.2, 0.24, 0.08), grit * 0.6 + 0.5 * mid); c = mix(c, green, max(hang, ledge * 0.85) * (1.0 - top));
  // the top: meadow, fallen petals in drifts, the stream
  vec3 meadow = mix(vec3(0.13, 0.2, 0.07), vec3(0.34, 0.33, 0.12), smoothstep(0.35, 0.65, fbm(vec3(vAt.xz * 0.02, 2.0)))) * (0.65 + 0.7 * grit), petal = mix(vec3(0.62, 0.3, 0.38), vec3(0.66, 0.58, 0.5), smoothstep(0.45, 0.6, fbm(vec3(vAt.xz * 0.006, 5.0)))); meadow = mix(meadow, petal, smoothstep(0.5, 0.66, fbm(vec3(vAt.xz * 0.035, 8.0)) + 0.2 * (grit - 0.5)) * 0.62);
  c = mix(c, meadow, top * step(0.01, vOn.y + 0.02)); float wet = smoothstep(1.5, -0.5, vOn.z + 3.0 * (fine - 0.5)) * top; c = mix(c, vec3(0.3, 0.27, 0.22), smoothstep(6.0, 1.0, vOn.z) * top * 0.7);
  float sun = max(dot(f, uSunWay), 0.0); if (sun > 0.0) sun *= sunAt(vAt + plain * 2.0 + uSunWay * 2.0); vec3 lit = lightOn(c, sun, f);
  if (wet > 0.0) { vec3 b = reflect(normalize(vAt - cameraPosition), normalize(vec3(0.12 * (grit - 0.5), 1.0, 0.12 * (fine - 0.5)))); lit = mix(lit, textureLod(uSky, b, 2.0).rgb * 0.75 + vec3(0.02, 0.06, 0.08), wet); }
  gl_FragColor = vec4(held(hazed(lit, vAt)), 1.0); ${OUT}
}`;
/** A blossoming tree: its crown ragged at the edge, light coming through it. */
const TREE = /* glsl */ `
${HEAD}
void main() {
  vec3 f = normalize(vFace), e = normalize(vAt - cameraPosition); float l = distance(vAt, cameraPosition), near = smoothstep(1100.0, 200.0, l), leaf = fbm(vAt * 1.1 + vOn.x * 7.0), clump = fbm(vAt * 0.38), rim = abs(dot(f, e));
  if (vOn.w > 0.5 && rim + 1.3 * (leaf - 0.5) < 0.36 * near) discard; if (dot(f, e) > 0.0) f = -f;
  float who = fract(vOn.x * 7.3), kind = fbm(vec3(vAt.xz * 0.0065, 3.0)) + 0.16 * (who - 0.5); vec3 rose = mix(vec3(0.68, 0.24, 0.36), vec3(0.78, 0.45, 0.52), who), gold = mix(vec3(0.72, 0.42, 0.1), vec3(0.74, 0.55, 0.24), who), white = vec3(0.74, 0.67, 0.64), c = mix(mix(gold, rose, smoothstep(0.41, 0.45, kind)), white, smoothstep(0.57, 0.61, kind)); c = mix(c, vec3(0.12, 0.2, 0.08), step(0.86, who) * 0.85);
  if (vOn.w > 0.5) { f = normalize(f + 1.1 * (vec3(leaf, fbm(vAt * 1.1 + 3.0), fbm(vAt * 1.1 + 6.0)) - 0.5)); c *= (0.35 + 0.85 * leaf + 0.45 * clump) * mix(0.42, 1.2, smoothstep(-0.7, 0.8, normalize(vFace).y)); } else c = vec3(0.09, 0.06, 0.055);
  float shade = sunAt(vAt + uSunWay * 3.5), sun = max(dot(f, uSunWay), 0.0) * shade * 0.75, through = vOn.w * max(dot(e, uSunWay), 0.0);
  gl_FragColor = vec4(held(hazed(lightOn(c, sun, f) + c * vec3(1.7, 1.0, 0.6) * through * shade, vAt)), 1.0); ${OUT}
}`;
/** A fall: aOn.x across, y down (0 to 1), z how long, w its own number. It frays as it drops, and is mist before it lands. */
const FALL = /* glsl */ `
${HEAD}
void main() {
  float y = vOn.y * vOn.z, fast = uTime * 46.0, str = fbm(vec3(vOn.x * 5.0 + vOn.w * 20.0, (y - fast) * 0.012, 2.0)) * 0.55 + 0.45 * fbm(vec3(vOn.x * 17.0, (y - fast) * 0.03, vOn.w * 9.0)), edge = smoothstep(0.0, 0.22, min(vOn.x, 1.0 - vOn.x) + 0.25 * (str - 0.5));
  float a = edge * mix(0.95, smoothstep(0.4, 0.75, str), smoothstep(0.05, 0.6, vOn.y)) * smoothstep(1.0, 0.5, vOn.y + 0.3 * (str - 0.5)), sun = sunAt(vAt + uSunWay * 8.0);
  vec3 c = mix(vec3(0.3, 0.38, 0.56), vec3(0.5, 0.52, 0.66), str) + vec3(0.62, 0.36, 0.22) * sun * (0.4 + str); gl_FragColor = vec4(held(hazed(c, vAt)), clamp(a, 0.0, 1.0) * 0.9); ${OUT}
}`;
/** glow -1: a wall of arched windows, some lit; -3: old copper, green in its hollows and bright on its edges. */
const KINDS = /* glsl */ `
vec3 eye = normalize(vAt - cameraPosition), back = reflect(eye, f);
if (vPaint.a < -2.5) { vec3 m = mix(vec3(0.5, 0.24, 0.12), vec3(0.17, 0.4, 0.34), smoothstep(0.38, 0.6, fbm(vAt * vec3(0.3, 0.07, 0.3)) + 0.25 * (wear - 0.5))) * (0.75 + 0.5 * plate); back.y = abs(back.y); lit = held(hazed(lightOn(m * (1.0 - 0.3 * seam), sun, f) + m * textureLod(uSky, back, 4.0).rgb * 0.7 + vec3(1.2, 0.75, 0.4) * pow(max(dot(back, uSunWay), 0.0), 22.0) * step(0.001, sun), vAt)); }
else if (vPaint.a < -0.5 && abs(f.y) < 0.5) { vec2 q = on / vec2(4.4, 9.0), id = floor(q), r = fract(q) - 0.5, fw = fwidth(q); float arch = length(vec2(r.x * 4.4, max(r.y - 0.08, 0.0) * 9.0)), pane = smoothstep(1.25 + fw.x * 4.0, 1.05, max(arch, abs(r.x) * 4.4)) * step(-0.3, r.y), who = n3(vec3(id, 3.0)), far = smoothstep(0.25, 0.8, max(fw.x, fw.y)); pane = mix(pane, 0.3, far);
  lit = mix(lit, mix(held(hazed(textureLod(uSky, back, 2.0).rgb * 0.35 + 0.02, vAt)), vec3(1.25, 0.62, 0.2) * (0.5 + 0.6 * who), mix(step(0.42, who), 0.55, far)), pane); }`;

const WHITE = 0xcfc4b4, STONE = 0x8f8478, WOOD = 0x5a3424, RED = 0x8e2c22, SLATE = 0x3a4658, COPPER = 0xa06038, GOLD = 0xc89a48, DARK = 0x2a2624, WARM = 0xffb25a, CLOTHS = [0x9c2a26, 0xc8902c, 0x1f5f74, 0xd8cdb8];
const HALF = new THREE.SphereGeometry(1, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2).toNonIndexed(), line = (list) => list.map(([x, y]) => new THREE.Vector2(x, y));
/** A roof of four sides with eaves that sweep up, 1 from its middle to its wall and 1 high; and a dome that swells before it closes. */
const ROOF = (() => { const g = new THREE.LatheGeometry(line([[1.36, 0.02], [1.42, 0.1], [1.12, 0.14], [0.72, 0.36], [0.36, 0.7], [0.05, 1]]), 4).rotateY(Math.PI / 4).toNonIndexed(); g.computeVertexNormals(); return g.scale(1 / Math.SQRT2 * 1.42, 1, 1 / Math.SQRT2 * 1.42); })();
const SWELL = new THREE.LatheGeometry(line([[1, 0], [1.1, 0.22], [1.08, 0.48], [0.9, 0.78], [0.6, 1.04], [0.28, 1.24], [0.08, 1.42], [0.03, 1.72]]), 28).toNonIndexed();
const put = (x, y, z, sx, sy = sx, sz = sx) => new THREE.Matrix4().makeScale(sx, sy, sz).setPosition(x, y, z);
const wallAt = (t, y, out = 0, m = TABLES[0]) => { const r = rimOf(m, t, y) + out; return [m[0] + Math.cos(t) * r, y, m[1] + Math.sin(t) * r]; };

/** One hall at the frame's middle, `w` by `d`, `h` high, its roof on. */
function hall(b, w, h, d, { wall = WHITE, roof = SLATE, tiers = 1 } = {}) {
  let y = 0; for (let k = 0; k < tiers; k++) { const s = 1 - 0.24 * k, hh = h * (1 - 0.2 * k); b.box([0, y + 1, 0], [w * s + 2, 2, d * s + 2], STONE).box([0, y + hh / 2, 0], [w * s, hh, d * s], wall, -1).box([0, y + hh - 1, 0], [w * s + 1.5, 2.4, d * s + 1.5], RED); for (const e of [-1, 1]) for (const g of [-1, 1]) b.box([e * w * s / 2, y + hh / 2, g * d * s / 2], [1.8, hh, 1.8], WOOD);
    const rise = (k === tiers - 1 ? 0.52 : 0.3) * Math.min(w, d) * s; b.part(ROOF, put(0, y + hh, 0, w * s * 0.5, rise, d * s * 0.5), roof); y += hh + rise * (k === tiers - 1 ? 1 : 0.45); }
  b.beam([0, y - 1, 0], [0, y + 6, 0], 0.5, GOLD).ball([0, y + 2, 0], 1.1, GOLD); return y;
}
/** A round house under a copper dome, `r` wide. */
function dome(b, r, h, { slit = false } = {}) {
  b.drum([0, h / 2, 0], r, h, WHITE, -1).drum([0, 1.5, 0], r + 3, 3, STONE).drum([0, h, 0], r + 2.5, 3, GOLD); for (let k = 0; k < 16; k++) { const t = (k / 16) * 6.283; b.beam([Math.sin(t) * (r + 1.5), 0, Math.cos(t) * (r + 1.5)], [Math.sin(t) * (r + 1.5), h, Math.cos(t) * (r + 1.5)], r * 0.035, STONE); }
  if (!slit) { b.part(SWELL, put(0, h + 1, 0, r), COPPER, -3).ball([0, h + r * 1.5, 0], r * 0.07, GOLD); return; }
  b.part(HALF, put(0, h + 1, 0, r * 1.03), COPPER, -3); for (let k = 0; k < 12; k++) { const t = (k / 12) * 6.283; let was = null; for (let q = 0; q <= 8; q++) { const e = (q / 8) * 1.5, at = [Math.sin(t) * Math.cos(e) * r * 1.035, h + 1 + Math.sin(e) * r * 1.035, Math.cos(t) * Math.cos(e) * r * 1.035]; if (was) b.beam(was, at, r * 0.014, GOLD); was = at; } }
}
function lantern(b, [x, y, z], s = 1) { b.ball([x, y, z], 1.5 * s, WARM, 2.6, 1.25).box([x, y + 2 * s, z], [1.5 * s, 0.7 * s, 1.5 * s], RED); }

/** The terraces on the great cliff: [where round it, half as wide, how high, how far out], lowest first. */
const TERRACES = [[-0.3, 0.16, 318, 30], [0.22, 0.24, 352, 40], [-0.16, 0.3, 402, 50], [0.3, 0.2, 440, 36], [-0.02, 0.34, 482, 56], [-0.34, 0.16, 530, 34], [0.24, 0.24, 548, 46]];
function monastery(b, r) {
  const spot = (t, y, out) => { const [x, , z] = wallAt(t, y, out); return b.at(x, y, z, Math.PI / 2 - t); };
  TERRACES.forEach(([off, half, y, out], k) => {
    const n = Math.round((half * 2 * 230) / 13), wide = (half * 2 * 234) / n + 1.6; for (let i = 0; i < n; i++) { const t = FACE + off - half + ((i + 0.5) / n) * half * 2, e = Math.min(1, 2.6 * (1 - Math.abs((2 * (i + 0.5)) / n - 1)) + 0.5), o = out * e; spot(t, y, 0);
      b.box([0, -3, o / 2 - 8], [wide, 6, o + 16], STONE).box([0, 0.4, o / 2 - 8], [wide, 1, o + 17], WHITE).box([0, 3, o - 0.6], [wide, 1, 1.4], RED).box([0, 1.6, o - 0.6], [1.2, 3.2, 1.2], RED).box([0, -8, o * 0.28], [wide * 0.96, 6, o * 0.6], STONE);
      b.beam([0, -5, o - 4], [0, -12 - o * 0.72, -4], 1.5, WOOD, { square: true }).beam([0, -5, o * 0.55], [0, -8 - o * 0.5, -4], 1.3, WOOD, { square: true }).box([0, -6.6, o - 4], [wide, 2, 2.2], WOOD); if (i % 2) { b.box([0, 7, o - 0.6], [0.7, 11, 0.7], WOOD); lantern(b, [0, 11, o + 0.9], 0.9); } }
    // its houses, and what hangs from its edge
    const houses = Math.round((half * 2 * 220) / 34); for (let i = 0; i < houses; i++) { const t = FACE + off + (((i + 0.5) / houses) * 2 - 1) * half * 0.84, e = 1 - 0.35 * Math.abs((2 * (i + 0.5)) / houses - 1), d = out * 0.5 * e; spot(t, y + 1, d * 0.5 - 2); const w = r.range(18, 27); if ((i + k * 2) % 4 === 2) dome(b, 9.5 + r.range(0, 3), r.range(13, 20)); else hall(b, w, r.range(11, 17), d + 6, { tiers: (i + k) % 3 === 1 ? 3 : r.next() < 0.5 ? 2 : 1, wall: r.pick([WHITE, WHITE, RED]), roof: r.pick([SLATE, SLATE, COPPER]) }); }
    for (let i = 0; i < 3; i++) { const t = FACE + off + (i - 1) * half * 0.62 + 0.02, long = r.range(26, 44); spot(t, y, out + 1.6); b.box([0, -long / 2 - 3, 0], [6.5, long, 0.5], CLOTHS[(i + k) % 4]).box([0, -long * 0.3 - 3, 0.1], [3.2, 3.2, 0.7], GOLD).box([0, -3, 0], [8.5, 0.9, 1], WOOD); }
    // the stair to the next
    const to = TERRACES[k + 1]; if (to) { const a = off + Math.sign(to[0] - off) * half * 0.7, c = to[0] - Math.sign(to[0] - off) * to[1] * 0.75, steps = Math.round((to[2] - y) / 1.7); for (let i = 0; i < steps; i++) { const q = (i + 0.5) / steps; spot(FACE + a + (c - a) * q, y + (to[2] - y) * q, 3.5); b.box([0, -1, 0], [Math.max(2.4, Math.abs(c - a) * 236 / steps + 1), 2, 8], WHITE).box([0, 2.4, 4], [Math.max(2.4, Math.abs(c - a) * 236 / steps + 1), 0.7, 0.7], RED); if (i % 7 === 3) b.beam([0, -2, 3], [0, -10, -5], 0.9, WOOD); } }
  });
  // on the edge above them all: the great dome with its brass eye, two lesser ones, and a tower of bells
  const [x, , z] = wallAt(FACE + 0.02, 598, -40), yaw = Math.PI / 2 - FACE; b.at(x, 604, z, yaw).drum([0, -4, 0], 62, 16, STONE).drum([0, 5, 0], 58, 4, WHITE); for (let k = 0; k < 20; k++) { const t = (k / 20) * 6.283, at = [Math.sin(t) * 54, 7, Math.cos(t) * 54]; b.beam(at, [at[0], 26, at[2]], 1.5, WHITE); lantern(b, [at[0], 31, at[2]]); } b.drum([0, 27.5, 0], 56, 3, GOLD);
  b.at(x, 611, z, yaw); dome(b, 42, 34, { slit: true }); const aim = V(-0.36, 0.72, 0.62).normalize(), p = (k, s = 0) => aim.clone().multiplyScalar(k).add(V(s, 36, 0)).toArray(); b.beam(p(20, -5), p(46, -5), 2.5, DARK).beam(p(30), p(44), 11.5, DARK).beam(p(30), p(84), 7.5, GOLD).beam(p(80), p(92), 9, COPPER).beam(p(56), p(59), 9, COPPER).beam(p(91), p(92.6), 7.6, SLATE);
  for (const [t, s] of [[0.36, 17], [-0.34, 20]]) { const q = wallAt(FACE + t, 598, -34); b.at(q[0], 600, q[2], yaw); dome(b, s, 22); } const q = wallAt(FACE - 0.58, 598, -42); b.at(q[0], 600, q[2], yaw); hall(b, 26, 24, 26, { tiers: 4, roof: COPPER });
}
/** A hanging bridge from `a` to `c`: two great cables on a tower at each end, a deck of planks, lanterns all along. */
function bridge(b, a, c, sag) {
  const p = V(...a), q = V(...c), long = p.distanceTo(q), n = Math.round(long / 5.5), way = q.clone().sub(p).setY(0).normalize(), yaw = Math.atan2(way.x, way.z), side = V(way.z, 0, -way.x), at = (t, e = 0, y = 0) => p.clone().lerp(q, t).addScaledVector(side, e).add(V(0, y - sag * 4 * t * (1 - t), 0)), high = (t) => 30 * (2 * t - 1) ** 2 + 5;
  for (const [t, s] of [[0, -1], [1, 1]]) { const o = at(t); b.at(o.x, o.y, o.z, yaw).box([0, -7, s * 9], [22, 16, 24], STONE); for (const e of [-8, 8]) b.box([e, 16, 0], [4.5, 44, 5.5], STONE).box([e, 39, 0], [6, 3, 7], GOLD); b.box([0, 30, 0], [20, 4, 4], RED).part(ROOF, put(0, 40, 0, 15, 11, 9), SLATE); for (const e of [-6, 6]) lantern(b, [e, 24, 0], 1.3); for (const e of [-8, 8]) b.beam([e, 35, 0], [e, -2, s * 36], 0.8, DARK); }
  for (let i = 0; i < n; i++) { const o = at((i + 0.5) / n); b.at(o.x, o.y, o.z, yaw, Math.atan2(at((i + 1) / n).y - at(i / n).y, -long / n)+Math.PI).box([0, 0, 0], [11, 1, long / n - 0.5], WOOD); }
  b.at(0, 0, 0); for (const e of [-6.4, 6.4]) for (let i = 0; i < n; i += 2) { const t = i / n, u = Math.min(1, (i + 2) / n); b.beam(at(t, e, high(t)).toArray(), at(u, e, high(u)).toArray(), 0.75, DARK).beam(at(t, e, -0.6).toArray(), at(u, e, -0.6).toArray(), 0.5, DARK).beam(at(t, e, -0.6).toArray(), at(t, e, high(t)).toArray(), 0.24, DARK); if (i % 6 === 0) lantern(b, at(t, e, 6).toArray(), 1.15); }
}
/** A cable from mast to mast, and its cars. */
function cable(b, a, c, sag, cars) {
  const p = V(...a), q = V(...c), at = (t) => p.clone().lerp(q, t).add(V(0, -sag * 4 * t * (1 - t), 0)), way = q.clone().sub(p).setY(0).normalize(), yaw = Math.atan2(way.x, way.z); b.at(0, 0, 0); for (let i = 0; i < 40; i++) b.beam(at(i / 40).toArray(), at((i + 1) / 40).toArray(), 0.55, DARK);
  for (const o of [p, q]) b.at(o.x, o.y, o.z, yaw).beam([-9, -46, 0], [0, 2, 0], 1.6, RED).beam([9, -46, 0], [0, 2, 0], 1.6, RED).box([0, 0, 0], [8, 4, 12], GOLD).box([0, -22, 0], [12, 1.6, 1.6], RED);
  for (const t of cars) { const o = at(t); b.at(o.x, o.y, o.z, yaw).box([0, 0.5, 0], [1.4, 2, 9], DARK).beam([0, 0, 0], [0, -9, 0], 0.5, DARK).box([0, -16, 0], [9, 10, 14], RED, -1).box([0, -21.5, 0], [10, 1.6, 15], GOLD).part(ROOF, put(0, -11, 0, 5, 3.5, 8), COPPER); lantern(b, [0, -19, 8.4], 0.9); }
}
/** The airship, her nose at `nose`, lying along `yaw` from it. */
function airship(b, [x, y, z], yaw) {
  const long = 210, fat = 27, shape = (u) => fat * Math.pow(Math.max(Math.sin(Math.PI * Math.pow(u, 0.8)), 0), 0.62), gores = 20; b.at(x, y, z, yaw);
  for (let k = 0; k < gores; k++) { const g = new THREE.LatheGeometry(line(Array.from({ length: 27 }, (_, i) => [Math.max(shape(i / 26), 0.2), (i / 26) * long])), 2, (k / gores) * 6.2832, 6.2832 / gores).rotateX(Math.PI / 2).toNonIndexed(); b.part(g, new THREE.Matrix4(), [WHITE, WHITE, WHITE, 0x9c3a2c, WHITE][k % 5]); }
  for (const u of [0.12, 0.3, 0.5, 0.68, 0.84]) { const s = shape(u) + 0.35; b.beam([0, 0, u * long - 0.8], [0, 0, u * long + 0.8], s, GOLD); } b.beam([0, 0, -4], [0, 0, 7], 4.5, GOLD).ball([0, 0, -4], 3, COPPER);
  for (let k = 0; k < 4; k++) { const t = (k / 4) * 6.283 + 0.785, s = Math.sin(t), c = Math.cos(t); for (let i = 0; i < 7; i++) b.beam([s * 8, c * 8, 166 + i * 6], [s * (28 + i * 2.4), c * (28 + i * 2.4), 178 + i * 5], 3.1, i > 4 ? 0x9c3a2c : WHITE, { square: true }); }
  // the cabin under her, its lamps, and her four screws
  b.box([0, -33, 84], [15, 11, 66], WOOD, -1).box([0, -39, 84], [17, 2, 70], GOLD).box([0, -27, 84], [17, 2, 68], RED).box([0, -33, 46], [10, 8, 12], GOLD, -1); for (const e of [-1, 1]) for (const u of [58, 110]) { b.beam([e * 7, -33, u], [e * 24, -30, u], 1, DARK).beam([e * 24, -30, u - 8], [e * 24, -30, u + 8], 4, COPPER); for (let k = 0; k < 3; k++) { const t = (k / 3) * 6.283 + u; b.beam([e * 24, -30, u + 9], [e * 24 + Math.sin(t) * 11, -30 + Math.cos(t) * 11, u + 9], 0.9, GOLD); } }
  for (let u = 54; u < 116; u += 8) for (const e of [-1, 1]) { b.beam([e * 7, -27, u], [e * 12, -18, u], 0.3, DARK); lantern(b, [e * 9.5, -38, u], 0.7); }
}

/** Everything under one group; `bake(renderer)` once before `update(time, camera)`. */
export function createCloudsea() {
  const r = createRng(41).fork('draft cloudsea'), object = new THREE.Group(), s = stage({ sky: SKY, sun: SUN, near: [V(60, 330, -260), 950], wide: [V(0, 200, -900), 3600] }), up = V(0, 1, 0), turn = new THREE.Quaternion();
  const list = TABLES.map((m, i) => [i, m, i < 5 ? 290 : 220, i < 5 ? 66 : 46, i < 5 ? 18 : 15]), spread = (n, a, c, low, high, size) => { for (let i = 0, tries = 0; i < n && tries < 4000; tries++) { const t = r.range(0, 6.283), d = r.range(a, c), m = [60 + Math.cos(t) * d, -500 + Math.sin(t) * d, r.range(...size), r.range(low, high)]; if (list.some(([, o]) => Math.hypot(o[0] - m[0], o[1] - m[1]) < (o[2] + m[2]) * 1.5)) continue; if (m[1] > 300 && Math.abs(m[0]) < 500) continue; list.push([list.length, m, d < 2600 ? 120 : 52, d < 2600 ? 30 : 13, d < 2600 ? 9 : 5]); i++; } };
  // pillars that stood when the rest about them fell
  for (let i = 0, tries = 0; i < 17 && tries < 900; tries++) { const o = TABLES[tries % 7], t = r.range(0, 6.283), size = r.range(20, 46), d = o[2] * 1.25 + size * r.range(1.1, 2.6), m = [o[0] + Math.cos(t) * d, o[1] + Math.sin(t) * d, size, o[3] * r.range(0.42, 0.8)]; if (list.some(([, q]) => Math.hypot(q[0] - m[0], q[1] - m[1]) < (q[2] + size) * 1.12 + 8) || (m[1] > -330 && Math.abs(m[0] + 60) < 330) || [[0, 1], [0, 2], [0, 6], [1, 3], [1, 5]].some(([p, q]) => offLine(m[0], m[1], TABLES[p], TABLES[q]) < size + 30)) continue; list.push([list.length, m, 60, 30, 5]); i++; }
  const tall = list.length; spread(13, 1500, 2600, 260, 540, [90, 230]); spread(46, 2800, 9500, 220, 700, [140, 420]);
  const tables = new THREE.Mesh(tablesOf(list), s.paint(ROCK));
  // the woods: whole trees on the tables near by, light ones on those far off
  const near = [], far = [], free = (i, x, z) => wetAt(i, x, z) > 5 && !(i === 0 && turnOff(Math.atan2(z - TABLES[0][1], x - TABLES[0][0]), FACE) < 0.85 && Math.hypot(x - TABLES[0][0], z - TABLES[0][1]) > 75);
  for (const [i, m] of list) { if (i >= tall + 13) break; const want = i < 5 ? 245 : i < 10 ? 250 : i < tall ? 15 : 95; for (let k = 0, got = 0; k < want * 7 && got < want; k++) { const t = r.range(0, 6.283), q = Math.sqrt(r.next()) * 0.975, d = (rimOf(m, t, m[3] - 4) - 4) * q, x = m[0] + Math.cos(t) * d, z = m[1] + Math.sin(t) * d; if ((woods(x, z) < 0.47 && r.next() < 0.93 && q < 0.9) || !free(i, x, z)) continue; const size = (i < tall ? 9 : 13) * r.range(0.75, 1.5); got++; (i < 5 || (i > 9 && i < tall) ? near : far).push(new THREE.Matrix4().compose(V(x, topAt(i, m, x, z) - 1, z), turn.setFromAxisAngle(up, r.range(0, 6.3)), V(size * r.range(0.9, 1.25), size, size * r.range(0.9, 1.25)))); } }
  const lump = (x, y, z, w, h = 0.8) => { const g = new THREE.IcosahedronGeometry(w, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.8 + 0.5 * folds(p.getX(i) * 5 / w + x * 9 + 20, (p.getY(i) * 5 + p.getZ(i) * 7) / w + 20); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } return g.scale(1, h, 1).translate(x, y, z); }, stem = new THREE.CylinderGeometry(0.06, 0.11, 1.1, 5, 1, true).translate(0, 0.5, 0), smooth = (g) => { const p = g.attributes.position, n = g.attributes.normal, k = g.attributes.aPart, at = V(); for (let i = 0; i < p.count; i++) if (k.getX(i) > 0) n.setXYZ(i, ...at.fromBufferAttribute(p, i).sub(V(0, 1.1, 0)).normalize().toArray()); return g; };
  const tree = smooth(parts([stem, 0], [lump(0.06, 1.7, -0.14, 0.66), 1], [lump(0.64, 1.16, 0.26, 0.58), 1], [lump(-0.58, 1.28, 0.12, 0.6), 1])), light = smooth(parts([lump(0, 1.2, 0, 1, 0.72), 1]));
  // the falls, each from its lip
  const position = [], on = [], index = []; FALLS.forEach(([i, t, wide, long], w) => { const m = TABLES[i], lip = rimOf(m, t, m[3] - 4), base = position.length / 3; for (let k = 0; k <= 48; k++) for (let j = 0; j <= 10; j++) { const v = k / 48, u = j / 10, e = (u - 0.5) * wide * (1 + 0.5 * v), y = m[3] + 3 - v * long - (v < 0.02 ? 0 : 2), out = lip - 6 + 13 * Math.sqrt(v) + 15 * v + Math.max(0, rimOf(m, t, y) - lip) * 1.0 + 3 * Math.cos((u - 0.5) * 3); position.push(m[0] + Math.cos(t) * out - Math.sin(t) * e, y, m[1] + Math.sin(t) * out + Math.cos(t) * e); on.push(u, v, long, w * 0.13); } for (let k = 0; k < 48; k++) for (let j = 0; j < 10; j++) { const a = base + k * 11 + j; index.push(a, a + 11, a + 1, a + 1, a + 11, a + 12); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('aOn', new THREE.Float32BufferAttribute(on, 4)); g.setIndex(index); g.computeVertexNormals();
  const falls = new THREE.Mesh(g, s.paint(FALL, AT, {}, THREE.DoubleSide)); falls.material.transparent = true; falls.material.depthWrite = false; falls.renderOrder = 105;
  // what is built
  const b = builder(); monastery(b, r); const lip = (i, j, over = 0) => { const m = TABLES[i], o = TABLES[j], t = Math.atan2(o[1] - m[1], o[0] - m[0]) + over, [x, , z] = wallAt(t, m[3] - 4, -4, m); return [x, m[3] + 3, z]; };
  bridge(b, lip(0, 1, 0.1), lip(1, 0), 46); bridge(b, lip(0, 2, -0.1), lip(2, 0), 52); bridge(b, lip(1, 3), lip(3, 1), 34); bridge(b, lip(0, 6), lip(6, 0), 44); bridge(b, lip(1, 5), lip(5, 1), 50); const mast = (p, y) => [p[0], p[1] + y, p[2]];
  cable(b, mast(wallAt(FACE + 0.32, 440, 22), 42), mast(lip(3, 0), 46), 40, [0.16, 0.45, 0.78]); cable(b, mast(lip(2, 4), 46), mast(lip(4, 2), 46), 26, [0.3, 0.68]);
  const [mx, , mz] = wallAt(1.25, 436, -6, TABLES[1]); b.at(mx, 436, mz).drum([0, 2, 0], 13, 8, STONE).truss([0, 4, 0], [0, 78, 0], 7, 9, RED, 0.6).drum([0, 79, 0], 6, 2.5, GOLD).beam([0, 80, 0], [0, 92, 0], 0.8, DARK).ball([0, 93, 0], 1.6, WARM, 3); airship(b, [mx + 3, 436 + 84, mz + 3], 1.2);
  for (const [i, n] of [[1, 3], [2, 4], [3, 3], [4, 2], [5, 3], [6, 3]]) for (let k = 0; k < n; k++) { const m = TABLES[i], t = r.range(0, 6.283), d = m[2] * r.range(0.3, 0.62), x = m[0] + Math.cos(t) * d, z = m[1] + Math.sin(t) * d; if (wetAt(i, x, z) < 14) continue; b.at(x, topAt(i, m, x, z), z, r.range(0, 3)); if (k === 1) dome(b, 12, 16); else hall(b, r.range(20, 30), 14, 20, { tiers: 1 + k }); }
  const built = b.mesh(builtPaint(AIR, s.uniforms, [0.36, 0.33, 0.28], { shadow: SHADOW_TWO, kinds: KINDS, stain: 'c = mix(c, c * vec3(0.62, 0.55, 0.5), smoothstep(0.48, 0.7, streak * 0.6 + wear * 0.5) * 0.7);' }));
  // spray where the falls come apart
  const puffs = []; for (const [i, t, w, long] of FALLS) { const m = TABLES[i]; for (let k = 0; k < 4; k++) { const y = m[3] - long * (0.62 + 0.13 * k), [x, , z] = wallAt(t, y, 30 + 9 * k, m); puffs.push([x, y, z, w * (1.3 + 0.7 * k), w * (1.5 + 0.6 * k)]); } }
  const spray = s.soft(puffs, `${SHADOW_TWO}\n${AIR}`, 'c = hazed(mix(vec3(0.34, 0.38, 0.56), vec3(0.8, 0.52, 0.44), sunAt(vAt + uSunWay * 30.0) * (0.4 + 0.8 * n)), vAt); a *= 0.3;');
  const casts = [tables, built, s.many(tree, near, TREE, {}, THREE.DoubleSide), s.many(light, far, TREE, {}, THREE.DoubleSide)], cloud = cloudOver(s.uniforms, AIR, casts);
  object.add(...casts, falls, spray, cloud.sheet); const place = s.place(object, casts, [tables]);
  return { ...place, bake(renderer) { place.bake(renderer); cloud.on(renderer); }, update(time, camera) { place.update(time); cloud.draw(camera); } };
}
