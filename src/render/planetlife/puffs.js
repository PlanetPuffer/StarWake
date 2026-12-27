// Dust, as soft puffs in one draw: sources, each with its share of the puffs. A puff's place is worked out in the shader from its
// source's numbers and the time, so a frame sets a few numbers a source and nothing else. A source may be a burst instead: water thrown up once, falling back.
import * as THREE from 'three';
import { letGo, slowNoise } from './living.js';

const EACH = 24, ROW = 4; // puffs a source; and how many fours of numbers it has
const VERTEX = /* glsl */ `
attribute vec4 aPuff; // its source, its turn in the round, and two numbers of its own
uniform highp sampler2D uSources; uniform float uLifeTime;
varying vec2 vUv, vLuck; varying vec4 vTint; varying float vUp;
#include <fog_pars_vertex>
vec4 told(int k) { return texelFetch(uSources, ivec2(k, int(aPuff.x + 0.5)), 0); }
float own(float n) { return fract(sin(n * 91.17) * 43758.5453); }
void main() {
  vec4 at = told(0), go = told(1), look = told(2), tint = told(3); // place, spread; way (a burst's: how fast it spreads, and rises), life; size from, to, a burst's weight and when it began; colour, how solid
  bool burst = look.z > 0.0;
  float life = go.w * (0.7 + 0.6 * aPuff.w), t = burst ? clamp((uLifeTime - look.w) / life, 0.0, 1.0) : uLifeTime / life + aPuff.y, age = burst ? t : fract(t), turn = burst ? look.w : floor(t);
  float a = own(aPuff.z * 7.0 + turn) * 6.2832, d = sqrt(own(aPuff.w * 5.0 + turn + 0.3)), mine = own(aPuff.z * 3.0 + turn * 1.7);
  vec3 out3 = vec3(cos(a) * d, 0.0, sin(a) * d), p = at.xyz + out3 * at.w + (burst ? out3 * go.x + vec3(0.0, go.y, 0.0) : go.xyz) * age * life * (0.55 + 0.9 * mine);
  if (burst) p.y = max(p.y - 0.5 * look.z * age * age * life * life, at.y);
  vec4 mvPosition = viewMatrix * vec4(p, 1.0);
  float solid = tint.a * smoothstep(0.0, 0.08, age) * (1.0 - smoothstep(0.35, 1.0, age)) * smoothstep(6.0, 60.0, length(mvPosition.xyz)); // never a wall of it before your eyes
  vUv = position.xy + 0.5; vLuck = aPuff.zw; vUp = position.y; vTint = vec4(tint.rgb, solid);
  mvPosition.xy += position.xy * mix(look.x, look.y, sqrt(age)) * (0.7 + 0.6 * mine);
  gl_Position = solid > 0.004 ? projectionMatrix * mvPosition : vec4(2.0, 2.0, 2.0, 1.0);
  #include <fog_vertex>
}`;
const FRAGMENT = /* glsl */ `
uniform sampler2D uSlow; uniform vec3 uLit, uDim; varying vec2 vUv, vLuck; varying vec4 vTint; varying float vUp;
#include <fog_pars_fragment>
void main() {
  float a = (0.35 + 0.65 * texture2D(uSlow, vUv * 0.22 + vLuck).g) * (1.0 - smoothstep(0.08, 0.5, length(vUv - 0.5))); // a lump of its own
  gl_FragColor = vec4(vTint.rgb * mix(uDim, uLit, clamp(0.5 + vUp * 1.1 + (a - 0.5) * 0.3, 0.0, 1.0)), a * vTint.a);
  if (gl_FragColor.a < 0.004) discard;
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

/** Dust of `colour` from up to `sources` places at once: it rises at `rise`, lasts `life` seconds and grows from `size[0]` to `size[1]`, in the light of the clouds (`shared`'s uLit and uDim). */
export function createPuffs(shared, sources, { colour, rise = 3, life = 2.4, size = [5, 17] }) {
  const g = new THREE.InstancedBufferGeometry(), plane = new THREE.PlaneGeometry(1, 1), data = new Float32Array(sources * ROW * 4), n = sources * EACH, a = new Float32Array(n * 4);
  const luck = (v) => { const s = Math.sin(v * 127.1) * 43758.5453; return s - Math.floor(s); };
  g.index = plane.index;
  g.setAttribute('position', plane.attributes.position);
  for (let i = 0; i < n; i++) a.set([Math.floor(i / EACH), (i % EACH) / EACH, luck(i + 1), luck(i + 0.37)], i * 4);
  g.setAttribute('aPuff', new THREE.InstancedBufferAttribute(a, 4));
  g.instanceCount = n;
  const map = new THREE.DataTexture(data, ROW, sources, THREE.RGBAFormat, THREE.FloatType);
  const tint = new THREE.Color(colour);
  for (let i = 0; i < sources; i++) data.set([0, 0, 0, 0, 0, rise, 0, life, ...size, 0, 0, tint.r, tint.g, tint.b, 0], i * ROW * 4);
  map.needsUpdate = true;
  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, fog: true,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uSources: { value: map }, uLifeTime: shared.uLifeTime, uSlow: { value: slowNoise() }, uLit: shared.uLit, uDim: shared.uDim },
  });
  const mesh = new THREE.Mesh(g, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1; // with all other smoke
  mesh.visible = false;
  return {
    mesh,
    /** Source `i` round (x, y, z), `spread` wide and as thick as `solid`; `off(i)`: none. */
    set(i, x, y, z, spread, solid) {
      const k = i * ROW * 4;
      data[k] = x; data[k + 1] = y; data[k + 2] = z; data[k + 3] = spread;
      data[k + 15] = solid;
      map.needsUpdate = true;
    },
    /** Source `i` thrown up once from (x, y, z), now: `spread` wide, going out at `fan` and up at `up`, falling by `fall`, gone in `life`. `off(i)` once it is. */
    burst(i, x, y, z, { spread, fan, up, fall, life: lasts, size: [from, to], solid }) {
      data.set([x, y, z, spread, fan, up, 0, lasts, from, to, fall, shared.uLifeTime.value], i * ROW * 4);
      data[(i + 1) * ROW * 4 - 1] = solid;
      map.needsUpdate = true;
    },
    off(i) { if (data[(i + 1) * ROW * 4 - 1] > 0) { data[(i + 1) * ROW * 4 - 1] = 0; map.needsUpdate = true; } },
    /** Drawn only while there is any. */
    show() {
      mesh.visible = false;
      for (let k = ROW * 4 - 1; k < data.length; k += ROW * 4) if (data[k] > 0) mesh.visible = true;
    },
    dispose() { g.dispose(); plane.dispose(); letGo(material); map.dispose(); },
  };
}
