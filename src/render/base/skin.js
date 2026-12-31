// What the base wears, drawn per pixel by the metre: armour plates with their seams, rows of lit windows, bedded rock, decks,
// green, lamps, and the ground on top out of its picture (ground.js). One material for all of it.
import * as THREE from 'three';
import { radialFog } from '../fog.js';
import { HALF } from './shade.js';
import { INK_MOST } from './soup.js';

const N = 1024, REPEAT = 64; // the noise's picture: its side in pixels, and after how much it repeats
/** The two noises, worked out once: red four octaves, green the first alone. Needs its mipmaps. */
export function createNoise() {
  const map = new THREE.WebGLRenderTarget(N, N, { depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true });
  return { map, fragment: /* glsl */ `
    float cell(ivec2 p, int o) { uvec2 q = uvec2(p) + uint(o) * 977u; uint h = q.x * 1597334677u ^ q.y * 3812015801u; h = (h ^ (h >> 15u)) * 2246822519u; h ^= h >> 13u; h *= 3266489917u; return float((h ^ (h >> 16u)) & 65535u) / 65535.0; }
    float grid(vec2 p, int o) {
      int n = ${REPEAT} << o; p *= float(n); ivec2 i = ivec2(floor(p)); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(cell(i % n, o), cell((i + ivec2(1, 0)) % n, o), f.x), mix(cell((i + ivec2(0, 1)) % n, o), cell((i + 1) % n, o), f.x), f.y);
    }
    void main() { float one = grid(vAt, 0); gl_FragColor = vec4(one * 0.5 + grid(vAt, 1) * 0.25 + grid(vAt, 2) * 0.125 + grid(vAt, 3) * 0.0625, one, 0.0, 1.0); }` };
}

/** The base's two noises out of that picture, a look-up each; `w`: how much of `p` a pixel covers. */
export const BAKED = /* glsl */ `
  uniform sampler2D uNoise;
  float hh(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  vec2 both(vec2 p, float w) { return textureLod(uNoise, p / 64.0, log2(max(w * 16.0, 1.0))).rg; }
  float fbm(vec2 p, float w) { return both(p, w).r; }
  float vn(vec2 p, float w) { return both(p, w).g; }`;
