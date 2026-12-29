// The stones of space: split open, a dull cratered crust round a heart of what the sector is made of. A stone's shape
// (stoneshapes.js) is drawn once by the GPU: into two small cube maps, by direction (its normals and how shut in each
// place is; its look), and as the height of each corner, read back. Then one look into its maps gives a pixel all it
// needs, and a third map, a small tile of grain, is read only near by.
//   const { stones, release } = takeStones('ice');  forget = gfx.bake(stones[2].bake);  new THREE.Mesh(stones[2].fine, stones[2].material)
// is one of a field's own; `createStone` makes one apart. A stone is about 1 in radius as the sim's sphere is: scale it to a body's.
import * as THREE from 'three';
import { ROCK_MATERIALS } from '../gen/scene.js';
import { createCubeBake } from './cubebake.js';
import { NOISE_GLSL } from './glsl.js';
import { shapeGlsl } from './stoneshapes.js';

/** How many stones there are of each stuff: a sim's `variant` is one of them. */
export const STONES = 6;
const FACE = 256;             // a map's face, in pixels: finer than a rock's crust is drawn
const FINE = 17, PLAIN = 5;   // how often an edge of the ball is cut for a stone near by, and far off
const REACH = 0.006;          // a normal is taken over this much of the ball (radians)
const OUTER = 0.9;            // the sim's sphere lies on this share of the corners: a tenth of them are a little past it
const DEEPEST = 0.69;         // no place in a stone is farther inside that sphere than this, whatever a GPU's own rounding makes of the noise
const CUBE = { type: THREE.UnsignedByteType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 4 };

/** From `tone`, `mask` (the heart shows) and `crack`: each stuff's colour, how rough, how much metal, and light of its own. */
const SKINS = {
  rock: `vec3 heart = tone < 0.5 ? mix(vec3(0.22, 0.10, 0.06), vec3(0.60, 0.33, 0.17), tone * 2.0) : mix(vec3(0.60, 0.33, 0.17), vec3(0.84, 0.74, 0.58), tone * 2.0 - 1.0);
    col = mix(mix(vec3(0.08, 0.07, 0.065), vec3(0.30, 0.27, 0.24), tone), heart, mask); rough = mix(0.95, 0.42, mask);`,
  ice: `vec3 heart = mix(vec3(0.62, 0.80, 0.90), vec3(0.20, 0.44, 0.62), tone);
    col = mix(mix(vec3(0.09, 0.09, 0.095), vec3(0.36, 0.37, 0.38), tone), mix(vec3(0.85, 0.95, 1.0), heart, 0.3 + 0.7 * crack), mask); rough = mix(0.85, 0.1, mask);
    through = THROUGH * (0.6 + 1.1 * (1.0 - crack) + 0.6 * (1.0 - tone));`,
  metal: `col = mix(mix(vec3(0.07, 0.05, 0.042), vec3(0.27, 0.17, 0.12), tone), vec3(0.50, 0.51, 0.53) * (0.28 + 0.80 * tone), mask); rough = mix(0.9, 0.44, mask); steel = mix(0.25, 0.95, mask);`,
  carbon: `col = mix(mix(vec3(0.10, 0.093, 0.088), vec3(0.32, 0.295, 0.275), tone), mix(vec3(0.018, 0.018, 0.024), vec3(0.085, 0.085, 0.10), tone), mask); rough = mix(0.92, 0.2, mask); steel = 0.45 * mask; glint = mask;`,
};
/** The light that goes into ice and comes out of it: a rock's, and a comet's, which is lit by its own glow. */
const THROUGH = { rock: 'vec3(0.03, 0.27, 0.50) * mask', comet: '(vec3(0.012, 0.018, 0.022) + vec3(0.10, 0.50, 0.72) * mask)' };

const quad = new THREE.PlaneGeometry(2, 2), flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
/** Draws `material` over all of `target`. */
function fill(renderer, target, material) {
  const mesh = new THREE.Mesh(quad, material), was = renderer.getRenderTarget();
  mesh.frustumCulled = false;
  renderer.setRenderTarget(target);
  renderer.render(mesh, flat);
  renderer.setRenderTarget(was);
}
const OVER = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

