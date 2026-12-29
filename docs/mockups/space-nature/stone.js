// The skin of a baked shape (shapes.js): one look into its two maps gives every pixel its normal, its shade and its
// stuff; a third, a small tile of grain, is read only near by. The star's colour is taken halfway to white on it, so a
// stuff keeps its own colour under an orange star, and ice passes light and has blue of its own in it.
import * as THREE from 'three';
import { NOISE_GLSL } from '../../../src/render/glsl.js';

let grain = null;
/** A tile of fine grain: its slope (x, y) and its height (z). */
function grainTile(renderer) {
  if (grain) return grain;
  grain = new THREE.WebGLRenderTarget(256, 256, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 4 });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: `varying vec2 vUv; ${NOISE_GLSL}
    // (on a ring by a ring, so that it tiles)
    float at(vec2 p) { vec2 a = p * 6.2832; vec3 q = vec3((3.0 + cos(a.x)) * cos(a.y), (3.0 + cos(a.x)) * sin(a.y), sin(a.x)) * 1.6; float s = 0.0, k = 0.5; for (int i = 0; i < 5; i++) { float n = snoise(q); s += k * (i < 2 ? n : 1.0 - 2.0 * abs(n)); q = q * 2.1 + 3.0; k *= 0.6; } return s; }
    void main() { float e = 1.0 / 256.0, h = at(vUv); gl_FragColor = vec4(clamp(0.5 + vec2(h - at(vUv + vec2(e, 0.0)), h - at(vUv + vec2(0.0, e))) * 2.2, 0.0, 1.0), 0.5 + 0.35 * h, 1.0); }` }));
  mesh.frustumCulled = false;
  const was = renderer.getRenderTarget();
  renderer.setRenderTarget(grain); renderer.render(mesh, new THREE.OrthographicCamera()); renderer.setRenderTarget(was);
  return grain;
}

