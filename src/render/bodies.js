// Planets and stars, drawn with noise shaders. Planets are lit from the star,
// carry an atmosphere halo, and gas giants often have rings, which lie in the
// plane square to the planet's axis (its bands run the same way).
import * as THREE from 'three';
import { createCubeBake } from './cubebake.js';
import { NOISE_GLSL } from './glsl.js';
import { glowTexture } from './textures.js';
import { RING_INNER, RING_OUTER } from '../gen/scene.js';

export const PLANET_TYPES = { rocky: 0, ice: 1, gas: 2, desert: 3, lava: 4, ocean: 5, city: 6, alien: 7, forest: 8 };
const STAR_REFERENCE = 0xffa552; // every star is drawn as bright as an orange one
// Glow sprites around a star: [size in star radii, opacity]. Kept small so the star doesn't wash out the view.
const STAR_GLOWS = [[2.4, 0.55], [5.5, 0.14]];

const luminance = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;

/** A star colour scaled to the reference's linear luminance, hue kept, so a white star glares no more than a red one. */
export function starLight(hex) {
  const c = new THREE.Color(hex);
  return c.multiplyScalar(luminance(new THREE.Color(STAR_REFERENCE)) / luminance(c));
}
export const ATMOSPHERE = { rocky: 0x9fc4ff, ice: 0xbfe9ff, gas: 0xffd9a8, desert: 0xffd6a0, lava: 0xff8a50, ocean: 0x8cc8ff, city: 0xc8d0e0, alien: 0x9a7ad8, forest: 0xa8d0e8 };