/** A tile of fine grain, one for every stone and its rubble, drawn with the first of them: its slope (x, y) and its height (z). */
export const grain = new THREE.WebGLRenderTarget(256, 256, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 4 });
let grainMaterial = null;
export function bakeGrain(renderer) {
  if (renderer.properties.get(grain).__webglFramebuffer !== undefined) return;
  grainMaterial ??= new THREE.ShaderMaterial({
    depthTest: false, vertexShader: OVER,
    fragmentShader: /* glsl */ `varying vec2 vUv; ${NOISE_GLSL}
      // (on a ring by a ring, so that it tiles)
      float at(vec2 p) { vec2 a = p * 6.2832; vec3 q = vec3((3.0 + cos(a.x)) * cos(a.y), (3.0 + cos(a.x)) * sin(a.y), sin(a.x)) * 1.6; float s = 0.0, k = 0.5; for (int i = 0; i < 5; i++) { float n = snoise(q); s += k * (i < 2 ? n : 1.0 - 2.0 * abs(n)); q = q * 2.1 + 3.0; k *= 0.6; } return s; }
      void main() { float e = 1.0 / 256.0, h = at(vUv); gl_FragColor = vec4(clamp(0.5 + vec2(h - at(vUv + vec2(e, 0.0)), h - at(vUv + vec2(0.0, e))) * 2.2, 0.0, 1.0), 0.5 + 0.35 * h, 1.0); }`,
  });
  fill(renderer, grain, grainMaterial);
}

const balls = new Map();
/** The ball cut `detail` times, each corner once: its `index`, its corners' directions, and those as a texture for the GPU to read. */
function ball(detail) {
  if (balls.has(detail)) return balls.get(detail);
  const g = new THREE.IcosahedronGeometry(1, detail), pos = g.attributes.position, at = new Map(), dirs = [], index = [];
  for (let i = 0; i < pos.count; i++) {
    const p = [pos.getX(i), pos.getY(i), pos.getZ(i)], key = p.map((v) => Math.round(v * 1e4)).join();
    if (!at.has(key)) { at.set(key, dirs.length / 3); dirs.push(...p); }
    index.push(at.get(key));
  }
  const n = dirs.length / 3, side = Math.ceil(Math.sqrt(n)), data = new Float32Array(side * side * 4);
  for (let i = 0; i < n; i++) data.set([dirs[i * 3], dirs[i * 3 + 1], dirs[i * 3 + 2], 1], i * 4);
  const texture = new THREE.DataTexture(data, side, side, THREE.RGBAFormat, THREE.FloatType);
  texture.needsUpdate = true;
  const made = { index: new THREE.BufferAttribute(new Uint16Array(index), 1), dirs: new THREE.BufferAttribute(new Float32Array(dirs), 3), side, texture };
  balls.set(detail, made);
  return made;
}
/** A ball to be shaped: round until a stone is drawn. */
function unshaped(detail) {
  const { index, dirs } = ball(detail), g = new THREE.BufferGeometry();
  g.setIndex(index);
  g.setAttribute('position', dirs.clone());
  g.setAttribute('normal', dirs);
  return g;
}

const DIRECTION = 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const around = new THREE.SphereGeometry(10, 32, 16);
const cube = (uniforms, fragmentShader, options) => createCubeBake(around, { uniforms, vertexShader: DIRECTION, fragmentShader }, null, options);
/** Off a stone sculpted (uShape: its look, and how far out it lies), its normals and how shut in each place is. */
const SKIN = /* glsl */ `varying vec3 vDir; uniform samplerCube uShape;
float far(vec3 d) { return textureCube(uShape, d).a; }
void main() {
  vec3 d = normalize(vDir), u = normalize(cross(d, abs(d.y) < 0.9 ? vec3(0, 1, 0) : vec3(1, 0, 0))), w = cross(u, d); float h = far(d), e = ${REACH.toFixed(4)};
  vec3 du = normalize(d + u * e), dw = normalize(d + w * e), eu = normalize(d - u * e), ew = normalize(d - w * e);
  vec3 n = normalize(cross(du * far(du) - eu * far(eu), dw * far(dw) - ew * far(ew))); n *= sign(dot(n, d));
  float shut = 0.0;
  for (int i = 0; i < 10; i++) { float k = float(i) * 2.39996, r = 0.03 + 0.022 * float(i); vec3 s = normalize(d + (u * cos(k) + w * sin(k)) * r); shut += clamp(dot(s * far(s) - d * h, n) / r, 0.0, 1.2); }
  gl_FragColor = vec4(n * 0.5 + 0.5, clamp(1.0 - shut * 0.16, 0.0, 1.0));
}`;
const LOOK = 'varying vec3 vDir; uniform samplerCube uShape; void main() { gl_FragColor = vec4(textureCube(uShape, vDir).rgb, 1.0); }';

