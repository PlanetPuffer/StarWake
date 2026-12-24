// A desert's storms on screen: its two walls of dust and its two tornadoes (sim/hazards.js), and the air inside a wall.
// Each is one draw: a plain hull round it whose fragment shader walks the view ray into the dust, so its outline is as
// soft as dust from any distance and there is no mesh to see the corners of. The shape it walks into is the rule's own
// (WALL_GAP and FUNNEL_GAP below; tests/storm.test.js runs them against the sim's), pushed in and out by billows.
//
// What a frame does is move uniforms. At load, on a desert only, the ground's heights are baked into a map, which cuts the
// dust softly where it meets the ground, and, the first time, the billows' noise into a small 3D texture.
import * as THREE from 'three';
import { STORM_SHAPE, STORM_TOP, TORNADO, stormGap } from '../sim/hazards.js';
import { DUST, sunDirection } from './surface.js';

export const STORM_FOG = [20, 160];  // the fog's near and far inside a wall…
export const EDGE = [25, -35];       // …closing in from this far outside its edge to this far in
const MAP = 160, MAP_HALF = 2100;    // the ground map: this many texels over this far each way
const NOISE = 64, CELLS = 8;         // the noise: a cube this many texels a side, of this many cells
const STEP = 2 ** 14;                // its texels baked at a time (see bakeStormNoise)
const TILE = 640;                    // a wall's billows repeat this far apart
const PUFFS = { high: 22, low: 8 };  // dust blowing past the camera in a wall…
const PUFF_BOX = 200;                // …wrapped in a box this wide round it…
const PUFF_WIND = 45;                // …this fast

const f = (v) => v.toFixed(5);

/**
 * How deep in dust a camera `gap` outside a wall's edge is (see stormGap), 0 in clear air to 1: what the fog, the sky
 * and the puffs go by.
 */
export const dustDepth = (gap) => 1 - THREE.MathUtils.smoothstep(gap, EDGE[1], EDGE[0]);

/**
 * `color` as the film curve shows it (three's ACES, at an exposure of 1). On High the whole picture goes through the curve;
 * on Low each material does and three then lays its fog over the result, so there the fog must be given its colour as seen
 * to meet a sky that is not.
 */
export function filmed({ r, g, b }) {
  const k = 1 / 0.6, curve = (v) => (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.4329510) + 0.238081);
  const x = curve(k * (0.59719 * r + 0.35458 * g + 0.04823 * b)), y = curve(k * (0.07600 * r + 0.90834 * g + 0.01566 * b)), z = curve(k * (0.02840 * r + 0.13383 * g + 0.83777 * b));
  return new THREE.Color(1.60475 * x - 0.53108 * y - 0.07367 * z, -0.10208 * x + 1.10813 * y - 0.00605 * z, -0.00327 * x - 0.07276 * y + 1.07602 * z);
}

/** `funnel`'s radius (see sim/hazards.js funnelRadius) as GLSL, a share of its scale at the share of its height `k` names. */
export const funnelRadiusGLSL = ({ waist, foot, footTo, flare, flareFrom }, k) =>
  `(${f(waist)} + ${f(foot)} * (1.0 - smoothstep(0.0, ${f(footTo)}, ${k})) + ${f(flare)} * smoothstep(${f(flareFrom)}, 1.0, ${k}))`;

/**
 * sim/hazards.js stormGap in GLSL, from an offset from the wall's centre (y over the mean ground): uFace the way it
 * faces (cos, sin), uSize its reach that way and across it, uLobeC and uLobeS its lobes' reaches by their phases' cosine
 * and sine. Its lobes' sines come from the angle's own by the multiple-angle formulas. Scalars only: the test runs it.
 */
