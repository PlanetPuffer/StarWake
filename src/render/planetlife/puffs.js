// Dust, spray, steam and sparks: one draw. Sources (`slot()`), each with its share of the puffs; a puff's place is worked out in the shader
// from its source's numbers and the time, so a frame sets a few numbers a source and nothing else.
import * as THREE from 'three';
import { cloudTexture } from '../textures.js';

const EACH = 36, MOST = 26, ROW = 5;
const VERTEX = /* glsl */ `
attribute vec4 aPuff; // its source, its turn in the round, and two numbers of its own
uniform highp sampler2D uSources; uniform float uTime, uShare;
varying vec2 vUv; varying vec4 vTint; varying float vGlow, vUp;
#include <fog_pars_vertex>
vec4 src(int k) { return texelFetch(uSources, ivec2(k, int(aPuff.x + 0.5)), 0); }
float h1(float n) { return fract(sin(n * 91.17) * 43758.5453); }
void main() {
  vec4 at = src(0), go = src(1), how = src(2), look = src(3), tint = src(4); // place, spread; way, fall; born, life, solid, swirl (or, under 0, how fast it fans out); size from, to, stretch, glow; colour, share
  float life = how.y * (0.7 + 0.6 * aPuff.w), age, turn = 0.0;
  if (how.x < 0.0) { float t = uTime / life + aPuff.y; age = fract(t); turn = floor(t); } else age = (uTime - how.x - aPuff.y * 0.35 * how.y) / life;
  float a = h1(aPuff.z * 7.0 + turn) * 6.2832, d = sqrt(h1(aPuff.w * 5.0 + turn + 0.3)), s = age * life, own = h1(aPuff.z * 3.0 + turn * 1.7);
  vec3 p = at.xyz + vec3(cos(a) * d, 0.0, sin(a) * d) * at.w * (how.x < 0.0 ? 1.0 : 1.0 + age) + go.xyz * s * (0.55 + 0.9 * own) - vec3(0.0, 0.5 * go.w * s * s, 0.0);
  if (how.w < 0.0) p.xz -= vec2(cos(a), sin(a)) * d * how.w * s; // a cone of it
  if (how.w > 0.0) { float r = at.w * (0.25 + 0.9 * age * age) + 2.0, w = a + uTime * how.w / (0.5 + age); p.xz = at.xz + go.xz * s * 0.3 + vec2(cos(w), sin(w)) * r * (0.6 + 0.4 * own); }
  float size = mix(look.x, look.y, sqrt(clamp(age, 0.0, 1.0))) * (0.7 + 0.6 * own), seen = step(0.0, age) * step(age, 1.0) * step(aPuff.y, tint.a) * step(own, uShare);
  vec4 mv = viewMatrix * vec4(p, 1.0); float far = length(mv.xyz);
  float solid = how.z * smoothstep(0.0, 0.08, age) * (1.0 - smoothstep(0.35, 1.0, age)) * smoothstep(6.0, 60.0, far);
  float spin = a + (look.w > 0.0 ? 0.0 : (own - 0.5) * uTime * 0.5); vec2 q = position.xy; if (look.w <= 0.0 && look.z <= 1.0) q = mat2(cos(spin), sin(spin), -sin(spin), cos(spin)) * q;
  vUv = q + 0.5; if (look.w <= 0.0) vUv = position.xy + 0.5;
  mv.xy += q * vec2(size, size * max(1.0, look.z)); vUp = q.y;
  vTint = vec4(tint.rgb, solid); vGlow = look.w * (1.0 - age * 0.6);
  vec4 mvPosition = mv; gl_Position = seen * solid > 0.004 ? projectionMatrix * mv : vec4(2.0, 2.0, 2.0, 1.0);
  #include <fog_vertex>
}`;
const FRAGMENT = /* glsl */ `
uniform sampler2D uMap; uniform vec3 uLight, uDim; varying vec2 vUv; varying vec4 vTint; varying float vGlow, vUp;
#include <fog_pars_fragment>
void main() {
  float a = texture2D(uMap, vUv).a * (1.0 - smoothstep(0.32, 0.5, length(vUv - 0.5))); vec3 c = vTint.rgb * mix(uDim, uLight, clamp(0.5 + vUp * 1.1 + (a - 0.5) * 0.3, 0.0, 1.0));
  if (vGlow > 0.0) { float r = length(vUv - 0.5) * 2.0; a = 1.0 - smoothstep(0.0, 1.0, r); c = vTint.rgb * vGlow; }
  gl_FragColor = vec4(c, a * vTint.a); if (gl_FragColor.a < 0.004) discard;
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;
export function createPuffs(shared) {
  const g = new THREE.InstancedBufferGeometry(), plane = new THREE.PlaneGeometry(1, 1), data = new Float32Array(MOST * ROW * 4), n = MOST * EACH, a = new Float32Array(n * 4), h = (v) => { const s = Math.sin(v * 127.1) * 43758.5453; return s - Math.floor(s); };
  g.index = plane.index; g.setAttribute('position', plane.attributes.position);
  for (let i = 0; i < n; i++) a.set([Math.floor(i / EACH), (i % EACH) / EACH, h(i + 1), h(i + 0.37)], i * 4);
  g.setAttribute('aPuff', new THREE.InstancedBufferAttribute(a, 4));
  const map = new THREE.DataTexture(data, ROW, MOST, THREE.RGBAFormat, THREE.FloatType); map.needsUpdate = true;
  const material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, fog: true, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uSources: { value: map }, uTime: shared.uTime, uShare: { value: 1 }, uMap: { value: cloudTexture() }, uLight: { value: shared.uLit.value }, uDim: { value: shared.uDim.value } } });
  material.onBeforeCompile = (s) => { // (fogged by distance: see fog.js)
    s.vertexShader = s.vertexShader.replace('#include <fog_pars_vertex>', 'varying vec3 vFogPosition;').replace('#include <fog_vertex>', 'vFogPosition = mvPosition.xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <fog_pars_fragment>', THREE.ShaderChunk.fog_pars_fragment.replace('varying float vFogDepth;', 'varying vec3 vFogPosition;')).replace('#include <fog_fragment>', 'float vFogDepth = length(vFogPosition);\n#include <fog_fragment>');
  };
  const mesh = new THREE.Mesh(g, material), tint = new THREE.Color(); let used = 0;
  mesh.frustumCulled = false; mesh.renderOrder = -1; g.instanceCount = 0;
  return {
    mesh,
    /** A source: `set({ at, spread, go, fall, born, life, solid, swirl, size, tall, glow, colour, share })`; `born` left out: it goes on for ever; `off()`. */
    slot() {
      if (used >= MOST) throw new Error('too many sources of puffs');
      const row = used++ * ROW * 4; g.instanceCount = used * EACH;
      return {
        set({ at, spread = 5, go = [0, 0, 0], fall = 0, born = -1, life = 3, solid = 0.5, swirl = 0, fan = 0, size = [5, 20], tall = 1, glow = 0, colour = 0xffffff, share = 1 }) {
          tint.set(colour); map.needsUpdate = true;
          data.set([at[0], at[1], at[2], spread, go[0], go[1], go[2], fall, born, life, solid, fan ? -fan : swirl, size[0], size[1], tall, glow, tint.r, tint.g, tint.b, share], row);
        },
        off() { if (data[row + 19] > 0) { data[row + 19] = -1; map.needsUpdate = true; } },
      };
    },
    dispose() { g.dispose(); plane.dispose(); material.dispose(); map.dispose(); },
  };
}