const SKIN = /* glsl */ `
  {
    vec2 m = vMetre; float k = floor(vKind), sky = min(1.0, (vKind - k) / 0.98), w = max(length(fwidth(m)), 1e-4), W = max(length(fwidth(vWorld)), 1e-4);
    vec3 c = vInk;
    #ifdef GROUND
      c = texture2D(uGround, vWorld.xz / GROUND + 0.5).rgb; c *= c;
    #endif
    if (k == 1.0 || k == 5.0 || k == 6.0 || k == 2.0) {
      vec2 cell = k == 5.0 ? vec2(9.0, 9.0) : k == 6.0 ? vec2(3.6, 1.7) : vec2(8.5, 3.6);
      vec2 q = m / cell; float row = floor(q.y); q.x += hh(vec2(row, 3.0));
      vec2 id = floor(q), f = fract(q); float h = hh(id + 0.5);
      if (h > 0.55 && k != 5.0) { f.x *= 2.0; id.x += 0.31 * floor(f.x); f.x = fract(f.x); cell.x *= 0.5; }
      vec2 d = min(f, 1.0 - f) * cell; float near = 1.0 - smoothstep(0.7, 3.2, w);
      float seam = clamp((0.09 - min(d.x, d.y)) / w + 0.5, 0.0, 1.0) * clamp(0.2 / w, 0.25, 1.0);
      float tone = hh(id * 1.7 + 9.0);
      c *= 1.0 + near * ((tone - 0.5) * 0.2 - (tone > 0.9 ? 0.16 : 0.0));
      c *= 1.0 - 0.5 * seam * near;
      c *= 0.94 + 0.12 * fbm(m * vec2(0.5, 0.09), w * 0.5); // rain has run down it
    }
    // Which windows are lit: none where the alarm has gone by, no quarter of the town that is out (an outpost's are its own), all in a feast.
    float far = length(vWorld.xz), on = (1.0 - (1.0 - smoothstep(uCity.x - 24.0, uCity.x, far)) * smoothstep(uCity.y - 24.0, uCity.y, far)) * step(uCity.z * step(far, 900.0), hh(floor((vWorld.xz + 11.0) / 47.0) + 0.7));
    if (k == 2.0) {
      vec2 cell = vec2(2.3, 3.0), q = m / cell, id = floor(q), f = fract(q);
      vec2 e = smoothstep(vec2(0.0), vec2(w * 0.6) / cell, vec2(0.33, 0.28) - abs(f - 0.5)); float pane = e.x * e.y;
      pane = mix(pane, 0.36, smoothstep(0.9, 2.4, w));
      float lit = step(mix(0.42 - 0.12 * uLamps, 0.08, uCity.w), hh(id + 2.7));
      lit = mix(lit, mix(0.58, 0.9, uCity.w), smoothstep(0.9, 2.4, w)) * on;
      c = mix(c, vec3(0.035, 0.05, 0.07), pane);
      totalEmissiveRadiance += vec3(1.0, 0.62, 0.3) * lit * pane * (0.55 + 0.5 * hh(id)) * (1.0 + 0.55 * uLamps + 1.1 * uCity.w);
    }
    if (k == 3.0) { // rock in beds, stained down its face
      float y = vWorld.y + 5.0 * vn(vWorld.xz * 0.02, W * 0.02) + 1.2 * vn(vWorld.xz * 0.15, W * 0.15), b = vn(vec2(y * 0.62, 1.0), W * 0.62), fineBed = vn(vec2(y * 2.3, 5.0), W * 2.3);
      float side = 1.0 - smoothstep(0.55, 0.85, abs(vUp)), stain = fbm(vec2(m.x * 0.22, vWorld.y * 0.035), w * 0.22);
      c *= mix(1.0, 0.8 + 0.27 * b + 0.12 * (fineBed - 0.5) * (1.0 - smoothstep(0.4, 1.6, w)), side);
      c *= mix(vec3(1.0), vec3(0.83, 0.78, 0.76), side * smoothstep(0.5, 0.68, stain));
      float crack = abs(vn(vec2(m.x * 0.13 + 0.4 * b, 3.0 + floor(y * 0.08)), w * 0.13) - 0.5);
      c *= 1.0 - 0.32 * side * (1.0 - smoothstep(0.0, 0.03 + w * 0.02, crack));
      c = mix(c, vec3(0.2, 0.27, 0.09), 0.85 * smoothstep(0.62, 0.9, vUp) * smoothstep(0.34, 0.56, fbm(vWorld.xz * 0.11, W * 0.11)));
    }
    if (k == 4.0) { float g = fbm(vWorld.xz * 0.35 + vWorld.y * 0.2, W * 0.35); c *= 0.75 + 0.95 * g; c = mix(c, c * vec3(1.3, 1.12, 0.95), smoothstep(0.35, 0.7, vn(vWorld.xz * 0.09 + vWorld.y * 0.05, W * 0.09))); }
    if (k == 8.0) c *= 0.72 + 0.6 * fbm(vWorld.xz * vec2(0.9, 1.3), W);
    if (k == 7.0) { // a lit room seen through its glass
      float bar = min(abs(fract(m.x / 2.7) - 0.5) * 2.7, 9.0);
      float glass = mix(smoothstep(0.07, 0.07 + w, bar), 0.85, smoothstep(0.6, 1.6, w));
      totalEmissiveRadiance += c * glass * (0.55 + 0.6 * vn(m * 0.45, w * 0.45)) * (1.0 + 0.4 * uLamps + 0.5 * uCity.w) * on; c *= 0.1;
    }
    if (vSoot > 0.0) { float soot = smoothstep(0.1, 0.6, vSoot + 0.7 * (fbm(vWorld.xz * 0.13 + vWorld.y * 0.17, W * 0.2) - 0.45)); c *= 1.0 - 0.8 * soot; totalEmissiveRadiance *= 1.0 - soot; }
    // What the ground and the sky throw back into the shade; the deep pink takes the most, or it goes black there.
    totalEmissiveRadiance += c * (0.05 + 0.42 * (max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b)))) * sky;
    diffuseColor.rgb = c * sky;
    totalEmissiveRadiance *= mix(1.0, sky, 0.3);
    if (k == 10.0) { diffuseColor.rgb = vec3(0.0); totalEmissiveRadiance = vInk; } // a lamp: no brighter by night, or the glow of the strip hides the ship on it
  }`;

