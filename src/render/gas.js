// A nebula's gas: glowing, and cut by torn banks of dark dust. How light it is each way is one picture, drawn as the sector
// is made, and what is far melts into the gas that lies behind it: the sky, and everything fogged in space, take their
// colour from it, so nothing stands out as a flat shape. How far one sees is the fog's own, the same every way.
// It is written into three's own words for a fog, for FogExp2 alone, which only space has (view.js): a planet's haze is as it was.
import * as THREE from 'three';
import './fog.js'; // (its planets' fog takes three's words before they are changed here, and keeps them)
import { createCubeBake } from './cubebake.js';

const PATTERN = /* glsl */ `
varying vec3 vDir;
uniform vec3 uAt; // this sector's own place in the noise
float hash1(vec3 p) { p = fract(p * 0.3183099 + vec3(0.11, 0.17, 0.13)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float value(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec2 e = vec2(0.0, 1.0);
  return mix(mix(mix(hash1(i), hash1(i + e.yxx), f.x), mix(hash1(i + e.xyx), hash1(i + e.yyx), f.x), f.y), mix(mix(hash1(i + e.xxy), hash1(i + e.yxy), f.x), mix(hash1(i + e.xyy), hash1(i + e.yyy), f.x), f.y), f.z);
}
float many(vec3 p) { return 0.5 * value(p) + 0.27 * value(p * 2.1 + 3.0) + 0.15 * value(p * 4.3 + 7.0) + 0.08 * value(p * 8.9 + 1.0); }
void main() {
  vec3 q = normalize(vDir) * 1.5 + uAt;
  q += 1.5 * (vec3(value(q * 1.1), value(q * 1.1 + 7.0), value(q * 1.1 + 13.0)) - 0.5);
  float f = many(q * vec3(1.6, 2.4, 1.6)), k = many(q * vec3(8.0, 12.0, 8.0) + 4.0), fine = many(q * vec3(17.0, 24.0, 17.0) + 9.0);
  // the dust lies along where a noise crosses its middle: wide banks of it, that thin out and are gone before they are a line
  float broad = smoothstep(0.26, 0.62, value(q * vec3(0.9, 1.2, 0.9) + 21.0)), from = mix(-0.05, 0.075, broad), to = mix(0.13, 0.22, broad);
  float w = abs(value(q * vec3(0.8, 1.7, 0.8) + 5.0) - 0.5 + (f - 0.5) * 0.45 + (k - 0.5) * 0.22 + (fine - 0.5) * 0.08);
  float lane = mix(1.0, smoothstep(from, to, w), smoothstep(0.08, 0.5, broad)), edge = lane * smoothstep(to * 2.0, to, w) * broad;
  gl_FragColor = vec4(mix(0.10, (0.5 + 2.6 * f * f) * (0.55 + 0.6 * k + 0.35 * fine), lane) + edge * 1.5 * f * k);
}`;
const around = new THREE.SphereGeometry(10, 32, 16), at = { value: new THREE.Vector3() };
const map = createCubeBake(around, { uniforms: { uAt: at }, vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: PATTERN }, null, { face: 512 });

/** `gasAt(d)`: how light the gas is that way, about 1; `fogAt(d, tone)`: a fog of `tone` there, colder in the dark and warmer in the light. */
export const GAS_GLSL = /* glsl */ `
uniform samplerCube uGas;
float gasAt(vec3 d) { return textureCube(uGas, d).r; }
vec3 fogAt(vec3 d, vec3 tone) { // (the tone comes in the colour space of what is drawn into, so the share of it goes there too)
  float k = gasAt(d);
  return tone * linearToOutputTexel(vec4(k * mix(vec3(0.92, 0.96, 1.12), vec3(1.10, 1.02, 0.86), clamp(k * 0.5, 0.0, 1.0)), 1.0)).rgb;
}`;

// One picture for every material there is: three copies a material's uniforms, and would copy the picture with them.
map.texture.isRenderTargetTexture = false;
map.texture.clone = () => map.texture;
for (const u of [THREE.UniformsLib.fog, ...Object.values(THREE.ShaderLib).map((l) => l.uniforms).filter((x) => x.fogColor)]) u.uGas = { value: map.texture };

/** Puts `glsl` into three's `chunk` for a FogExp2, in place of `from`, which stays for any other. */
function reword(chunk, from, glsl) {
  const was = THREE.ShaderChunk[chunk];
  if (!was.includes(from)) throw new Error(`three's ${chunk} no longer has "${from}"`);
  THREE.ShaderChunk[chunk] = was.replace(from, () => glsl);
}
reword('fog_pars_vertex', 'varying float vFogDepth;', 'varying float vFogDepth;\n\t#ifdef FOG_EXP2\n\t\tvarying vec3 vFogWay;\n\t#endif');
reword('fog_vertex', 'vFogDepth = - mvPosition.z;', 'vFogDepth = - mvPosition.z;\n\t#ifdef FOG_EXP2\n\t\tvFogWay = (vec4(mvPosition.xyz, 0.0) * viewMatrix).xyz;\n\t#endif');
reword('fog_pars_fragment', 'varying float vFogDepth;', `varying float vFogDepth;\n\t#ifdef FOG_EXP2\n\t\tvarying vec3 vFogWay;\n#define FOG_WAY\n${GAS_GLSL}\n\t#endif`);
reword('fog_fragment', 'gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );',
  '#ifdef FOG_WAY\n\t\tif (fogFactor > 0.004) gl_FragColor.rgb = mix(gl_FragColor.rgb, fogAt(vFogWay, fogColor), fogFactor);\n\t#else\n\t\tgl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );\n\t#endif');

let shown = null; // whose gas is in the picture: a jump from one nebula to another has two views, and one picture
/**
 * The gas of the nebula sector with `seed`: `bake(renderer)` draws it; `lost()` says whether another's has been drawn
 * since, for whoever is about to be seen in it.
 */
export function createGasSky(seed) {
  const place = new THREE.Vector3((seed % 97) / 97, (seed % 89) / 89, (seed % 83) / 83).multiplyScalar(6), gas = {
    bake(renderer) { at.value.copy(place); map.bake(renderer); shown = gas; },
    lost: () => shown !== gas,
  };
  return gas;
}
