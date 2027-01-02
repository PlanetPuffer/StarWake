// The sky of the rogues' space: blue gas and the world their shore is on, its day side below you. Gas and ground are painted
// once into a cube map as the sector loads (cubebake.js), as seen from the sector's middle; where the world's edge is, which
// of its ground lies behind a pixel, its thin air and its gleam are worked out from where the eye is (`rogueSkyGlsl`), so that it
// grows as you come down to it. Their wrecks read that too, for the haze before them. The stars are points, so that no other part
// of the sky pays for them, none of them before the world and few where the gas is bright.
import * as THREE from 'three';
import { createRng } from '../core/rng.js';
import { ROGUE_WORLD } from '../gen/scene.js';
import { createCubeBake } from './cubebake.js';
import { HELD_GLSL, VOLUME_GLSL, uNoise } from './roguenoise.js';
import { createSkyGate } from './skygate.js';

const LAST = 100; // renderOrder: after every other opaque thing, as every sky (backdrop.js)
const STARS = 7000, FACE = 1280;

const MARGIN = 0.004; // the world is painted this much past its edge (in the sine of its half width), so that no gas is blurred into its rim nor ground into the gas

/** The world: the way to its middle and how far that is from the sector's, the sine of half its width from there. */
const WORLD = /* glsl */ `
const vec3 WORLD_WAY = vec3(${ROGUE_WORLD.way.map((v) => v.toFixed(6)).join(', ')});
const float WORLD_FAR = ${(ROGUE_WORLD.under / (1 - ROGUE_WORLD.wide)).toFixed(1)}, WORLD_WIDE = ${ROGUE_WORLD.wide.toFixed(3)}, WORLD_PAINTED = ${(ROGUE_WORLD.wide + MARGIN).toFixed(3)};`;

/**
 * `vec4 rogueSky(vec3 eye, vec3 d, float pixel, float level)`: the sky from `eye`, in the sector, along the unit way `d`; `pixel` how
 * wide a pixel is (radians), `level` the paint's level of detail to read, told and not left to the GPU, which would blur a ring where the
 * ground's place in the paint breaks off at the edge. In alpha 1 or more where something solid stands. In lengths of WORLD_FAR `far`
 * is the eye from the world's middle, `reach` how far along a ray, `along` the cosine to that middle, the ground is. The ground is read
 * by the way to it from the sector's middle, which there is the ray itself. Where the edge has drawn in (you flew off) the gas before it
 * is that as far past the painted edge. `fine`, GLSL: what sharpens the ground nearby, of `p` (the way to read), `n` (up from there),
 * `run` (how far it is) and `close` (0 as far off as painted, or further). Wants HELD_GLSL and `uSunWay`.
 */
export const rogueSkyGlsl = (fine = '') => /* glsl */ `
uniform samplerCube uSky;
${WORLD}
float wideFrom(float far) { return min(WORLD_WIDE / far, 0.9999); }
float reach(float along, float far) { float w = wideFrom(far); return far * (along - sqrt(max(0.0, w * w - 1.0 + along * along))); }
vec4 gasAlong(vec3 d, float level) {
  float along = dot(d, WORLD_WAY), within = sqrt(1.0 - WORLD_PAINTED * WORLD_PAINTED);
  if (along > within) {
    vec3 rim = WORLD_WAY * within + normalize(d - WORLD_WAY * along + 1e-5) * WORLD_PAINTED;
    d = 2.0 * dot(d, rim) * rim - d;
  }
  return textureLod(uSky, d, level);
}
vec4 rogueSky(vec3 eye, vec3 d, float pixel, float level) {
  vec3 from = eye / WORLD_FAR, o = WORLD_WAY - from;
  float far = length(o), wide = wideFrom(far);
  o /= far;
  float along = dot(d, o), off = sqrt(max(0.0, 1.0 - along * along)), edge = off - wide;
  float solid = along > 0.0 ? clamp(0.5 - edge / max(pixel * along, 1e-6), 0.0, 1.0) : 0.0;
  vec3 aside = normalize(d - o * along + 1e-5), rim = normalize(aside * wide - o * sqrt(1.0 - wide * wide));
  float lit = smoothstep(-0.25, 0.5, dot(rim, uSunWay));
  vec4 c = vec4(0.0);
  if (solid < 1.0) {
    c = gasAlong(d, level);
    float over = max(edge, 0.0);
    vec3 glow = vec3(0.16, 0.5, 1.0) * lit * (0.9 * exp(-over * 150.0) + 0.35 * exp(-over * 34.0)) * smoothstep(-0.15, 0.15, along);
    c.rgb = mix(c.rgb, held(c.rgb + glow), smoothstep(0.0, 0.02, glow.b)); // (the paint is held already, and the broken Gate's light on it is not to be)
  }
  if (solid > 0.0) {
    float run = reach(along, far);
    vec3 p = from + d * run, n = normalize(p - WORLD_WAY);
    float near = run / length(p), close = smoothstep(1.0, 0.55, near), face = clamp(dot(-d, n), 0.0, 1.0), tone = 1.0;
    ${fine}
    vec4 ground = textureLod(uSky, p, max(0.0, level + log2(max(near, 0.01))));
    float wet = clamp(ground.a - 1.0, 0.0, 1.0);
    vec3 g = ground.rgb * mix(tone, 1.0, 0.7 * wet) + 0.6 * pow(max(dot(reflect(d, n), uSunWay), 0.0), 30.0) * wet;
    c = mix(c, vec4(held(mix(g, vec3(0.3, 0.6, 1.0) * lit * 1.05, 0.1 + 0.9 * pow(max(0.0, 1.0 - face), 3.5))), 1.0), solid);
  }
  return c;
}`;