// Each stuff's skin in each choice: from `tone`, `mask`, `crack` and `shut` its colour, how rough, how much metal, and light of its own.
const SKINS = {
  B: {
    rock: `col = mix(vec3(0.115, 0.095, 0.08), vec3(0.47, 0.40, 0.33), tone); col = mix(col, vec3(0.36, 0.35, 0.34) * (0.5 + tone), mask * 0.75); rough = 0.95;`,
    ice: `vec3 deep = vec3(0.03, 0.22, 0.42), clear = vec3(0.30, 0.55, 0.70); col = mix(clear, vec3(0.80, 0.88, 0.93), mask); col = mix(deep, col, 0.25 + 0.75 * crack * (0.6 + 0.4 * tone)); rough = mix(0.12, 0.75, mask); through = mix(vec3(0.03, 0.26, 0.50), vec3(0.03, 0.09, 0.15), mask) * (0.55 + 1.5 * (1.0 - crack) + 0.7 * (1.0 - tone));`,
    metal: `col = mix(vec3(0.10, 0.075, 0.062), vec3(0.60, 0.61, 0.63), mask); col = mix(col, vec3(0.26, 0.13, 0.07), (1.0 - mask) * smoothstep(0.45, 0.85, tone) * 0.8); rough = mix(0.8, 0.46, mask); steel = mix(0.35, 0.95, mask);`,
    carbon: `col = mix(vec3(0.045, 0.044, 0.048), vec3(0.21, 0.205, 0.21), tone); col = mix(col, vec3(0.34, 0.30, 0.26), smoothstep(0.55, 1.0, mask) * 0.8); rough = 0.85;`,
  },
  C: {
    rock: `vec3 bed = mask < 0.33 ? vec3(0.46, 0.38, 0.30) : mask < 0.6 ? vec3(0.36, 0.33, 0.31) : mask < 0.82 ? vec3(0.42, 0.25, 0.17) : vec3(0.58, 0.53, 0.46); col = bed * (0.28 + 1.0 * tone); rough = 0.92;`,
    ice: `vec3 clear = vec3(0.16, 0.40, 0.56); col = mix(clear, vec3(0.80, 0.88, 0.93), mask); col = mix(vec3(0.92, 0.97, 1.0), col, 0.4 + 0.6 * tone); rough = mix(0.08, 0.7, mask); through = mix(vec3(0.02, 0.22, 0.44), vec3(0.02, 0.08, 0.14), mask) * (0.45 + 0.4 * (1.0 - tone) + 2.2 * (1.0 - crack));`,
    metal: `col = mix(vec3(0.17, 0.175, 0.19), vec3(0.76, 0.77, 0.80), mask * (0.4 + 0.95 * tone)); col = mix(col, vec3(0.30, 0.15, 0.08), (1.0 - mask) * smoothstep(0.55, 0.8, tone) * 0.6); rough = mix(0.62, 0.40, mask); steel = mix(0.4, 0.95, mask);`,
    carbon: `col = mix(vec3(0.07, 0.072, 0.082), vec3(0.32, 0.32, 0.34), tone * tone); col = mix(col, vec3(0.26, 0.21, 0.17), mask * 0.7); rough = mix(0.32, 0.6, tone); steel = 0.25;`,
  },
  A: {
    rock: `vec3 heart = tone < 0.5 ? mix(vec3(0.22, 0.10, 0.06), vec3(0.60, 0.33, 0.17), tone * 2.0) : mix(vec3(0.60, 0.33, 0.17), vec3(0.84, 0.74, 0.58), tone * 2.0 - 1.0); col = mix(mix(vec3(0.08, 0.07, 0.065), vec3(0.30, 0.27, 0.24), tone), heart, mask); rough = mix(0.95, 0.42, mask);`,
    ice: `vec3 heart = mix(vec3(0.62, 0.80, 0.90), vec3(0.20, 0.44, 0.62), tone); col = mix(mix(vec3(0.09, 0.09, 0.095), vec3(0.36, 0.37, 0.38), tone), mix(vec3(0.85, 0.95, 1.0), heart, 0.3 + 0.7 * crack), mask); rough = mix(0.85, 0.1, mask); through = vec3(0.03, 0.27, 0.50) * mask * (0.6 + 1.1 * (1.0 - crack) + 0.6 * (1.0 - tone));`,
    metal: `col = mix(mix(vec3(0.07, 0.05, 0.042), vec3(0.27, 0.17, 0.12), tone), vec3(0.56, 0.57, 0.59) * (0.35 + 0.85 * tone), mask); rough = mix(0.9, 0.44, mask); steel = mix(0.25, 0.95, mask);`,
    carbon: `col = mix(mix(vec3(0.10, 0.093, 0.088), vec3(0.32, 0.295, 0.275), tone), mix(vec3(0.018, 0.018, 0.024), vec3(0.085, 0.085, 0.10), tone), mask); rough = mix(0.92, 0.2, mask); steel = 0.45 * mask; glint = mask;`,
  },
};
const COMET_SKIN = {
  B: `col = mix(mix(vec3(0.035, 0.034, 0.036), vec3(0.15, 0.14, 0.135), tone), vec3(0.80, 0.88, 0.93), mask); rough = mix(0.95, 0.4, mask); through = vec3(0.10, 0.28, 0.38) * mask + vec3(0.02, 0.025, 0.03);`,
  C: `col = mix(mix(vec3(0.04, 0.038, 0.037), vec3(0.17, 0.155, 0.14), tone), vec3(0.76, 0.86, 0.92), mask); rough = mix(0.95, 0.45, mask); through = vec3(0.12, 0.32, 0.42) * mask + vec3(0.02, 0.025, 0.03);`,
  A: SKINS.A.ice.replace('vec3(0.03, 0.27, 0.50) * mask', 'vec3(0.012, 0.018, 0.022) + vec3(0.10, 0.50, 0.72) * mask'),
};
// How a stone shows it is worn (`worn`, 0 whole to 1 about to break): the cracks open and go dark; and in
// each choice something of its own: the crust coming off its heart (A), soot and heat deep in the cracks (B), pale fresh breaks along the cracks (C).
const WORN = {
  B: `float gap = smoothstep(0.02, 0.34 * worn + 0.03, crack + 0.35 * (g.z - 0.5) + 0.12 * (tone - 0.5)), hot = smoothstep(0.4, 1.0, worn) * smoothstep(0.13, 0.0, crack + 0.35 * (g.z - 0.5)); col = mix(col, col * 0.35, worn * smoothstep(0.8, 0.3, shut + 0.4 * tone)); `,
  C: `float gap = smoothstep(0.0, 0.22 * worn + 0.02, crack + 0.2 * (g.z - 0.5)), hot = 0.0; float lip = smoothstep(0.8 * worn + 0.05, 0.25 * worn, crack + 0.3 * (g.z - 0.5)) * gap; col = mix(col, col * 1.7 + 0.10, lip * step(0.02, worn)); `,
  A: `float gap = smoothstep(0.02, 0.2 * worn + 0.03, crack + 0.35 * (g.z - 0.5)), hot = 0.0; `,
};

const PARS = /* glsl */ `
uniform samplerCube uSkin, uLook; uniform sampler2D uGrain; uniform float uScale;
flat varying mat3 vTurn; flat varying vec4 vOwn; varying vec3 vAt;
float fresnel_;
vec3 through; float glint;`;