const planetVertex = /* glsl */ `
varying vec3 vLocal;
varying vec3 vNormalW;
varying vec3 vWorld;
void main() {
  vLocal = normalize(position);
  vNormalW = normalize(mat3(modelMatrix) * normal);
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

// The noises a planet's type is drawn from, `f` (each an fbm, by channel), worked out in two parts that this one list
// keeps the same: their broad octaves, too soft for the cube map to blur, are baked as the sector loads (PLANET_BAKE),
// and the finer ones, which the map would smear when the planet fills the view, are drawn live over them. FIELD's last
// two numbers are the fbm's octaves and how many of them are baked: those up to about 40 a radian, and one less where a
// thin line is cut from them. `p` is the direction from the middle, moved by the seed.
const PLANET_FIELDS = /* glsl */ `
uniform int uType;
uniform float uSeed;
${NOISE_GLSL}
#ifdef PLANET_BAKE
#define FIELD(channel, at, count, baked) f.channel = octaves(at, 0, baked);
#else
#define FIELD(channel, at, count, baked) f.channel = (f.channel + octaves(at, baked, count)) * fbmNorm(count);
#endif
vec4 fields(vec3 p, vec4 f) {
  if (uType == 2) { // gas: the bands' turbulence, the fine bands' break-up
    FIELD(x, p * vec3(1.5, 6.0, 1.5), 5, 3)
    FIELD(y, p * 5.0, 4, 4)
    return f;
  }
  FIELD(x, p * 2.2, 7, 5) // the land's height
  FIELD(y, p * 14.0, 4, 2) // its grain
  if (uType == 0) { FIELD(z, p * 7.0 + 4.0, 3, 3) } // rocky: craters
  else if (uType == 1) { FIELD(z, p * 5.0 + 2.0, 4, 3) } // ice: cracks
  else if (uType == 3) { FIELD(z, p * 3.0, 4, 4) } // desert: the dunes' drift
  else if (uType == 4) { FIELD(z, p * 4.0 + 1.0, 4, 3) } // lava: flows
  else if (uType == 6) { // city: districts, and where in them the lights are on
    FIELD(z, p * 3.0 + 7.0, 4, 4)
    FIELD(w, p * 24.0, 3, 1)
  }
  else if (uType == 7) { FIELD(z, p * 6.0 + 3.0, 4, 3) } // alien: veins
  else if (uType == 8) { // forest: its rivers and clouds, long round the globe, and where the wood stands open
    FIELD(z, p * vec3(1.1, 2.3, 1.1) + 5.0, 5, 3)
    FIELD(w, p * 1.5 + 2.0, 4, 3)
  }
  return f;
}`;

const planetBake = /* glsl */ `
#define PLANET_BAKE
varying vec3 vLocal;
${PLANET_FIELDS}
void main() {
  gl_FragColor = fields(vLocal + uSeed, vec4(0.0));
}`;

const planetFragment = /* glsl */ `
uniform vec3 uC0;
uniform vec3 uC1;
uniform vec3 uC2;
uniform vec3 uAtmo;
uniform vec3 uLightDir;
uniform samplerCube uBroad; // the fields' baked octaves
varying vec3 vLocal;
varying vec3 vNormalW;
varying vec3 vWorld;
${PLANET_FIELDS}
void main() {
  vec3 p = vLocal + uSeed;
  vec4 f = fields(p, textureCube(uBroad, vLocal));
  vec3 col;
  vec3 glow = vec3(0.0); // lit from within: a lava world's flows show on its night side too
  vec3 lights = vec3(0.0); // a city's lights, seen on its night side only
  if (uType == 2) {
    float turb = f.x;
    float bands = sin(vLocal.y * 22.0 + turb * 4.0) * 0.5 + 0.5;
    float fine = sin(vLocal.y * 70.0 + turb * 9.0) * 0.5 + 0.5;
    col = mix(uC0, uC1, bands);
    col = mix(col, uC2, smoothstep(0.55, 0.95, fine * 0.6 + f.y * 0.5));
    float storm = smoothstep(0.82, 0.95, 1.0 - length((vLocal - normalize(vec3(0.6, -0.25, 0.75))) * vec3(1.0, 2.2, 1.0)));
    col = mix(col, uC1 * 1.25, storm);
  } else {
    float h = f.x;
    float detail = f.y;
    if (uType == 0) {
      col = mix(uC2, uC0, smoothstep(-0.35, 0.15, h));
      col = mix(col, uC1, smoothstep(0.2, 0.55, h + detail * 0.1));
      float crater = smoothstep(0.55, 0.7, f.z);
      col *= 1.0 - crater * 0.35;
    } else if (uType == 1) { // ice: blue basins in the steep colour, rising through the low to the high snow
      col = mix(uC2, uC0, smoothstep(-0.45, -0.05, h));
      col = mix(col, uC1, smoothstep(0.15, 0.5, h + detail * 0.1));
      float cracks = 1.0 - smoothstep(0.0, 0.025, abs(f.z));
      col = mix(col, uC2, cracks * 0.7);
    } else if (uType == 3) { // desert: sand in long dune bands, darker mesas on the heights
      float dunes = sin(dot(p, vec3(9.0, 3.0, 5.0)) + f.z * 3.0) * 0.5 + 0.5;
      col = mix(uC0, uC1, smoothstep(-0.25, 0.45, h) * 0.7 + dunes * 0.3);
      col = mix(col, uC2, smoothstep(0.32, 0.48, h) * 0.65);
    } else if (uType == 4) { // lava: a dark crust split by glowing flows
      col = mix(uC2, uC1, smoothstep(-0.3, 0.4, h));
      float flow = 1.0 - smoothstep(0.0, 0.05, abs(f.z));
      float pools = smoothstep(-0.3, -0.45, h);
      glow = vec3(1.0, 0.36, 0.08) * max(flow, pools) * 1.4;
      col *= 1.0 - max(flow, pools) * 0.6;
    } else if (uType == 6) { // city: grey land paved in a fine grid of blocks, its districts lit at night
      col = mix(uC2, uC0, smoothstep(-0.4, 0.1, h));
      col = mix(col, uC1, smoothstep(0.1, 0.5, h + detail * 0.1));
      vec3 cell = fract(vLocal * 90.0);
      float street = 1.0 - smoothstep(0.0, 0.08, min(min(cell.x, cell.y), cell.z));
      float district = smoothstep(0.05, 0.35, f.z);
      col *= 1.0 - street * 0.25 * district;
      lights = vec3(1.0, 0.72, 0.38) * district * (0.35 + 0.65 * street) * smoothstep(0.3, 0.7, f.w + 0.4) * 1.3;
    } else if (uType == 7) { // alien: violet flesh and deep green growth, veined with a faint aqua glow
      col = mix(uC0, uC1, smoothstep(-0.2, 0.35, h + detail * 0.15));
      col = mix(col, uC2, smoothstep(0.45, 0.65, h) * 0.6);
      float vein = 1.0 - smoothstep(0.0, 0.03, abs(f.z));
      glow = vec3(0.2, 0.95, 0.8) * vein * 0.55;
      col *= 1.0 - vein * 0.3;
    } else if (uType == 8) { // forest: dark woods from pole to pole, paler where they stand open, bare heights, great lakes, a river, a few clouds
      vec3 wood = mix(vec3(0.014, 0.046, 0.022), vec3(0.036, 0.085, 0.028), smoothstep(-0.35, 0.35, h + 0.5 * f.w + 0.12 * detail));
      col = mix(wood, mix(uC0, uC1, 0.35) * 0.45, smoothstep(0.24, 0.42, f.w + 0.07 * detail));
      col = mix(col, uC2 * 1.5, smoothstep(0.4, 0.56, h + detail * 0.07));
      float river = (1.0 - smoothstep(0.008, 0.02, abs(f.z))) * smoothstep(0.3, 0.05, h), lake = smoothstep(-0.2, -0.225, h);
      col = mix(col, mix(vec3(0.04, 0.16, 0.26), vec3(0.02, 0.09, 0.19), smoothstep(-0.22, -0.4, h)), max(river * 0.85, lake));
      col = mix(col, vec3(0.4, 0.43, 0.45), 0.85 * smoothstep(0.2, 0.5, f.z + 0.12 * detail));
    } else { // ocean: water over the lows, beaches and green land above
      float land = smoothstep(0.12, 0.18, h);
      vec3 water = mix(vec3(0.03, 0.12, 0.28), vec3(0.08, 0.3, 0.48), smoothstep(-0.4, 0.12, h));
      col = mix(water, mix(uC0, uC1, smoothstep(0.18, 0.4, h)), land);
      col = mix(col, uC2, smoothstep(0.5, 0.65, h) * land);
    }
    col *= 0.9 + detail * 0.15;
  }
  vec3 N = normalize(vNormalW);
  vec3 V = normalize(cameraPosition - vWorld);
  float ndl = dot(N, uLightDir);
  float light = smoothstep(-0.15, 0.6, ndl);
  vec3 lit = col * (0.025 + light * 1.15);
  float fres = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.0);
  lit += uAtmo * fres * smoothstep(-0.3, 0.5, ndl) * 0.9;
  lit += lights * (1.0 - smoothstep(-0.25, 0.1, ndl)); // the city's lights where its sky is dark
  gl_FragColor = vec4(lit + glow, 1.0);
}`;

const haloFragment = /* glsl */ `
uniform vec3 uAtmo;
uniform vec3 uLightDir;
varying vec3 vNormalW;
varying vec3 vWorld;
void main() {
  vec3 N = normalize(vNormalW);
  vec3 V = normalize(cameraPosition - vWorld);
  float rim = pow(clamp(-dot(N, V), 0.0, 1.0), 1.4);
  float lit = smoothstep(-0.4, 0.6, dot(N, uLightDir));
  gl_FragColor = vec4(uAtmo * rim * lit * 2.2, 1.0);
}`;

const ringVertex = /* glsl */ `
varying vec3 vLocal;
void main() {
  vLocal = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const ringFragment = /* glsl */ `
uniform float uInner;
uniform float uOuter;
uniform vec3 uC0;
uniform vec3 uC1;
uniform float uLight;
varying vec3 vLocal;
float hash1(float n) { return fract(sin(n) * 43758.5453); }
void main() {
  float t = (length(vLocal.xy) - uInner) / (uOuter - uInner);
  float i = floor(t * 90.0);
  float f = fract(t * 90.0);
  float band = mix(hash1(i), hash1(i + 1.0), smoothstep(0.0, 1.0, f));
  float gaps = smoothstep(0.08, 0.14, abs(t - 0.62)) * smoothstep(0.02, 0.05, abs(t - 0.31));
  float alpha = band * gaps * smoothstep(0.0, 0.05, t) * smoothstep(1.0, 0.9, t) * 0.75;
  vec3 col = mix(uC0, uC1, hash1(i * 1.7)) * (0.2 + uLight);
  gl_FragColor = vec4(col, alpha);
}`;

/**
 * `planet` (a sector plan's) lit from `starPos`: `object` goes in the scene; `bake(renderer)` draws its broad noise,
 * before the first frame and again if the GPU loses it; `dispose()` frees that.
 */
export function createPlanet(planet, starPos) {
  const group = new THREE.Group();
  group.position.fromArray(planet.pos);
  const lightDir = new THREE.Vector3().fromArray(starPos).sub(group.position).normalize();
  const atmo = new THREE.Color(ATMOSPHERE[planet.type]);
  const [c0, c1, c2] = planet.colors.map((c) => new THREE.Color(c));
  const axis = new THREE.Vector3().fromArray(planet.axis);

  const sphere = new THREE.SphereGeometry(planet.radius, 128, 96);
  const kind = { uType: { value: PLANET_TYPES[planet.type] }, uSeed: { value: (planet.radius % 17) * 0.37 } };
  const broad = createCubeBake(sphere, { vertexShader: planetVertex, fragmentShader: planetBake, uniforms: kind });
  const surface = new THREE.Mesh(
    sphere,
    new THREE.ShaderMaterial({
      vertexShader: planetVertex, fragmentShader: planetFragment,
      uniforms: {
        uC0: { value: c0 }, uC1: { value: c1 }, uC2: { value: c2 }, uAtmo: { value: atmo },
        uLightDir: { value: lightDir }, uBroad: { value: broad.texture }, ...kind,
      },
    }),
  );
  surface.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis); // bands run around the local y axis
  group.add(surface);

  const halo = new THREE.Mesh(
    new THREE.SphereGeometry(planet.radius * 1.12, 96, 64),
    new THREE.ShaderMaterial({
      vertexShader: planetVertex, fragmentShader: haloFragment, side: THREE.BackSide,
      blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
      uniforms: { uAtmo: { value: atmo }, uLightDir: { value: lightDir } },
    }),
  );
  group.add(halo);

  if (planet.rings) {
    const inner = planet.radius * RING_INNER, outer = planet.radius * RING_OUTER;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(inner, outer, 192, 1),
      new THREE.ShaderMaterial({
        vertexShader: ringVertex, fragmentShader: ringFragment, side: THREE.DoubleSide, transparent: true, depthWrite: false,
        uniforms: { uInner: { value: inner }, uOuter: { value: outer }, uC0: { value: c2 }, uC1: { value: c0 }, uLight: { value: 0.9 } },
      }),
    );
    ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), axis); // a RingGeometry faces +z
    group.add(ring);
  }
  return { object: group, bake: broad.bake, dispose: broad.dispose };
}