export const WALL_GAP = /* glsl */ `
float wallGap(float x, float y, float z) {
  float along = (uFace.x * x + uFace.y * z) / uSize.x, across = (uFace.x * z - uFace.y * x) / uSize.y;
  float r = max(sqrt(along * along + across * across), 0.00001), s = across / r, c = along / r;
  float s3 = s * (3.0 - 4.0 * s * s), c3 = c * (4.0 * c * c - 3.0);
  float s5 = s * (5.0 + s * s * (16.0 * s * s - 20.0)), c5 = c * (5.0 + c * c * (16.0 * c * c - 20.0));
  float s9 = s3 * (3.0 - 4.0 * s3 * s3), c9 = c3 * (4.0 * c3 * c3 - 3.0);
  float lobe = 1.0 + s3 * uLobeC.x + c3 * uLobeS.x + s5 * uLobeC.y + c5 * uLobeS.y + s9 * uLobeC.z + c9 * uLobeS.z;
  float u = along / lobe, v = across / lobe, w = max(0.0, y - ${f(STORM_TOP * STORM_SHAPE.dome)}) / ${f(STORM_TOP * (1 - STORM_SHAPE.dome))};
  float q = max(sqrt(u * u + v * v + w * w), 0.001);
  float gu = u / uSize.x, gv = v / uSize.y, gw = w / ${f(STORM_TOP * (1 - STORM_SHAPE.dome))};
  return (q - 1.0) * q / max(sqrt(gu * gu + gv * gv + gw * gw), 0.001 / uSize.x);
}`;

/** How far an offset from a tornado's foot is outside its column (see inSpout), uSway its lean's turn. Scalars only: the test runs it. */
export const FUNNEL_GAP = /* glsl */ `
float funnelGap(float x, float y, float z) {
  float k = clamp(y / ${f(TORNADO.height)}, 0.0, 1.0);
  float dx = x - ${f(TORNADO.lean)} * k * sin(4.2 * k + uSway), dz = z - ${f(TORNADO.lean)} * k * cos(3.3 * k + uSway);
  return sqrt(dx * dx + dz * dz) - ${f(TORNADO.radius)} * ${funnelRadiusGLSL(TORNADO, 'k')};
}`;

let noise = null;

/**
 * The billows, baked once and shared: puffs with creases between them, two octaves in red and two finer ones in green,
 * tiling; 16 bits, so nothing bands.
 */
export function stormNoise() {
  for (const step of bakeStormNoise()) void step;
  return noise;
}

/** `stormNoise` baked in steps, for who has frames to draw meanwhile: a generator, done at once if it is there. */
export function* bakeStormNoise() {
  if (noise) return;
  const n = NOISE, P = CELLS, base = new Float32Array(n * n * n), grads = new Float32Array(P * P * P * 3);
  let seed = 12345;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff) * 2 - 1;
  for (let i = 0; i < grads.length; i += 3) {
    const a = rnd(), b = rnd(), c = rnd(), l = Math.hypot(a, b, c) || 1;
    grads[i] = a / l; grads[i + 1] = b / l; grads[i + 2] = c / l;
  }
  const S = n / P, fade = new Float32Array(S);
  for (let i = 0; i < S; i++) { const t = i / S; fade[i] = t * t * t * (t * (t * 6 - 15) + 10); }
  const corner = (ix, iy, iz, x, y, z) => {
    const g = ((iz % P) * P * P + (iy % P) * P + (ix % P)) * 3;
    return grads[g] * x + grads[g + 1] * y + grads[g + 2] * z;
  };
  for (let at = 0; at < base.length; at++) {
    if (at % STEP === 0) yield;
    const x = at % n, y = Math.floor(at / n) % n, z = Math.floor(at / (n * n));
    const ix = Math.floor(x / S), iy = Math.floor(y / S), iz = Math.floor(z / S), fx = x / S - ix, fy = y / S - iy, fz = z / S - iz;
    const u = fade[x % S], v = fade[y % S], w = fade[z % S];
    const row = (j, k) => { const a = corner(ix, iy + j, iz + k, fx, fy - j, fz - k); return a + (corner(ix + 1, iy + j, iz + k, fx - 1, fy - j, fz - k) - a) * u; };
    const near = row(0, 0) + (row(1, 0) - row(0, 0)) * v, far = row(0, 1) + (row(1, 1) - row(0, 1)) * v;
    const raw = near + (far - near) * w;
    base[at] = Math.sqrt(raw * raw + 0.003) * 2.2; // a crease is where the noise crosses nought
  }
  // An octave of it is it read at twice the stride.
  const m = n - 1, puff = (x, y, z, o, by) => base[(((z * o + by) & m) * n + ((y * o + by) & m)) * n + ((x * o + by) & m)];
  const out = new Uint16Array(n * n * n * 2), half = THREE.DataUtils.toHalfFloat;
  for (let i = 0, at = 0; i < base.length; i++, at += 2) {
    if (i % STEP === 0) yield;
    const x = i % n, y = Math.floor(i / n) % n, z = Math.floor(i / (n * n));
    out[at] = half(0.7 * puff(x, y, z, 1, 0) + 0.3 * puff(x, y, z, 2, 11));
    out[at + 1] = half(0.65 * puff(x, y, z, 2, 23) + 0.35 * puff(x, y, z, 4, 5));
  }
  const tex = new THREE.Data3DTexture(out, n, n, n);
  tex.format = THREE.RGFormat;
  tex.type = THREE.HalfFloatType;
  tex.wrapS = tex.wrapT = tex.wrapR = THREE.RepeatWrapping;
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  noise = tex;
}