let corners = null; // the material that looks up a ball's corners
/** How far out a stone sculpted into `shape` lies at each corner of a ball cut `detail` times, read back from the GPU. */
function cornersOf(renderer, shape, detail) {
  const { side, texture, dirs } = ball(detail), out = new Float32Array(side * side * 4);
  corners ??= new THREE.ShaderMaterial({
    depthTest: false, uniforms: { uShape: { value: null }, uDirs: { value: null } }, vertexShader: OVER,
    fragmentShader: 'uniform sampler2D uDirs; uniform samplerCube uShape; void main() { gl_FragColor = vec4(textureCube(uShape, texelFetch(uDirs, ivec2(gl_FragCoord.xy), 0).xyz).a); }',
  });
  corners.uniforms.uShape.value = shape;
  corners.uniforms.uDirs.value = texture;
  const to = new THREE.WebGLRenderTarget(side, side, { type: THREE.FloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  fill(renderer, to, corners);
  renderer.readRenderTargetPixels(to, 0, 0, side, side, out);
  to.dispose();
  return Float32Array.from({ length: dirs.count }, (_, i) => out[i * 4]);
}

/**
 * A stone of `stuff`, its shape the `seed`'s: `geometries`, one for each of `details`, and its `material`, for instances
 * (each one's colour its own numbers: r its shade about 1, g how worn it is, 0 whole to 1 about to break, b any) or for a
 * mesh by itself. `bake(renderer)` draws it, if that renderer has not: balls until then. `letGo()` frees its maps, till it
 * is baked again; `dispose()` all of it.
 */
export function createStone(stuff, seed, { details, face = FACE, comet = false, ...more }) {
  const place = new THREE.Vector3((seed * 1.37) % 19, (seed * 2.11) % 23, (seed * 0.71) % 17), uShape = { value: null };
  const skin = cube({ uShape }, SKIN, { ...CUBE, face }), looks = cube({ uShape }, LOOK, { ...CUBE, face });
  const geometries = details.map(unshaped), material = stoneMaterial(stuff, comet, { skin, looks }, more);
  let shaped = false, alone = null;
  function shape(renderer, sculpted) {
    const far = details.map((detail) => cornersOf(renderer, sculpted, detail)), sorted = far[0].slice().sort(), outer = sorted[Math.floor(sorted.length * OUTER)];
    if (!(outer > 0)) return; // nothing to read back from a lost context: it is shaped as it is baked again
    geometries.forEach((g, k) => {
      const { position, normal } = g.attributes;
      for (let i = 0; i < position.count; i++) {
        const r = Math.max(DEEPEST, far[k][i] / outer);
        position.setXYZ(i, normal.getX(i) * r, normal.getY(i) * r, normal.getZ(i) * r);
      }
      position.needsUpdate = true;
      g.computeBoundingSphere();
    });
    shaped = true;
  }
  const letGo = () => { skin.dispose(); looks.dispose(); };
  return {
    geometries, material,
    alone: () => (alone ??= stoneMaterial(stuff, comet, { skin, looks }, more)),
    bake(renderer) {
      bakeGrain(renderer);
      if (shaped && skin.drawnIn(renderer) && looks.drawnIn(renderer)) return;
      const filter = renderer.extensions.has('OES_texture_float_linear') ? THREE.LinearFilter : THREE.NearestFilter;
      const sculpted = cube({ uS: { value: place } }, `varying vec3 vDir; ${shapeGlsl(stuff)}\nvoid main() { vec3 look; float h; shape(normalize(vDir), h, look); gl_FragColor = vec4(clamp(look, 0.0, 1.0), h); }`, { face, type: THREE.FloatType, minFilter: filter, magFilter: filter });
      sculpted.bake(renderer);
      uShape.value = sculpted.texture;
      if (!shaped) shape(renderer, sculpted.texture);
      skin.bake(renderer);
      looks.bake(renderer);
      uShape.value = null;
      sculpted.dispose();
    },
    letGo,
    dispose() { letGo(); material.dispose(); alone?.dispose(); for (const g of geometries) g.dispose(); },
  };
}

/** Each stuff's STONES shapes: of 150 seeds, those most open whose deepest place is no more than a third inside the sim's sphere. */
const SEEDS = { rock: [83, 85, 122, 11, 35, 130], ice: [58, 77, 69, 141, 92, 148], metal: [83, 35, 79, 122, 46, 14], carbon: [133, 115, 120, 137, 72, 85] };
const stock = new Map(); // stuff → its stones, and how many fields draw them
/**
 * The field's STONES stones of `stuff`, made once and kept: a rock's `fine` and `plain` shapes, its material (`alone`: one
 * for a mesh by itself, so that three does not change the field's from one to the other and back in every frame) and its `bake`. `release()` when done with them; their maps go only as another stuff is asked for.
 */
export function takeStones(stuff) {
  for (const [other, held] of stock) if (other !== stuff && held.users === 0) for (const s of held.stones) s.letGo();
  if (!stock.has(stuff)) {
    stock.set(stuff, { users: 0, stones: Array.from({ length: STONES }, (_, v) => {
      const s = createStone(stuff, SEEDS[stuff][v], { details: [FINE, PLAIN] });
      return { fine: s.geometries[0], plain: s.geometries[1], material: s.material, get alone() { return s.alone(); }, bake: s.bake, letGo: s.letGo };
    }) });
  }
  const held = stock.get(stuff);
  held.users++;
  return { stones: held.stones, release() { held.users--; } };
}

const OWN = 'flat varying mat3 vTurn; flat varying vec4 vOwn; varying vec3 vAt;';
const SUN = (color, pale) => `mix(${color}, vec3(dot(${color}, vec3(0.3, 0.5, 0.2))), ${pale})`; // the star's light part of the way to white, so a stuff keeps its own colour under an orange star
/** The programs stones of every stuff are baked with, compiled one at a time: a step each. */
export function* warmStones(bake) {
  for (const stuff of ROCK_MATERIALS) {
    const s = createStone(stuff, 1, { details: [1] });
    bake(s.bake)();
    s.dispose();
    yield;
  }
}

/** The skin of a stone with its two maps. */
function stoneMaterial(stuff, comet, { skin, looks }, more) {
  const cold = stuff === 'ice', pale = cold ? '0.70' : '0.50', swap = (glsl, from, to) => {
    if (!glsl.includes(from)) throw new Error(`three's standard material no longer has ${from}`);
    return glsl.replace(from, to);
  };
  const material = new THREE.MeshStandardMaterial(more);
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uSkin: { value: skin.texture }, uLook: { value: looks.texture }, uGrain: { value: grain.texture } });
    let v = swap(s.vertexShader, '#include <common>', `#include <common>\n${OWN}`);
    v = swap(v, '#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
      vAt = position;
      #ifdef USE_INSTANCING
        mat3 turn_ = mat3(modelViewMatrix) * mat3(instanceMatrix); vOwn = vec4(instanceColor, length(instanceMatrix[0].xyz));
      #else
        mat3 turn_ = mat3(modelViewMatrix); vOwn = vec4(1.0, 0.0, 0.5, length(modelMatrix[0].xyz));
      #endif
      vTurn = turn_ / vOwn.w;`);
    s.vertexShader = swap(v, '#include <color_vertex>', '');
    let f = swap(s.fragmentShader, '#include <common>', `#include <common>\nuniform samplerCube uSkin, uLook; uniform sampler2D uGrain; ${OWN} vec3 through; float glint;`);
    f = swap(f, '#include <color_fragment>', /* glsl */ `
      vec3 dir = normalize(vAt); vec4 sk = textureCube(uSkin, dir), lk = textureCube(uLook, dir);
      float tone = lk.r, mask = lk.g, crack = lk.b, shut = sk.a, worn = vOwn.y, rough = 0.9, steel = 0.0;
      vec3 nl = normalize(sk.xyz * 2.0 - 1.0), col; through = vec3(0.0); glint = 0.0;
      vec3 g = vec3(0.0, 0.0, 0.5); float near = smoothstep(170.0, 40.0, length(vViewPosition));
      if (near > 0.0) { // grain of one size on every stone, laid on from its three sides
        vec3 p = vAt * vOwn.w / 11.0 + vOwn.z * 7.0, w = nl * nl; w *= w; w /= w.x + w.y + w.z;
        vec3 gx = texture2D(uGrain, p.yz).xyz, gy = texture2D(uGrain, p.zx).xyz, gz = texture2D(uGrain, p.xy).xyz;
        g.z = mix(0.5, dot(w, vec3(gx.z, gy.z, gz.z)), near);
        vec2 a = gx.xy - 0.5, b = gy.xy - 0.5, c = gz.xy - 0.5;
        nl = normalize(nl + near * ${cold ? '0.55' : '1.5'} * (w.x * vec3(0.0, a) + w.y * vec3(b.y, 0.0, b.x) + w.z * vec3(c, 0.0)));
      }
      // worn, its crust comes off its heart, and its cracks open and go dark
      mask = max(mask, step(0.01, worn) * smoothstep(0.0, 0.06, worn * 1.15 - 0.12 - (0.55 * crack + 0.45 * tone + 0.35 * (g.z - 0.5))));
      ${SKINS[stuff].replace('THROUGH', comet ? THROUGH.comet : THROUGH.rock)}
      col *= (0.72 + 0.56 * g.z) * vOwn.x;
      float gap = mix(1.0, smoothstep(0.02, 0.2 * worn + 0.03, crack + 0.35 * (g.z - 0.5)), smoothstep(0.0, 0.08, worn));
      col *= mix(0.06, 1.0, gap) * mix(0.35, 1.0, shut); through *= mix(0.4, 1.0, shut);
      rough = clamp(rough + (g.z - 0.5) * 0.35, 0.06, 1.0);
      diffuseColor.rgb = col;`);
    f = swap(f, '#include <roughnessmap_fragment>', 'float roughnessFactor = rough;');
    f = swap(f, '#include <metalnessmap_fragment>', 'float metalnessFactor = steel;');
    f = swap(f, '#include <normal_fragment_maps>', 'normal = normalize(vTurn * nl); nonPerturbedNormal = normal;');
    f = swap(f, '#include <emissivemap_fragment>', /* glsl */ `
      {
        vec3 V = normalize(vViewPosition), up = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), back = reflect(-V, normal);
        float rim = pow(1.0 - clamp(dot(normal, V), 0.0, 1.0), 3.0), soft = 1.0 - rough;
        vec3 L = directionalLights[0].direction, sun = ${SUN('directionalLights[0].color', pale)};
        // a sky to be seen in what shines: cold over it, dim under it, and a wide glow about the star
        vec3 sky = mix(vec3(0.02, 0.022, 0.03), vec3(0.11, 0.14, 0.20), smoothstep(-0.5, 0.9, dot(back, up))) + min(sun * 0.16, vec3(0.12)) * pow(max(dot(back, L), 0.0), 5.0);
        totalEmissiveRadiance += sky * mix(vec3(0.04 + 0.4 * rim), diffuseColor.rgb, metalnessFactor) * soft * soft * 2.2 * shut;
        ${cold ? /* glsl */ `// light that goes in and comes out: round its dark side, and through toward the eye
        float wrap = 0.5 + 0.5 * dot(normal, L), thru = pow(max(dot(V, -L), 0.0), 4.0);
        totalEmissiveRadiance += through * (0.10 + 0.34 * wrap * wrap + 0.5 * thru + 0.35 * rim);` : ''}
        ${stuff === 'carbon' ? /* glsl */ `float s = step(0.965, fract(sin(dot(floor(vAt * vOwn.w * 5.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453));
        totalEmissiveRadiance += glint * s * smoothstep(120.0, 30.0, length(vViewPosition)) * sun * 0.35 * max(dot(normal, L), 0.0);` : ''}
      }`);
    f = swap(f, 'vec3 totalSpecular = reflectedLight.directSpecular', `vec3 totalSpecular = min(reflectedLight.directSpecular, vec3(${{ metal: '0.24', carbon: '0.2' }[stuff] ?? '0.5'}))`); // (its glint under the glare of a shot)
    s.fragmentShader = swap(f, '#include <lights_fragment_begin>', swap(THREE.ShaderChunk.lights_fragment_begin, 'getDirectionalLightInfo( directionalLight, directLight );', `getDirectionalLightInfo( directionalLight, directLight ); directLight.color = ${SUN('directLight.color', pale)} * mix(0.55, 1.0, shut);`));
  };
  material.customProgramCacheKey = () => `stone ${stuff} ${comet}`;
  return material;
}