/** How far the city's windows and lit rooms are up, 0 by day to 1 by night: one for all it wears. */
export const LAMPS = { value: 0 };
/** How the city takes what happens to it (mood.js): the windows are dark from the tower out to `x` but not nearer it than `y`, a share `z` of its quarters is out, and it feasts by `w`. */
export const WINDOWS = { value: new THREE.Vector4() };

/** The picture the ground on top wears, once it does, for what is broken out of it (render/diggers.js): its colours' square roots, over LAND_WIDE units, its middle the base's. */
export const LAND = { value: new THREE.DataTexture(new Uint8Array([118, 132, 82, 255]), 1, 1) }, LAND_WIDE = 2 * HALF;
LAND.value.needsUpdate = true;

/** Its light, with the shadow looked up only where the sun could reach: what faces away from it is dark whatever stands there. */
const LIT = THREE.ShaderChunk.lights_fragment_begin.replace(/directLight\.visible && receiveShadow(?=[^;]*getShadow\( directionalShadowMap)/, '$& && dot(geometryNormal, directLight.direction) > 0.0');

/**
 * The base's material: `noise` the picture above; `ground` the ground's own picture, for the plateau's top alone. Its geometry
 * carries `metre` and `ink` (see soup.js finish) and `soot` (see burn).
 */
export function skinMaterial(noise, ground = null) {
  const material = radialFog(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })), fogged = material.onBeforeCompile;
  material.shadowSide = THREE.DoubleSide;
  const defines = ground ? `\n#define GROUND ${LAND_WIDE.toFixed(1)}\nuniform sampler2D uGround;` : '';
  if (ground) LAND.value = ground;
  material.onBeforeCompile = (shader) => {
    fogged(shader);
    shader.uniforms.uNoise = { value: noise };
    shader.uniforms.uLamps = LAMPS;
    shader.uniforms.uCity = WINDOWS;
    if (ground) shader.uniforms.uGround = { value: ground };
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 metre; attribute vec4 ink; attribute float soot; varying vec2 vMetre; varying float vKind, vUp, vSoot; varying vec3 vWorld, vInk;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvMetre = metre; vSoot = soot; vInk = ink.rgb * ${INK_MOST.toFixed(1)}; vKind = ink.a * 16.0; vUp = abs(normal.y); vWorld = position;`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vMetre; varying float vKind, vUp, vSoot; varying vec3 vWorld, vInk; uniform float uLamps; uniform vec4 uCity;${defines}${BAKED}`).replace('#include <color_fragment>', SKIN).replace('#include <lights_fragment_begin>', LIT);
  };
  material.customProgramCacheKey = () => `base${Boolean(ground)}`;
  return material;
}

/** How near each point of `geometry` lies to where fire has been (`burns`, [x, y, z, reach] each): 1 in the midst of it, 0 at its reach and less past it. */
export function burn(geometry, burns) {
  const { array } = geometry.attributes.position, soot = geometry.attributes.soot ?? new THREE.BufferAttribute(new Float32Array(array.length / 3), 1);
  for (let i = 0; i < soot.count; i++) {
    let near = -1;
    for (const [x, y, z, reach] of burns) { const a = array[i * 3] - x, b = array[i * 3 + 1] - y, c = array[i * 3 + 2] - z, d = a * a + b * b + c * c; if (d < 4 * reach * reach) near = Math.max(near, 1 - Math.sqrt(d) / reach); }
    soot.array[i] = near;
  }
  soot.needsUpdate = true;
  geometry.setAttribute('soot', soot);
}