const starFragment = /* glsl */ `
uniform vec3 uColor;
uniform float uTime;
varying vec3 vLocal;
varying vec3 vNormalW;
varying vec3 vWorld;
${NOISE_GLSL}
void main() {
  vec3 p = vLocal * 3.0;
  float n = fbm(p + vec3(uTime * 0.03, uTime * 0.02, 0.0), 5);
  float cells = fbm(p * 4.0 - uTime * 0.05, 3);
  vec3 N = normalize(vNormalW);
  vec3 V = normalize(cameraPosition - vWorld);
  float limb = pow(max(dot(N, V), 0.0), 0.45);
  // Only the hottest granules cross the bloom threshold. Bloom passes every pixel above it at full value, and
  // the disc is large on screen, so a brighter surface turns the whole view to haze.
  vec3 col = uColor * (1.43 + n * 0.715 + cells * 0.325) * (0.55 + 0.45 * limb);
  gl_FragColor = vec4(col, 1.0);
}`;

/** The star's sphere and glow are drawn with `starLight`; `color` (its raw colour) is what it lights the scene with. */
export function createStar(star) {
  const group = new THREE.Group();
  group.position.fromArray(star.pos);
  const color = new THREE.Color(star.color);
  const light = starLight(star.color);
  const material = new THREE.ShaderMaterial({
    vertexShader: planetVertex, fragmentShader: starFragment,
    uniforms: { uColor: { value: light }, uTime: { value: 0 } },
  });
  group.add(new THREE.Mesh(new THREE.SphereGeometry(star.radius, 96, 64), material));
  for (const [scale, opacity] of STAR_GLOWS) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTexture(), color: light, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity,
      fog: false, // the star glows through a nebula's fog
    }));
    sprite.scale.setScalar(star.radius * scale);
    group.add(sprite);
  }
  return {
    object: group,
    color,
    update(time) { material.uniforms.uTime.value = time; },
  };
}
