// A nebula's gas uneven by the way one looks: dark banks one way, lit ones another. What is far melts into the gas that
// is behind it, just as far off as today (the fog's thickness is not touched): the sky and everything in it take the one
// colour from one picture of it, drawn once as the sector is made, so nothing stands out as a flat shape. Set up as the
// page loads: LOOK.nebula is read once.
import * as THREE from 'three';
import '../../../src/render/fog.js'; // (a planet's haze takes three's own words for a fog first, and keeps them)

const PATTERNS = {
  // a lit gas, and before it dark torn lanes, their edges bright
  A: `vec3 q = d * 1.5 + ph; q += 1.5 * (vec3(vn(q * 1.1), vn(q * 1.1 + 7.0), vn(q * 1.1 + 13.0)) - 0.5); float f = many(q * vec3(1.6, 2.4, 1.6)), k = many(q * vec3(8.0, 12.0, 8.0) + 4.0), w = abs(vn(q * vec3(0.8, 1.7, 0.8) + 5.0) - 0.5 + (f - 0.5) * 0.45 + (k - 0.5) * 0.16);
      float lane = smoothstep(0.035, 0.13, w), edge = lane * smoothstep(0.24, 0.12, w); return mix(0.10, (0.62 + 2.3 * f * f) * (0.72 + 0.56 * k), lane) + edge * 1.5 * f * k;`,
  // great round heads piled on each other, lit from above and dark under
  B: `vec3 q = d * 2.1 + ph; q += 1.1 * (vec3(vn(q * 0.9), vn(q * 0.9 + 7.0), vn(q * 0.9 + 13.0)) - 0.5);
      float a = heads(q), b = heads(q + vec3(0.03, 0.13, 0.03)), pile = smoothstep(0.30, 0.52, vn(q * 0.7 + 3.0) + 0.25 * (a - 0.5)); float lit = clamp((a - b) * 2.2 + 0.42, 0.0, 1.0);
      return mix(0.36 + 0.7 * many(q * 1.3), mix(0.16, 3.6, lit * lit) * (0.45 + 0.9 * a), pile);`,
  // veils, drawn out along one way
  C: `vec3 q = vec3(d.x * 1.1, d.y * 5.0, d.z * 1.1) + ph; q.y += 2.4 * (vn(q * vec3(1.0, 0.25, 1.0)) - 0.5); float f = many(q * vec3(1.0, 1.5, 1.0)), g = 1.0 - abs(2.0 * vn(q * vec3(1.3, 1.9, 1.3) + 9.0) - 1.0);
      return 0.35 + 1.5 * f * f + 1.1 * pow(g, 6.0) * f;`,
};
const look = window.LOOK?.nebula, pattern = PATTERNS[look];
const NOISE = /* glsl */ `
float gh(vec3 p) { p = fract(p * 0.3183099 + vec3(0.11, 0.17, 0.13)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec2 e = vec2(0.0, 1.0);
  return mix(mix(mix(gh(i), gh(i + e.yxx), f.x), mix(gh(i + e.xyx), gh(i + e.yyx), f.x), f.y), mix(mix(gh(i + e.xxy), gh(i + e.yxy), f.x), mix(gh(i + e.xyy), gh(i + e.yyy), f.x), f.y), f.z); }
float many(vec3 p) { return 0.5 * vn(p) + 0.27 * vn(p * 2.1 + 3.0) + 0.15 * vn(p * 4.3 + 7.0) + 0.08 * vn(p * 8.9 + 1.0); }
float heads(vec3 p) { float a = abs(2.0 * vn(p) - 1.0), b = abs(2.0 * vn(p * 2.3 + 3.0) - 1.0), c = abs(2.0 * vn(p * 5.1 + 7.0) - 1.0), e = abs(2.0 * vn(p * 11.0 + 1.0) - 1.0); return 0.56 * a + 0.27 * b + 0.12 * c + 0.05 * e; }`;

/** How light the gas is each way, of the fog's own colour: a cube map that everything fogged reads. */
const map = pattern && new THREE.WebGLCubeRenderTarget(512, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false });
export const FOG_AT = pattern && /* glsl */ `
uniform samplerCube uGas;
float gasAt(vec3 d) { return textureCube(uGas, d).r; }
vec3 fogAt(vec3 d, vec3 tone) { float k = gasAt(d); return tone * k * mix(vec3(0.92, 0.96, 1.12), vec3(1.10, 1.02, 0.86), clamp(k * 0.5, 0.0, 1.0)); }`;
/** Draws the gas of a nebula whose fog is `color`, for `renderer`. */
export function bakeGas(renderer, color) {
  const tone = new THREE.Color(color), ph = { value: new THREE.Vector3((tone.r * 91.7) % 1, (tone.g * 157.3) % 1, (tone.b * 73.9) % 1).multiplyScalar(6) };
  const inside = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthTest: false, uniforms: { ph }, vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: `varying vec3 vDir; uniform vec3 ph; ${NOISE} float gas(vec3 d) { ${pattern} } void main() { gl_FragColor = vec4(gas(normalize(vDir))); }` }));
  inside.frustumCulled = false;
  new THREE.CubeCamera(1, 100, map).update(renderer, inside);
  inside.geometry.dispose(); inside.material.dispose();
}
if (FOG_AT) {
  // One picture for every material there is: three copies a material's uniforms, and would copy the picture with them.
  map.texture.isRenderTargetTexture = false; map.texture.clone = () => map.texture;
  for (const u of [THREE.UniformsLib.fog, ...Object.values(THREE.ShaderLib).map((l) => l.uniforms).filter((u) => u.fogColor)]) u.uGas = { value: map.texture };
  const C = THREE.ShaderChunk;
  C.fog_pars_vertex = '#ifdef USE_FOG\n varying float vFogDepth; varying vec3 vFogWay;\n#endif';
  C.fog_vertex = '#ifdef USE_FOG\n vFogDepth = -mvPosition.z; vFogWay = (vec4(mvPosition.xyz, 0.0) * viewMatrix).xyz;\n#endif';
  C.fog_pars_fragment = C.fog_pars_fragment.replace('varying float vFogDepth;', `varying float vFogDepth; varying vec3 vFogWay;\n#define FOG_WAY\n${FOG_AT}`);
  C.fog_fragment = C.fog_fragment.replace('gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );', `
#ifdef FOG_WAY
 if (fogFactor > 0.004) gl_FragColor.rgb = mix(gl_FragColor.rgb, fogAt(vFogWay, fogColor), fogFactor);
#else
 gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fogFactor);
#endif
`);
}