// Two octaves and more of noise finer than the paint holds (4 units a texel, where the finest here are 4 and 1): they fray its edges and roughen its tones.
const FINE = /* glsl */ `
    if (close > 0.0) {
      float print = log2(max(1.0, pixel * run * WORLD_FAR / max(face, 0.05) / 4.0)), rough = fbmAt(n * 900.0, print) - 0.484, grit = fbmAt(n * 3700.0 + 3.0, print + 2.0) - 0.484;
      p += cross(n, uSunWay) * (rough + 0.3 * grit) * close * 0.0012;
      tone += (0.7 * rough + 0.5 * grit) * close;
    }`;

const PAINT = /* glsl */ `
varying vec3 vDir;
uniform vec3 uSunWay;
${VOLUME_GLSL}
${HELD_GLSL}
${WORLD}
const vec3 DEEP = vec3(0.006, 0.014, 0.045), GAS = vec3(0.03, 0.05, 0.15), BRIGHT = vec3(0.2, 0.26, 0.55), GLOW = vec3(0.6, 0.75, 1.0);
float many(vec3 p) { return fbm(p) * 0.8 + 0.2 * fbm(p * 5.3 + 3.0); }
vec4 world(vec3 n) { // the ground as the sun lights it, and in alpha how much of it is open water, over 1
  vec3 p = n * 9.0;
  float sun = max(dot(n, uSunWay), 0.0), high = many(p * 0.9 + 2.0), w = many(p * 1.3 + 11.0);
  float land = smoothstep(0.47, 0.53, high), shelf = smoothstep(0.38, 0.5, high), white = smoothstep(0.5, 0.74, many(vec3(p.xy * 1.6, p.z * 2.6) + w * 3.2) * 0.75 + 0.3 * many(p * 7.0 + w * 5.0));
  vec3 sea = mix(vec3(0.012, 0.09, 0.26), vec3(0.05, 0.42, 0.5), shelf * 0.8), shore = mix(vec3(0.34, 0.38, 0.33), vec3(0.09, 0.24, 0.13), smoothstep(0.4, 0.6, many(p * 3.0)));
  return vec4(mix(mix(sea, shore, land), vec3(0.93, 0.96, 1.0), white * 0.92) * (0.05 + 1.1 * sun), 1.0 + (1.0 - land) * (1.0 - white));
}
void main() {
  vec3 d = normalize(vDir), q = d * 2.2 + 5.0;
  float f = many(q), g = many(q * 2.1 + f * 2.6), gas = smoothstep(0.34, 0.66, f * 0.55 + g * 0.5), dark = smoothstep(0.45, 0.6, many(q * 1.5 + 21.0 + g * 1.6)), fine = many(q * 7.0 + g * 3.0), sun = dot(d, uSunWay);
  vec3 c = DEEP * (0.75 + 0.6 * f) + GAS * gas * (0.35 + 0.9 * fine) * (1.0 - 0.7 * dark) + BRIGHT * gas * gas * gas * gas * smoothstep(0.42, 0.62, fine) * (1.0 - dark) + GLOW * (0.05 * pow(max(sun, 0.0), 4.0) + 0.35 * pow(max(sun, 0.0), 90.0));
  float along = dot(d, WORLD_WAY), off = sqrt(max(0.0, 1.0 - along * along));
  bool ground = along > 0.0 && off < WORLD_PAINTED;
  gl_FragColor = ground ? world(normalize(d * (along - sqrt(max(0.0, WORLD_WIDE * WORLD_WIDE - off * off))) - WORLD_WAY)) : vec4(held(c), 0.0);
}`;

