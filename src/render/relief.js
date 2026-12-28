// The ground close by: how its surface rises and falls between the terrain's own points, read from two pictures drawn once
// on the GPU (soft ground: earth, sand, snow; and broken rock), each giving the slope as well as the height, so that the
// light catches every stone and bed of it. Mipmapped, so what is finer than a pixel is level. grounddetail.js wears it on
// the wild grounds, streetwear.js on a city's, and sites.js under the targets. All of its light is read from the scene's
// own lights as they stand (the hour may move them): nothing here holds a sun or a colour of its own.
import * as THREE from 'three';
import { sunless } from './groundshade.js';
import { drawOnce } from './skybake.js';

const SIDE = 512; // a picture's side, in pixels

// Tiling fields on the unit square (0 to 1 each way), from whole-number hashes so that every GPU draws the same ground.
const HEIGHTS = /* glsl */ `
varying vec2 vUv;
uniform int uRock;
uint mixed(uvec3 v) {
  v = v * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return v.z;
}
// (a cell is never more than two past the edge, and % of a negative number is undefined)
float chance(ivec2 cell, int n, int salt) { ivec2 c = (cell + n) % n; return float(mixed(uvec3(c, salt * 131 + n)) >> 8u) / 16777216.0; }
// Slopes over an n by n lattice, eased between them (no squares show), about 0.5.
float lattice(vec2 uv, int n) {
  vec2 x = uv * float(n), f = fract(x), e = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  ivec2 i = ivec2(floor(x));
  float h[4];
  for (int k = 0; k < 4; k++) { ivec2 o = ivec2(k & 1, k >> 1); float a = 6.2831853 * chance(i + o, n, 1); h[k] = dot(vec2(cos(a), sin(a)), f - vec2(o)); }
  return 0.5 + 0.7 * mix(mix(h[0], h[1], e.x), mix(h[2], h[3], e.x), e.y);
}
// n by n broken stones: each a face of its own tilt and height; and how near this is to the crack beside it.
vec2 stones(vec2 uv, int n) {
  vec2 x = uv * float(n); ivec2 i = ivec2(floor(x));
  float a = 9.0, b = 9.0, h = 0.0;
  for (int q = -1; q <= 1; q++) for (int p = -1; p <= 1; p++) {
    ivec2 c = i + ivec2(p, q);
    vec2 d = vec2(c) + 0.1 + 0.8 * vec2(chance(c, n, 2), chance(c, n, 3)) - x;
    float far = length(d);
    if (far < a) { b = a; a = far; h = 0.45 * chance(c, n, 4) + 0.35 * dot(d, 2.0 * vec2(chance(c, n, 5), chance(c, n, 6)) - 1.0) + 0.3; } else if (far < b) b = far;
  }
  float crack = 1.0 - min(1.0, (b - a) / 0.14);
  return vec2(h - 0.4 * crack, crack);
}
float grit(vec2 uv) { return lattice(uv, 5) + 0.5 * lattice(uv, 11) + 0.25 * lattice(uv, 23) + 0.125 * lattice(uv, 47) + 0.0625 * lattice(uv, 97); }
void main() {
  if (uRock == 0) { gl_FragColor = vec4((grit(vUv) - 0.55) / 0.84, 0.0, 0.0, 1.0); return; }
  float w = 0.03 * lattice(vUv, 11);
  vec2 big = stones(vUv + vec2(w, -w), 7);
  float h = big.x + 0.45 * stones(vUv + vec2(-w, w), 19).x + 0.2 * stones(vUv, 43).x + 0.35 * grit(vUv);
  gl_FragColor = vec4((h - 0.2) / 1.6, big.y, 0.0, 1.0);
}`;
const SLOPES = /* glsl */ `
varying vec2 vUv;
uniform sampler2D uHeights;
uniform float uSteep;
float at(ivec2 p) { return texelFetch(uHeights, (p + ${SIDE}) % ${SIDE}, 0).r; }
void main() {
  ivec2 p = ivec2(vUv * ${SIDE}.0);
  vec2 lean = vec2(at(p + ivec2(1, 0)) - at(p - ivec2(1, 0)), at(p + ivec2(0, 1)) - at(p - ivec2(0, 1)));
  gl_FragColor = vec4(0.5 + lean * uSteep, texelFetch(uHeights, p, 0).rg);
}`;