/** The stone's material for one baked shape: `look` A, B or C, `stuff` a rock's or 'comet'. `own` off an instance (its colour: shade, worn, lot). */
export function stoneMaterial(renderer, shape, look, stuff, more = {}) {
  const skin = stuff === 'comet' ? COMET_SKIN[look] : SKINS[look][stuff];
  const cold = stuff === 'ice' || stuff === 'comet', pale = cold ? 0.7 : 0.5;
  const material = new THREE.MeshStandardMaterial(more);
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uSkin: { value: shape.skin.texture }, uLook: { value: shape.looks.texture }, uGrain: { value: grainTile(renderer).texture } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nflat varying mat3 vTurn; flat varying vec4 vOwn; varying vec3 vAt;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vAt = position;
        #ifdef USE_INSTANCING
          mat3 turn_ = mat3(modelViewMatrix) * mat3(instanceMatrix); vOwn = vec4(instanceColor, length(instanceMatrix[0].xyz));
        #else
          mat3 turn_ = mat3(modelViewMatrix); vOwn = vec4(1.0, 0.0, 0.5, length(modelMatrix[0].xyz));
        #endif
        vTurn = turn_ / vOwn.w;`).replace('#include <color_vertex>', '');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${PARS}`)
      .replace('#include <color_fragment>', /* glsl */ `
        vec3 dir = normalize(vAt); vec4 sk = textureCube(uSkin, dir), lk = textureCube(uLook, dir);
        float tone = lk.r, mask = lk.g, crack = lk.b, shut = sk.a, worn = vOwn.y, rough = 0.9, steel = 0.0, far = length(vViewPosition);
        vec3 nl = normalize(sk.xyz * 2.0 - 1.0), col; through = vec3(0.0); glint = 0.0;
        vec3 g = vec3(0.0, 0.0, 0.5); float near = smoothstep(170.0, 40.0, far);
        if (near > 0.0) { // grain of one size on every stone, laid on from its three sides
          vec3 p = vAt * vOwn.w / 11.0 + vOwn.z * 7.0, w = pow(abs(nl), vec3(4.0)); w /= w.x + w.y + w.z;
          vec3 gx = texture2D(uGrain, p.yz).xyz, gy = texture2D(uGrain, p.zx).xyz, gz = texture2D(uGrain, p.xy).xyz;
          g.z = mix(0.5, dot(w, vec3(gx.z, gy.z, gz.z)), near);
          vec2 a = gx.xy - 0.5, b = gy.xy - 0.5, c = gz.xy - 0.5;
          nl = normalize(nl + near * GRAIN * (w.x * vec3(0.0, a) + w.y * vec3(b.y, 0.0, b.x) + w.z * vec3(c, 0.0)));
        }
        ${look === 'A' && stuff !== 'comet' ? 'float shed = smoothstep(0.0, 0.06, worn * 1.15 - 0.12 - (0.55 * crack + 0.45 * tone + 0.35 * (g.z - 0.5))); mask = max(mask, shed * step(0.01, worn));' : ''}
        ${skin}
        col *= (0.72 + 0.56 * g.z) * vOwn.x;
        ${WORN[look]} gap = mix(1.0, gap, smoothstep(0.0, 0.08, worn));
        col *= mix(0.06, 1.0, gap) * mix(0.35, 1.0, shut); through *= mix(0.4, 1.0, shut);
        rough = clamp(rough + (g.z - 0.5) * 0.35, 0.06, 1.0);
        diffuseColor.rgb = col;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = steel;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize(vTurn * nl); nonPerturbedNormal = normal;')
      .replace('#include <emissivemap_fragment>', /* glsl */ `
        {
          vec3 V = normalize(vViewPosition), up = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), back = reflect(-V, normal);
          float rim = pow(1.0 - max(dot(normal, V), 0.0), 3.0), soft = 1.0 - rough;
          vec3 L = directionalLights[0].direction, sun = directionalLights[0].color;
          sun = mix(sun, vec3(dot(sun, vec3(0.3, 0.5, 0.2))), ${pale.toFixed(2)});
          // a sky to be seen in what shines: cold over it, dim under it, and a wide glow about the star
          vec3 sky = mix(vec3(0.02, 0.022, 0.03), vec3(0.11, 0.14, 0.20), smoothstep(-0.5, 0.9, dot(back, up))) + sun * 0.16 * pow(max(dot(back, L), 0.0), 5.0);
          totalEmissiveRadiance += sky * mix(vec3(0.04 + 0.4 * rim), diffuseColor.rgb, metalnessFactor) * soft * soft * 2.2 * shut;
          // light that goes in and comes out: round its dark side, and through toward the eye
          float wrap = 0.5 + 0.5 * dot(normal, L), thru = pow(max(dot(V, -L), 0.0), 4.0);
          totalEmissiveRadiance += through * (0.10 + 0.34 * wrap * wrap + 0.5 * thru + 0.35 * rim);
          float s = step(0.965, fract(sin(dot(floor(vAt * vOwn.w * 5.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453));
          totalEmissiveRadiance += glint * s * smoothstep(120.0, 30.0, length(vViewPosition)) * sun * 0.35 * max(dot(normal, L), 0.0);
          totalEmissiveRadiance += ${cold ? 'vec3(0.35, 0.75, 1.0)' : 'vec3(1.0, 0.30, 0.06)'} * hot * 1.2;
        }`)
      .replace('vec3 totalSpecular = reflectedLight.directSpecular', `vec3 totalSpecular = min(reflectedLight.directSpecular, vec3(${stuff === 'metal' ? '0.55' : '0.5'}))`) // (its glint under the glare of a shot)
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', `getDirectionalLightInfo( directionalLight, directLight ); directLight.color = mix(directLight.color, vec3(dot(directLight.color, vec3(0.3, 0.5, 0.2))), ${pale.toFixed(2)}) * mix(0.55, 1.0, shut);`))
      .replaceAll('GRAIN', cold ? '0.55' : '1.5');
  };
  material.customProgramCacheKey = () => `stone ${look} ${stuff}`;
  return material;
}