const SKY = /* glsl */ `
uniform vec4 uBend;
uniform vec3 uSunWay;
varying vec3 vDir;
${VOLUME_GLSL}
${HELD_GLSL}
${rogueSkyGlsl(FINE)}
void main() {
  vec3 dir = normalize(vDir);
  if (uBend.w > 0.0) {
    vec3 off = dir - uBend.xyz;
    float r = length(off) / uBend.w;
    if (r < 1.0) dir = normalize(dir - off * 0.35 * (1.0 - r * r) * (1.0 - r * r));
  }
  float pixel = max(length(dFdx(dir)), length(dFdy(dir)));
  gl_FragColor = vec4(rogueSky(cameraPosition, dir, pixel, max(0.0, log2(max(pixel, 1e-6) * ${(FACE / 2).toFixed(1)}))).rgb, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const vertexShader = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;
}`;

/** The stars, `STARS` of them, each a point: its brightness and tint in `aStar`; `sky` the uniforms of `rogueSky`. */
function createStars(sky) {
  const r = createRng(77).fork('rogue stars'), at = new Float32Array(STARS * 3), star = new Float32Array(STARS * 2);
  for (let i = 0; i < STARS; i++) {
    const y = r.range(-1, 1), a = r.range(0, Math.PI * 2), wide = Math.sqrt(1 - y * y);
    at.set([Math.cos(a) * wide, y, Math.sin(a) * wide], i * 3);
    star.set([r.next() ** 40, r.next()], i * 2);
  }
  const geometry = new THREE.BufferGeometry(), uPoint = { value: 1 };
  geometry.setAttribute('position', new THREE.BufferAttribute(at, 3));
  geometry.setAttribute('aStar', new THREE.BufferAttribute(star, 2));
  const stars = new THREE.Points(geometry, new THREE.ShaderMaterial({
    uniforms: { ...sky, uPoint }, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    vertexShader: /* glsl */ `
attribute vec2 aStar;
uniform float uPoint;
uniform vec3 uSunWay;
varying vec3 vStar;
${HELD_GLSL}
${rogueSkyGlsl()}
void main() {
  vec4 behind = rogueSky(cameraPosition, normalize(position), 0.001, 0.0);
  float on = max(0.0, 1.0 - behind.a) * smoothstep(0.34, 0.12, dot(behind.rgb, vec3(0.33)));
  vStar = mix(vec3(0.62, 0.8, 1.0), vec3(1.0, 0.9, 0.82), aStar.y) * on * (0.6 + 3.4 * aStar.x);
  gl_Position = on > 0.01 ? (projectionMatrix * modelViewMatrix * vec4(position, 1.0)).xyww : vec4(2.0, 2.0, 2.0, 1.0);
  gl_PointSize = uPoint * (1.8 + 2.6 * aStar.x);
}`,
    fragmentShader: /* glsl */ `
varying vec3 vStar;
void main() {
  gl_FragColor = vec4(vStar * pow(max(0.0, 1.0 - length(gl_PointCoord * 2.0 - 1.0)), 1.6), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  }));
  stars.frustumCulled = false;
  stars.renderOrder = LAST + 1;
  stars.onBeforeRender = (renderer) => { uPoint.value = renderer.getPixelRatio() * 1.25; };
  return stars;
}

/**
 * The sky, lit along the unit way `sun`, the same in every one of these sectors, for the world is the shore's own; `gate` as createBackdrop's, whose answer's shape this one's has
 * besides `texture`: its paint, which `rogueSkyGlsl` reads, blurred by its levels of detail, for what stands before it. Needs `makeNoise` done.
 */
export function createRogueSky(sun, gate = null) {
  const geometry = new THREE.SphereGeometry(1000, 48, 24), painted = gate && createSkyGate(gate), bend = new THREE.Vector4(0, 0, 0, 0);
  const map = createCubeBake(geometry, { vertexShader: 'varying vec3 vDir;\nvoid main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: PAINT, uniforms: { uNoise, uSunWay: { value: sun } } }, painted, { face: FACE, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const seen = { uSky: { value: map.texture }, uSunWay: { value: sun } };
  const object = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ vertexShader, fragmentShader: SKY, side: THREE.BackSide, depthWrite: false, uniforms: { ...seen, uNoise, uBend: { value: bend } } }));
  object.frustumCulled = false;
  object.renderOrder = LAST;
  const stars = createStars(seen);
  stars.scale.setScalar(1000);
  object.add(stars);
  return { object, bend, texture: map.texture, bake: map.bake, dispose: map.dispose };
}