const picture = () => new THREE.WebGLRenderTarget(SIDE, SIDE, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 4 });
const soft = picture(), rock = picture();
/** The two pictures, one pair for the page: red and green the slope each way (0.5 level), blue the height, alpha how near a crack. */
export const RELIEF_MAPS = Object.freeze({ soft: soft.texture, rock: rock.texture });
/** Draws them: once before a planet's first frame, and again if the GPU loses them (see gfx.bake). */
export function bakeRelief(renderer) {
  const heights = new THREE.WebGLRenderTarget(SIDE, SIDE, { type: THREE.HalfFloatType, format: THREE.RGFormat, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  for (const [target, isRock, steep] of [[soft, 0, 3.2], [rock, 1, 1.6]]) {
    drawOnce(renderer, heights, HEIGHTS, { uRock: isRock });
    drawOnce(renderer, target, SLOPES, { uHeights: heights.texture, uSteep: steep });
  }
  heights.dispose();
}

/**
 * Per wild ground: `soft` how rough its level ground is; `rock` how rough its faces; `line` the steepness at which the one
 * gives way to the other, crisply; `tint` what its rock's colour is times; `level` its level ground's; `cover` a second
 * ground lying in patches on the level (its colour, how much of the ground, how solid, whether it grows there) and the `cracks` across it (their
 * colour, how strong); `fill` what the sky throws back into the shade; `beds` how far apart its rock's beds are and how
 * strong; `drift` the ridges the wind cuts (how deep, how far apart); `shine` how much the level, its cover and the rock
 * throw back of the sun and the sky; `shade` how much of the sun's light a shadow keeps, as sky light (groundshade.js), and how much brighter the
 * sun is for it, so that the planet is as light on the whole; and how much of it the lit
 * land throws back at what stands in its own shade; null on a ground so dark that no shadow is seen on it, which has none. Null: a ground with none of this (a city's is streetwear.js's, your base's its own).
 */
const wild = (over) => Object.freeze({ level: 1, cracks: { color: [0, 0, 0], strength: 0 }, beds: [0, 0], drift: [0, 1], shine: [0, 0, 0], shade: [0.2, 1.05, 0.24], ...over });
export const RELIEF = Object.freeze({
  rocky: wild({ shade: [0.28, 1.05, 0.24], soft: 0.9, rock: 1.5, line: 0.26, tint: [2.4, 2.15, 1.9], level: 0.8, cover: { color: [0.115, 0.14, 0.045], share: 0.55, strength: 0.85, grows: true }, fill: 0.46, beds: [21, 0.34] }),
  ice: wild({ shade: [0.3, 1.08, 0.08], soft: 0.85, rock: 1.1, line: 0.13, tint: [0.9, 1.25, 1.45], level: 0.92, cover: { color: [0.13, 0.36, 0.55], share: 0.42, strength: 0.82 }, cracks: { color: [0.62, 0.82, 0.95], strength: 0.55 }, fill: 0.13, beds: [9, 0.3], drift: [2.4, 26], shine: [0.05, 0.6, 0.3] }),
  desert: wild({ shade: [0.34, 1.05, 0.24], soft: 0.5, rock: 1.5, line: 0.3, tint: [1.35, 1.2, 1.1], cover: { color: [0.62, 0.4, 0.22], share: 0.3, strength: 0.5 }, cracks: { color: [0.2, 0.1, 0.05], strength: 0.4 }, fill: 0.28, beds: [15, 0.4], drift: [1.1, 30] }),
  lava: wild({ shade: null, soft: 1.1, rock: 1.6, line: 0.2, tint: [2.0, 1.6, 1.45], level: 0.84, cover: { color: [0.062, 0.035, 0.029], share: 0.4, strength: 0.8 }, fill: 0.36, shine: [0.03, 0.09, 0.1] }),
  ocean: wild({ soft: 0.8, rock: 1.5, line: 0.2, tint: [1.7, 1.6, 1.45], cover: { color: [0.09, 0.17, 0.035], share: 0.5, strength: 0.75 }, fill: 0.32, beds: [12, 0.35] }),
  alien: wild({ shade: null, soft: 1.1, rock: 1.2, line: 0.3, tint: [1.95, 1.5, 2.25], level: 0.86, cover: { color: [0.088, 0.028, 0.14], share: 0.4, strength: 0.7 }, cracks: { color: [0.02, 0.01, 0.03], strength: 0.5 }, fill: 0.52, shine: [0.02, 0.07, 0.035] }),
  forest: wild({ shade: [0.3, 1.05, 0.24], soft: 0.8, rock: 1.5, line: 0.27, tint: [1.9, 1.85, 1.75], level: 0.85, cover: { color: [0.13, 0.19, 0.04], share: 0.5, strength: 0.7, grows: true }, fill: 0.42, beds: [17, 0.34] }),
  city: null, base: null,
});

/** What grows on a ground takes something of its colour: on red rock it is rust and olive, not green. */
function growing(color, [low]) {
  const own = new THREE.Color(low), red = Math.max(0, Math.min(0.65, (1.1 * (own.r - own.g)) / own.r));
  return new THREE.Color(...color).lerp(own, red);
}

export function reliefUniforms({ biome, wind, ground }) {
  const d = RELIEF[biome], { cover } = d, tone = cover.grows ? growing(cover.color, ground) : new THREE.Color(...cover.color);
  return {
    uSoftMap: { value: RELIEF_MAPS.soft }, uRockMap: { value: RELIEF_MAPS.rock },
    uRough: { value: new THREE.Vector4(d.soft, d.rock, d.line, d.level) }, uRockTint: { value: new THREE.Color(...d.tint) },
    uCover: { value: new THREE.Vector4(tone.r, tone.g, tone.b, cover.strength) }, uCoverShare: { value: cover.share },
    uCracks: { value: new THREE.Vector4(...d.cracks.color, d.cracks.strength) }, uFill: { value: d.fill }, uBeds: { value: new THREE.Vector2(...d.beds) },
    ...(d.shade && { uLand: { value: new THREE.Color(ground[0]).lerp(new THREE.Color(ground[1]), 0.5).lerp(new THREE.Color(0xffffff), 0.25).multiplyScalar(d.shade[2]) } }),
    uDrift: { value: new THREE.Vector4(Math.cos(wind), Math.sin(wind), ...d.drift) }, uShine: { value: new THREE.Vector3(...d.shine) },
  };
}

/** What the sky throws back into the shade on `colour`, `share` of it, as the scene's sky light stands: for a material with lights. */
export const FILL_GLSL = /* glsl */ `
vec3 skyFill(vec3 colour, float share) {
#if NUM_HEMI_LIGHTS > 0
  return colour * hemisphereLights[0].skyColor * share;
#else
  return vec3(0.0);
#endif
}
`;
/** The pictures as the ground reads them, and what a wet or an icy ground throws back; after footprint and fog are declared. */
export const RELIEF_LOOK = /* glsl */ `
uniform sampler2D uSoftMap;
uniform sampler2D uRockMap;
uniform float uFill;
float gloss = 0.0;     // how much the ground shines here…
vec3 bump = vec3(0.0); // …and how far its normal leans, in the world
vec3 alongX, alongY;   // how the ground's place moves from one pixel to the next: taken before any branch
// The same turned round, so that no two sizes of it run along one another; the slope it gives is turned back.
vec4 lookTurned(sampler2D map, vec3 p, mat2 way, float scale) {
  vec4 a = textureGrad(map, way * p.xz / scale, way * alongX.xz / scale, way * alongY.xz / scale);
  a.rg = (a.rg - 0.5) * way + 0.5;
  return a;
}
#define LOOK(map, at, axes, scale) textureGrad(map, (at).axes / (scale), alongX.axes / (scale), alongY.axes / (scale))
${FILL_GLSL}
// n the leant normal and v the way to the camera, both in view space; shade how deep in a shadow it is.
vec3 shine(vec3 n, vec3 v, float shade) {
  vec3 back = vec3(0.0);
#if NUM_DIR_LIGHTS > 0
  float s = max(dot(reflect(-v, n), directionalLights[0].direction), 0.0);
  back += (1.0 - shade) * directionalLights[0].color * (0.5 * pow(s, 60.0) + 0.12 * pow(s, 9.0));
#endif
#ifdef USE_FOG
  back += fogColor * 0.7 * pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 4.0);
#endif
  return gloss * back;
}
`;
export const RELIEF_PARS = /* glsl */ `
#ifdef SHADED
uniform vec3 uLand;    // what the sunlit land throws back, in its own colour
vec3 lean;             // the ground's normal in the world, as it is drawn in the shade: steeper than it is, for the light there is soft
void leanInShade() { lean = normalize(vDetailNormal - 2.8 * bump); shadeLean = max(-0.85, 1.1 * lean.y - 0.3 - 0.8 * vDetailNormal.y); }
// What lights the ground where the sun does not: the sky, most on what looks up into it, and the sunlit land round about, on
// what looks away from the sun and down. Each stone and bed of it has its own share of both, so that a face in the shade has as
// much to see as one in the sun. n the leant normal, in view space.
vec3 thrownBack(vec3 colour, vec3 n, float share, float shade) {
#if NUM_DIR_LIGHTS > 0
  vec3 sun = directionalLights[0].direction * mat3(viewMatrix);
  float dark = ${sunless('n', 'shade')}, land = 0.55 - 0.75 * dot(lean.xz, normalize(sun.xz)) - 0.375 * lean.y;
  return skyFill(colour, share * (1.0 + dark * shadeLean)) + colour * uLand * directionalLights[0].color * (dark * sun.y * max(0.0, land));
#else
  return skyFill(colour, share);
#endif
}
#endif
uniform vec4 uRough;
uniform vec3 uRockTint;
uniform vec4 uCover;
uniform float uCoverShare;
uniform vec4 uCracks;
uniform vec2 uBeds;
uniform vec4 uDrift;
uniform vec3 uShine;
// The ground's colour at p with its normal n. Low (uFine 0) has its colours alone, from two looks.
vec3 relief(vec3 base, vec3 p, vec3 n) {
  bool close = uFine > 0.5;
  float steep = 1.0 - n.y;
  vec4 wide = LOOK(uSoftMap, p, xz, 330.0), soft = lookTurned(uSoftMap, p, mat2(0.8, 0.6, -0.6, 0.8), 61.0), fine = vec4(0.5);
  if (close && footprint < 5.0) fine = lookTurned(uSoftMap, p, mat2(0.34, -0.94, 0.94, 0.34), 8.5);
  vec3 col = mix(base, base * uPatchShade, uPatch.y * smoothstep(0.35, 0.65, wide.b));
  float edge = 0.5 * (wide.b - 0.5) + 0.5 * (soft.b - 0.5) + 0.18 * (fine.b - 0.5);
  float rocky = smoothstep(uRough.z - 0.035, uRough.z + 0.035, steep + 0.35 * edge);
  if (rocky < 1.0) {
    vec2 lean = 1.3 * (soft.rg - 0.5) + (fine.rg - 0.5) + (wide.rg - 0.5);
    if (close && uDrift.z > 0.0) { // ridges the wind has cut, long down it and steep across
      mat2 turn = mat2(uDrift.x, -uDrift.y, uDrift.y, uDrift.x);
      vec2 size = vec2(uDrift.w * 7.0, uDrift.w);
      vec4 cut = textureGrad(uSoftMap, turn * p.xz / size, turn * alongX.xz / size, turn * alongY.xz / size);
      lean += vec2(-uDrift.y, uDrift.x) * (cut.g - 0.5) * uDrift.z * (1.0 - 0.8 * torn);
      soft.b = mix(soft.b, cut.b, 0.5 - 0.5 * torn);
    }
    float cover = smoothstep(-0.04, 0.05, wide.b - 1.0 + uCoverShare + 0.45 * (soft.b - 0.5) + 0.22 * (fine.b - 0.5)) * (1.0 - torn);
    vec3 level = mix(col, uCover.rgb, cover * uCover.a) * (0.72 + 0.36 * soft.b + 0.22 * fine.b) * uRough.w;
    level *= 1.0 - torn * (0.05 + 0.5 * smoothstep(0.3, 0.75, 0.35 * fine.b + 0.65 * soft.b)); // clods, and the damp earth under them
    if (close && uCracks.a > 0.0 && cover > 0.0) level = mix(level, uCracks.rgb, uCracks.a * cover * smoothstep(0.55, 1.0, LOOK(uRockMap, p, xz, 47.0).a));
    bump = vec3(lean.x, 0.0, lean.y) * uRough.x * (1.0 - rocky);
    gloss = mix(uShine.x, uShine.y, cover) * (1.0 - rocky) * (0.4 + 0.9 * fine.b);
    if (rocky > 0.0) level *= 1.0 - 0.35 * rocky; // dark where it meets the rock's foot
    col = mix(level, col, rocky);
  }
  if (rocky > 0.0) {
    vec3 w = abs(n); w *= w; w *= w; w /= w.x + w.y + w.z;
    vec4 r = vec4(0.5); vec3 lean = vec3(0.0);
    if (close) {
      r = vec4(0.0);
      // Seen from each side it faces: great stones, and close by the chips on them.
      #define FACE(side, axes, wide_, put) if (side > 0.05) { vec4 a = LOOK(uRockMap, p, axes, wide_), b = vec4(0.5); if (footprint < 6.0) b = LOOK(uRockMap, p, axes, 12.0); r += side * (0.65 * a + 0.35 * b); vec2 g = a.rg + 0.6 * b.rg - 0.8; lean += side * put; }
      FACE(w.x, zy, vec2(71.0, 55.0), vec3(0.0, g.y, g.x))
      FACE(w.y, xz, 71.0, vec3(g.x, 0.0, g.y))
      FACE(w.z, xy, vec2(71.0, 55.0), vec3(g.x, g.y, 0.0))
    }
    vec3 stone = col * uRockTint * (0.5 + 0.95 * r.b);
    if (uBeds.x > 0.0) {
      float y = (p.y + 9.0 * (wide.b - 0.5) + 3.0 * (soft.b - 0.5)) / uBeds.x, seen = fade(uBeds.x * 0.5) * (1.0 - w.y);
      stone *= 1.0 + uBeds.y * seen * (dhash(vec3(floor(y), 3.0, 7.0)) - 0.5 - 0.8 * (1.0 - smoothstep(0.0, 0.14, fract(y))));
    }
    col = mix(col, stone, rocky);
    bump += lean * uRough.y * rocky;
    gloss += uShine.z * rocky * r.b;
  }
  return col;
}
`;