/** The ground's heights over the mean, MAP texels a side, for the shaders. */
export function bakeGround(terrain) {
  const data = new Uint16Array(MAP * MAP);
  for (let j = 0, at = 0; j < MAP; j++) for (let i = 0; i < MAP; i++, at++) {
    data[at] = THREE.DataUtils.toHalfFloat(terrain.surfaceAt(((i + 0.5) / MAP * 2 - 1) * MAP_HALF, ((j + 0.5) / MAP * 2 - 1) * MAP_HALF) - terrain.mean);
  }
  const tex = new THREE.DataTexture(data, MAP, MAP, THREE.RedFormat, THREE.HalfFloatType);
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

// The hull: a unit box, placed by uniforms, not the mesh's own matrix, whose position only says how far off it is among
// what is drawn see-through. Its far faces are drawn, so it is there from inside too.
const HULL = /* glsl */ `
uniform vec3 uAt, uHalf;
uniform vec2 uFace;
varying vec3 vW;
void main() {
  vec3 p = position * uHalf;
  vW = uAt + vec3(uFace.x * p.x - uFace.y * p.z, p.y, uFace.y * p.x + uFace.x * p.z);
  gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
}`;

const DUST_HEAD = /* glsl */ `
precision highp sampler3D;
uniform sampler3D uNoise;
uniform sampler2D uGround;
uniform mat4 projectionMatrix;
uniform vec3 uAt, uHalf, uSunDir, uFogColor;
uniform vec2 uFace, uFog;
uniform float uTime, uMean, uFine, uInside;
varying vec3 vW;
#define LEFT (uFine > 0.5 ? 0.06 : 0.12) // with this much of the view left through the dust, it is as good as solid
/** The ground's height over the mean under a point, from the map. */
float ground(vec2 xz) { return textureLod(uGround, xz / ${f(MAP_HALF * 2)} + 0.5, 0.0).r; }
/** Where a ray from o along d is within a cylinder of radius (or oval of radii) e round the hull's middle: from .x to .y, or .y < .x. */
vec2 within(vec2 o, vec2 d, vec2 e) {
  o /= e; d /= e;
  float a = max(dot(d, d), 1e-9), b = dot(o, d), c = dot(o, o) - 1.0, h = b * b - a * c;
  if (h < 0.0) return vec2(1.0, 0.0);
  h = sqrt(h);
  return vec2(-b - h, -b + h) / a;
}
/** Dust of colour c and cover a, at distance t along a ray: hazed as the ground is, and at that depth, so what stands in front of it shows. */
void put(vec3 c, float a, float t, float ahead) {
  float haze = smoothstep(uFog.x, uFog.y, t);
  c = mix(c, uFogColor, haze * mix(0.9, 1.0, uInside));
  float z = max((t - 12.0) * ahead, 0.5); // a little nearer, as the map of the ground is a little off the ground
  gl_FragDepth = clamp(0.5 + 0.5 * (projectionMatrix[2][2] * -z + projectionMatrix[3][2]) / z, 0.0, 1.0);
  c += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 400.0; // under a step of 8 bits, so its slow shades do not band
  gl_FragColor = vec4(max(c, 0.0), a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
/** Light x eased into 0 to 1, so the deepest shade still has shape in it. */
float level(float x) { x = (x - 0.48) * 2.1; return clamp(0.5 + 0.54 * x / sqrt(1.0 + x * x), 0.0, 1.0); }
/** Dust's colour from s, 0 in its creases to 1 in the sun. */
vec3 shade(float s) {
  const vec3 dark = vec3(0.17, 0.088, 0.042), mid = vec3(0.37, 0.215, 0.105), hi = vec3(0.62, 0.41, 0.225);
  return s < 0.5 ? mix(dark, mid, s * 2.0) : mix(mid, hi, s * 2.0 - 1.0);
}`;

const WALL = /* glsl */ `
${DUST_HEAD}
uniform vec2 uSize, uWind;
uniform vec3 uLobeC, uLobeS;
${WALL_GAP}
const float STRAY = 50.0; // the billows' push, crease to crown
float billow(vec2 n) { return min(0.78 * n.r + 0.22 * n.g, 1.0); }
vec3 tile(vec3 q) { return (q + vec3(uFace.x, 0.0, uFace.y) * uTime * -5.0 + vec3(0.0, -uTime * 6.0, 0.0)) / ${f(TILE)}; }
void main() {
  vec3 ro = cameraPosition - uAt, rd = normalize(vW - cameraPosition);
  vec2 span = within(vec2(dot(ro.xz, uFace), dot(ro.xz, vec2(-uFace.y, uFace.x))), vec2(dot(rd.xz, uFace), dot(rd.xz, vec2(-uFace.y, uFace.x))), uHalf.xz);
  if (rd.y < 0.0) span.x = max(span.x, (uHalf.y - ro.y) / rd.y);
  else if (ro.y > uHalf.y) span.y = -1.0;
  else span.y = min(span.y, (uHalf.y - ro.y) / max(rd.y, 1e-4));
  float t = max(span.x, 14.0), clear = 1.0;
  if (t >= span.y) discard;
  int steps = uFine > 0.5 ? 24 : 12;
  vec4 met = vec4(0.0); // of the dust the ray met, by its cover: how far along it, its noise and how far under the edge
  for (int i = 0; i < steps; i++) {
    vec3 p = ro + rd * t;
    float gap = wallGap(p.x, p.y, p.z), step = gap - mix(62.0, 26.0, smoothstep(40.0, 90.0, p.y)); // as far as no dust can be
    if (step < 8.0) {
      float over = p.y < 200.0 ? p.y - ground(p.xz + uAt.xz) : 300.0;
      if (over < -30.0) break; // in the rock (a little under may be the map's own blur of a spire the ray goes by: no dust there, but walk on)
      if (over < 0.0) step = 14.0;
      else {
        vec2 n = textureLod(uNoise, tile(p), 0.0).rg;
        float b = billow(n), skirt = 26.0 * (1.0 - smoothstep(0.0, 45.0, over)); // dust spilling out along the ground
        float s = gap - STRAY * (b - 0.5) - skirt * (0.4 + b);
        float thick = smoothstep(12.0, -21.0, s);
        step = max(s * 0.8, uFine > 0.5 ? 10.0 : 25.0);
        if (uFine > 0.5 && gap > -10.0) { // wisps torn off it, streaming by
          float w = textureLod(uNoise, vec3(dot(p.xz, uWind) - uTime * 38.0, p.y * 2.6, dot(p.xz, vec2(-uWind.y, uWind.x)) * 1.7) / 700.0, 0.0).r;
          thick = max(thick, 0.12 * smoothstep(0.4, 0.95, w) * smoothstep(46.0, 6.0, gap));
        }
        if (thick > 0.0) {
          float cover = 1.0 - exp(-thick * step * 0.105 * smoothstep(12.0, 90.0, t) * smoothstep(-4.0, 24.0, over));
          met += clear * cover * vec4(t, n, gap);
          clear *= 1.0 - cover;
          if (clear < LEFT) break;
        }
      }
    }
    t += step;
    if (t > span.y) break;
  }
  float a = min((1.0 - clear) / (1.0 - LEFT), 1.0) * (1.0 - smoothstep(0.9, 1.0, uInside));
  if (a < 0.004) discard;
  met /= 1.0 - clear;
  t = met.x;
  vec2 n = met.yz;
  vec3 p = ro + rd * t;
  // The sun on it: how much further out of the dust it is a little way toward the sun, near and further off.
  float here = met.w - STRAY * billow(n);
  float far, near, fine;
  if (uFine > 0.5) {
    vec3 q = tile(p), s1 = p + uSunDir * 12.0, s2 = p + uSunDir * 45.0;
    far = (wallGap(s2.x, s2.y, s2.z) - STRAY * billow(textureLod(uNoise, tile(s2), 0.0).rg) - here) / 45.0;
    near = (wallGap(s1.x, s1.y, s1.z) - STRAY * billow(textureLod(uNoise, tile(s1), 0.0).rg) - here) / 12.0;
    fine = 0.6 * textureLod(uNoise, q * 2.3 + 0.37, 0.0).g + 0.4 * textureLod(uNoise, q * 5.1 + 0.71, 0.0).g;
  } else { // from the wall's own round, and one look at the billow on the sun's side
    vec2 side = vec2(-uFace.y, uFace.x), o = vec2(dot(p.xz, uFace), dot(p.xz, side)) / (uSize * uSize);
    vec3 out1 = vec3(uFace * o.x + side * o.y, max(p.y - ${f(STORM_TOP * STORM_SHAPE.dome)}, 0.0) / ${f((STORM_TOP * (1 - STORM_SHAPE.dome)) ** 2)}).xzy;
    out1 /= max(length(out1), 1e-6);
    far = dot(out1, uSunDir);
    near = far + (here + 25.0 - met.w - STRAY * (billow(textureLod(uNoise, tile(p + uSunDir * 24.0), 0.0).rg) - 0.5)) / 24.0;
    fine = n.g;
  }
  float lit = 0.5 + 0.3 * clamp(near, -1.2, 1.2) + 0.28 * clamp(far, -1.0, 1.0);
  float s = level(lit * 0.62 - 0.02 + (n.r - 0.42) * 0.62 + (fine - 0.45) * 0.26 + 0.2 * smoothstep(0.0, 330.0, p.y));
  vec3 c = mix(vec3(0.40, 0.235, 0.115), shade(s), 0.25 + 0.75 * smoothstep(0.0, 80.0, p.y - ground(p.xz + uAt.xz))); // its foot takes the sand's colour
  put(c, a, t, -(viewMatrix * vec4(rd, 0.0)).z);
}`;

const FUNNEL = /* glsl */ `
${DUST_HEAD}
uniform float uSway;
${FUNNEL_GAP}
/** The noise's place on the column: wound round it, climbing as it turns, so its dust is drawn out along the twist. */
vec3 wind(vec3 p) {
  float k = clamp(p.y / ${f(TORNADO.height)}, 0.0, 1.0);
  vec2 d = p.xz - ${f(TORNADO.lean)} * k * vec2(sin(4.2 * k + uSway), cos(3.3 * k + uSway));
  float a = atan(d.y, d.x) / 6.2831853;
  float turn = a - p.y / 330.0 + uTime * 0.45; // a strand climbs a turn in this much height
  return vec3(turn, p.y / 900.0 + 0.13 * sin(6.2831853 * a), length(d) / 300.0);
}
void main() {
  vec3 ro = cameraPosition - uAt, rd = normalize(vW - cameraPosition);
  vec2 span = within(ro.xz, rd.xz, uHalf.xz);
  if (rd.y < 0.0) span.x = max(span.x, (uHalf.y - ro.y) / rd.y);
  else if (ro.y > uHalf.y) span.y = -1.0;
  else span.y = min(span.y, (uHalf.y - ro.y) / max(rd.y, 1e-4));
  float t = max(span.x, 0.0), clear = 1.0, sum = 0.0;
  if (t >= span.y) discard;
  int steps = uFine > 0.5 ? 30 : 13;
  for (int i = 0; i < steps; i++) {
    vec3 p = ro + rd * t;
    float k = p.y / ${f(TORNADO.height)}, gap = funnelGap(p.x, p.y, p.z), step = gap - 30.0;
    if (p.y < -30.0) break;
    float far = length(p.xz) - 70.0; // the dust its foot throws out
    if (p.y < 90.0) step = min(step, max(far, p.y - 70.0));
    if (step < 8.0) {
      float over = p.y + uAt.y - uMean - ground(p.xz + uAt.xz);
      if (over < -3.0) break;
      float r = ${f(TORNADO.radius)} * ${funnelRadiusGLSL(TORNADO, 'k')};
      vec2 n = textureLod(uNoise, wind(p), 0.0).rg;
      float b = 0.6 * n.r + 0.4 * n.g;
      float s = gap - r * 0.9 * (b - 0.62); // torn: its edge eaten well in, and out a little
      float thick = smoothstep(r * 0.3, -r * 0.6, s) * (1.0 - smoothstep(${f(TORNADO.thins)}, 1.0, k)) * 3.2 / r;
      thick += 0.05 * smoothstep(0.25, 0.75, b + 0.25 - max(far + 25.0, 0.0) / 45.0 - over / 95.0) * smoothstep(-3.0, 6.0, over);
      step = max(min(s, 40.0) * 0.7, r * (uFine > 0.5 ? 0.16 : 0.34) + 2.0);
      float cover = 1.0 - exp(-thick * step * smoothstep(2.0, 25.0, t));
      sum += clear * cover * t;
      clear *= 1.0 - cover;
      if (clear < LEFT) break;
    }
    t += max(step, 3.0) * 0.85;
    if (t > span.y) break;
  }
  float a = min((1.0 - clear) / (1.0 - LEFT), 1.0) * (1.0 - uInside);
  if (a < 0.004) discard;
  t = sum / (1.0 - clear);
  vec3 p = ro + rd * t;
  float k = clamp(p.y / ${f(TORNADO.height)}, 0.0, 1.0);
  vec2 n = textureLod(uNoise, wind(p), 0.0).rg, out2 = normalize(p.xz - ${f(TORNADO.lean)} * k * vec2(sin(4.2 * k + uSway), cos(3.3 * k + uSway)) + 1e-4);
  float lit = 0.5 + 0.5 * dot(out2, uSunDir.xz);
  float s = level(0.12 + lit * 0.5 + (n.r - 0.45) * 0.55 + (n.g - 0.45) * 0.4 + 0.15 * k);
  put(mix(vec3(0.40, 0.235, 0.115), shade(s), 0.35 + 0.65 * smoothstep(0.0, 70.0, p.y)), a, t, -(viewMatrix * vec4(rd, 0.0)).z);
}`;

const PUFF_VERTEX = /* glsl */ `
attribute vec4 aAt; // its place in the box, a share of it, and its size
attribute vec3 aLook; // its shade, its cover and its speed
uniform vec2 uWind;
uniform float uTime, uInside;
varying vec2 vUv;
varying vec3 vLook;
void main() {
  vec2 home = aAt.xz * ${f(PUFF_BOX)} + uWind * uTime * aLook.z - cameraPosition.xz;
  vec3 at = vec3(mod(home.x, ${f(PUFF_BOX)}) - ${f(PUFF_BOX / 2)}, (aAt.y - 0.4) * 70.0, mod(home.y, ${f(PUFF_BOX)}) - ${f(PUFF_BOX / 2)});
  float off = length(at.xz), a = aAt.y * 40.0, c = cos(a), s = sin(a);
  vUv = uv;
  vLook = vec3(aLook.x, aLook.y * uInside * smoothstep(22.0, 50.0, off) * (1.0 - smoothstep(80.0, 100.0, off)), aAt.y * 7.0 + uTime * 0.03);
  vec4 v = viewMatrix * vec4(at + cameraPosition, 1.0);
  v.xy += vec2(c * position.x - s * position.y, s * position.x + c * position.y) * aAt.w;
  gl_Position = projectionMatrix * v;
}`;
const PUFF_FRAGMENT = /* glsl */ `
precision highp sampler3D;
uniform sampler3D uNoise;
varying vec2 vUv;
varying vec3 vLook;
void main() {
  vec2 c = vUv - 0.5;
  float b = textureLod(uNoise, vec3(c * vec2(0.22, 0.5) + vLook.z, vLook.z), 0.0).r; // a torn streak of it, not a ball
  float a = smoothstep(0.5, 0.05, length(c * vec2(1.0, 1.0 + 1.2 * b))) * smoothstep(0.12, 0.8, b) * vLook.y;
  gl_FragColor = vec4(mix(vec3(0.17, 0.09, 0.04), vec3(0.56, 0.37, 0.2), vLook.x), a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/**
 * The storms of the desert `sim` in `root`, the fog of `scene` theirs to close: `update(time, camera, quality)` each
 * frame moves them, and returns how deep in a wall of dust the camera is, 0 to 1.
 */
export function createStorms(sim, root, scene) {
  const { terrain, hazards: h } = sim;
  const map = bakeGround(terrain), box = new THREE.BoxGeometry(2, 2, 2);
  const shared = {
    uNoise: { value: stormNoise() }, uGround: { value: map }, uSunDir: { value: sunDirection(terrain.plan) }, uFogColor: { value: scene.fog.color.clone() },
    uFog: { value: new THREE.Vector2(scene.fog.near, scene.fog.far) }, uTime: { value: 0 }, uMean: { value: terrain.mean }, uFine: { value: 1 }, uInside: { value: 0 },
  };
  const hull = (fragmentShader, uniforms) => {
    const material = new THREE.ShaderMaterial({ vertexShader: HULL, fragmentShader, transparent: true, depthWrite: false, side: THREE.BackSide, fog: false, uniforms: { ...shared, ...uniforms } });
    const mesh = new THREE.Mesh(box, material);
    mesh.name = 'storm';
    mesh.frustumCulled = false; // its place is in its uniforms
    root.add(mesh);
    return mesh;
  };
  const { long, short, lobes } = STORM_SHAPE, reach = lobes.reduce((sum, [, r]) => sum + r, 1), past = 95, over = 40; // the dust strays 73 from the edge at its foot, 37 at its top
  const { wind } = terrain.plan, along = new THREE.Vector2(Math.cos(wind), Math.sin(wind));
  const walls = h.storms.map((s) => {
    const by = (turn) => new THREE.Vector3(...lobes.map(([, r, share]) => r * turn(share * s.phase)));
    return { s, mesh: hull(WALL, {
      uAt: { value: new THREE.Vector3() }, uHalf: { value: new THREE.Vector3() }, uFace: { value: new THREE.Vector2() },
      uSize: { value: new THREE.Vector2() }, uWind: { value: along }, uLobeC: { value: by(Math.cos) }, uLobeS: { value: by(Math.sin) },
    }) };
  });
  const wide = TORNADO.radius * (TORNADO.waist + TORNADO.flare) + TORNADO.lean;
  const tornadoes = h.spouts.map((p) => ({ p, mesh: hull(FUNNEL, {
    uAt: { value: new THREE.Vector3() }, uHalf: { value: new THREE.Vector3(wide, TORNADO.height, wide) }, uFace: { value: new THREE.Vector2(1, 0) }, uSway: { value: 0 },
  }) }));
  const hulls = [...walls, ...tornadoes];

  // The puffs: one instanced draw, wrapped round the camera by their shader.
  const puffs = new THREE.InstancedBufferGeometry(), quad = new THREE.PlaneGeometry(1, 1);
  puffs.index = quad.index;
  for (const k of ['position', 'uv']) puffs.setAttribute(k, quad.attributes[k]);
  const at = new Float32Array(PUFFS.high * 4), look = new Float32Array(PUFFS.high * 3);
  for (let i = 0; i < PUFFS.high; i++) {
    const r = (n) => { const v = Math.sin((i + 1) * 127.1 + n * 311.7) * 43758.5453; return v - Math.floor(v); }; // a fixed scatter
    at.set([r(3), r(4), r(5), 50 + 60 * r(1)], i * 4);
    look.set([i % 2, 0.3 + 0.25 * r(6), 0.7 + 0.6 * r(7)], i * 3);
  }
  puffs.setAttribute('aAt', new THREE.InstancedBufferAttribute(at, 4));
  puffs.setAttribute('aLook', new THREE.InstancedBufferAttribute(look, 3));
  const blown = new THREE.Mesh(puffs, new THREE.ShaderMaterial({
    vertexShader: PUFF_VERTEX, fragmentShader: PUFF_FRAGMENT, transparent: true, depthWrite: false, fog: false,
    uniforms: { uNoise: shared.uNoise, uWind: { value: along.clone().multiplyScalar(PUFF_WIND) }, uTime: shared.uTime, uInside: shared.uInside },
  }));
  blown.name = 'puffs';
  blown.frustumCulled = false;
  root.add(blown);

  const { fog } = scene, clear = { near: fog.near, far: fog.far, color: fog.color.clone() }, haze = shared.uFogColor.value;
  const close = (from, to, k) => from * (to / from) ** k; // by shares, so the last of the edge does not open the view its dust had shut
  const seen = filmed(DUST);
  return {
    update(time, camera, quality) {
      const c = camera.position;
      let inside = 0;
      for (const w of walls) {
        const { s } = w, u = w.mesh.material.uniforms, a = s.radius * short, b = s.radius * long;
        const gap = stormGap(s, terrain.mean, c.x, c.y, c.z);
        inside = Math.max(inside, dustDepth(gap));
        u.uAt.value.set(s.x, terrain.mean, s.z);
        u.uSize.value.set(a, b);
        u.uHalf.value.set(a * reach + past, STORM_TOP + over, b * reach + past);
        u.uFace.value.set(Math.cos(s.heading), Math.sin(s.heading));
        toward(w.mesh.position, u.uAt.value, c, gap);
      }
      for (const { p, mesh } of tornadoes) {
        const u = mesh.material.uniforms;
        u.uAt.value.set(p.x, p.y, p.z);
        u.uSway.value = p.sway;
        toward(mesh.position, u.uAt.value, c, Math.hypot(c.x - p.x, c.z - p.z) - TORNADO.radius);
      }
      for (const { mesh } of hulls) mesh.visible = inside < 1; // the fog has all of them from here on
      shared.uTime.value = time;
      shared.uFine.value = quality === 'low' ? 0 : 1;
      shared.uInside.value = inside;
      puffs.instanceCount = PUFFS[quality] ?? PUFFS.high;
      blown.visible = inside > 0;
      fog.near = close(clear.near, STORM_FOG[0], inside);
      fog.far = close(clear.far, STORM_FOG[1], inside);
      haze.copy(clear.color).lerp(DUST, inside);
      fog.color.copy(clear.color).lerp(quality === 'low' ? seen : DUST, inside);
      shared.uFog.value.set(fog.near, fog.far);
      return inside;
    },
    dispose() {
      for (const { mesh } of hulls) { root.remove(mesh); mesh.material.dispose(); }
      root.remove(blown);
      blown.material.dispose();
      for (const o of [puffs, quad, box, map]) o.dispose();
    },
  };
}

/** Set `out` to the near side of a storm at `at`, `gap` from the camera at `c`: where it sorts among what is drawn see-through. */
function toward(out, at, c, gap) {
  out.copy(at).sub(c);
  out.setLength(Math.max(1, Math.min(gap, out.length()))).add(c);
}
