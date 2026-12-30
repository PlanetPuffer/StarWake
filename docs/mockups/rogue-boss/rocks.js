// Rock for the barge's scenes.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { createNoise3D, fbm3 } from '../../../src/core/noise.js';
import { createRng } from '../../../src/core/rng.js';
import { NOISE_GLSL } from '../../../src/render/glsl.js';


/** Stone: grain, layers and dark hollows worked out in the shader, broken into the light by its slope. `ore`: veins that show in a `cut` face (its vertex's `raw`). */
export function stone({ base = 0x7d7268, dark = 0x3a332e, raw = 0x5b4a40, ore = 0xd8a24a, scale = 0.22, bump = 3.2 } = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.94, metalness: 0.03 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uA: { value: new THREE.Color(base) }, uB: { value: new THREE.Color(dark) }, uC: { value: new THREE.Color(raw) }, uD: { value: new THREE.Color(ore) } });
    s.vertexShader = `attribute float raw; attribute float glow; varying float vRaw, vGlow; varying vec3 vAt;\n${s.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\n vAt = position; vRaw = raw; vGlow = glow;');
    s.fragmentShader = `${NOISE_GLSL}\nuniform vec3 uA, uB, uC, uD; varying float vRaw, vGlow; varying vec3 vAt;
      float rough3(vec3 p) { return fbm(p * ${scale.toFixed(3)}, 4) + 0.5 * abs(fbm(p * ${(scale * 3.1).toFixed(3)} + 7.0, 4)) + 0.25 * fbm(p * ${(scale * 9).toFixed(3)}, 3); }\n${s.fragmentShader}`
      .replace('#include <color_fragment>', `float gR = rough3(vAt); float lay = 0.5 + 0.5 * sin(vAt.y * 2.1 + 3.0 * fbm(vAt * 0.14, 3));
        vec3 out_ = mix(uB, uA, smoothstep(-0.35, 0.55, gR)); vec3 in_ = mix(uB * 0.8, uC, smoothstep(-0.4, 0.5, gR)) * (0.75 + 0.4 * lay);
        float seam = smoothstep(0.05, 0.0, abs(fbm(vAt * 0.21 + 3.0, 4))) * smoothstep(0.0, 0.3, fbm(vAt * 0.09, 2) + 0.1);
        in_ = mix(in_, uD, seam * 0.55); diffuseColor.rgb = mix(out_, in_, vRaw);`)
      .replace('#include <normal_fragment_maps>', `vec3 dx = dFdx(vViewPosition), dy = dFdy(vViewPosition); float hx = dFdx(gR), hy = dFdy(gR); vec3 r1 = cross(dy, normal), r2 = cross(normal, dx); float det = dot(dx, r1) * 1.0;
        vec3 g3 = sign(det) * (hx * r1 + hy * r2); normal = normalize(abs(det) * normal - g3 * ${bump.toFixed(1)});`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vec3(1.0, 0.32, 0.06) * vGlow * vGlow * (1.4 + 1.6 * gR);');
  };
  return m;
}
/** The noise rock `seed` is shaped by. */
export const noiseOf = (seed) => { const noise = createNoise3D(createRng(seed)); return (x, y, z, o = 4) => fbm3(noise, x, y, z, { octaves: o }); };
/** A rock as a geometry: a ball of `detail`, each point moved by `shape(way, noise)` => { p: [x, y, z], raw, glow }. */
export function rockOf(seed, detail, shape) {
  const ball = new THREE.IcosahedronGeometry(1, detail).deleteAttribute('uv').deleteAttribute('normal'), g = mergeVertices(ball, 1e-5), a = g.attributes.position, raw = new Float32Array(a.count), glow = new Float32Array(a.count), v = new THREE.Vector3();
  const n = noiseOf(seed);
  for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).normalize(); const s = shape(v, n); a.setXYZ(i, ...s.p); raw[i] = s.raw ?? 0; glow[i] = s.glow ?? 0; }
  g.setAttribute('raw', new THREE.BufferAttribute(raw, 1)); g.setAttribute('glow', new THREE.BufferAttribute(glow, 1));
  g.computeVertexNormals();
  return g;
}
/** How far out the skin of a rock 1 across is along `v`: great facets, ridges, bites. */
export const skinOf = (v, n) => { const big = n(v.x * 1.1, v.y * 1.1, v.z * 1.1, 3), ridge = 1 - Math.abs(n(v.x * 2.1 + 5, v.y * 2.1, v.z * 2.1, 4)) * 2, bite = Math.max(0, n(v.x * 1.7 + 9, v.y * 1.7, v.z * 1.7, 2) - 0.18); return 1 + big * 0.34 + ridge * 0.1 + n(v.x * 6, v.y * 6, v.z * 6, 4) * 0.04 - bite * 0.75; };
/** A plain rock of the field, `r` its size in the model's lengths. */
export const plainRock = (seed, r, look) => () => new THREE.Mesh(rockOf(seed, 40, (v, n) => ({ p: v.clone().multiplyScalar(r * (1 + (skinOf(v, n) - 1) * 0.8) / (1 + 0.25 * Math.abs(v.y))).toArray() })), stone({ scale: 1.3 / r, bump: 24 / r, ...look }));
