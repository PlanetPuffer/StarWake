// The ground on top of the base's mountain, painted once on the GPU into one picture: wild grass in drifts, heather, bare
// stone, the worn landing grounds, the yard's laid ways, and the shade of all that stands there. And the mesh that wears it.
import * as THREE from 'three';
import { FILL, GATES, LANDINGS, LEVEL, LOTS, PADS, SPOTS, STRIP, WALL, brink, gateAt, topAt } from '../../gen/baseplan.js';
import { NOISE_GLSL } from '../glsl.js';
import { GRID, HALF as SHADED, LOOKS, REACH } from './shade.js';
import { KIND, TAU } from './soup.js';

/** Half the picture's side, in units: all of the plateau's top. */
export const HALF = 704;
const SIZE = 2560, BRINKS = 1024;
const f1 = (v) => v.toFixed(4), vec = (...v) => `vec${v.length}(${v.map(f1).join(', ')})`, rgb = (hex) => vec(...new THREE.Color(hex).toArray());
/** The laid ways as [x, z, u, v] from end to end: one round inside the wall, one from each gate, one along the strip's side. */
const RING = WALL.map(([x, z], i) => { const [u, v] = WALL[(i + 1) % WALL.length]; return [x * 0.905, z * 0.905, u * 0.905, v * 0.905]; });
const ROADS = GATES.flatMap((i) => { const [x, z] = gateAt(i); return [[x * 1.36, z * 1.36, x, z], [x, z, x * 0.9, z * 0.9]]; }).concat([[...gateAt(0), gateAt(0)[0], STRIP.z - 20], [gateAt(0)[0], STRIP.z - 20, -150, STRIP.z - 22]]);
/** Worn bare round what stands or may: [x, z, reach]. */
const WORN = [...LOTS.map((l) => [l.x, l.z, 32]), ...FILL.map((l) => [l.x, l.z, 20]), ...SPOTS.filter((s) => s.zone !== 'outside').map((s) => [s.x, s.z, s.r + 6]), ...PADS.map(([x, z]) => [x, z, 15])];
const list = (name, items) => `const vec4 ${name}[${items.length}] = vec4[](${items.map((v) => vec(...v, ...Array(4 - v.length).fill(0))).join(', ')});`;

/** The picture: `map`, and the pass that paints it (see base.js): its shader and what that reads, `top` the map of heights (shade.js). */
export function createGroundPicture(top) {
  const map = new THREE.WebGLRenderTarget(SIZE, SIZE, { depthBuffer: false, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 8 });
  const heights = new THREE.DataTexture(top, GRID, GRID, THREE.RedFormat, THREE.FloatType);
  const edge = new THREE.DataTexture(Float32Array.from({ length: BRINKS }, (_, i) => brink((i / BRINKS) * TAU)), BRINKS, 1, THREE.RedFormat, THREE.FloatType);
  heights.needsUpdate = edge.needsUpdate = true;
  const fragment = /* glsl */ `
    uniform highp sampler2D uTop, uEdge;
    ${NOISE_GLSL}
    ${list('ROADS', [...RING, ...ROADS])}
    ${list('WORN', WORN)}
    ${list('BARE', LANDINGS.map(({ x, z, r }) => [x, z, r]))}
    float f(vec2 p, float scale, int n) { return fbm(vec3(p.x / scale, 0.37, p.y / scale), n); }
    float topAt(vec2 p) { return texelFetch(uTop, clamp(ivec2((p + ${f1(SHADED)}) / ${f1((2 * SHADED) / GRID)}), ivec2(0), ivec2(${GRID - 1})), 0).r; }
    float brinkAt(float a) { float k = fract(a / ${f1(TAU)}) * ${BRINKS}.0; int i = int(k); return mix(texelFetch(uEdge, ivec2(i, 0), 0).r, texelFetch(uEdge, ivec2((i + 1) % ${BRINKS}, 0), 0).r, fract(k)); }
    /** How far p is from a way, and how far along it. */
    vec2 off(vec2 p, vec4 r) { vec2 d = r.zw - r.xy; float l = length(d), t = clamp(dot(p - r.xy, d) / (l * l), 0.0, 1.0); return vec2(length(p - r.xy - d * t), t * l); }
    float open(vec3 p) {
      float sum = 0.0;
      for (int i = 0; i < ${LOOKS}; i++) { float a = float(i) * ${f1(TAU / LOOKS)}, rise = 0.0; vec2 d = vec2(cos(a), sin(a)); ${REACH.map((r) => `rise = max(rise, (topAt(p.xz + d * ${f1(r)}) - p.y) / ${f1(r)});`).join(' ')} sum += 1.0 - rise / sqrt(1.0 + rise * rise); }
      return sum / ${LOOKS}.0;
    }
    void main() {
      vec2 p = (vAt - 0.5) * ${f1(2 * HALF)}; float d = length(p);
      float drift = f(vec2(p.x * 0.8 + p.y * 0.6, (p.y * 0.8 - p.x * 0.6) * 0.35), 60.0, 4), broad = f(p + vec2(900.0, 0.0), 130.0, 3), fleck = f(p + vec2(0.0, 700.0), 26.0, 3), rim = brinkAt(atan(p.y, p.x));
      float wear = min(1.0, smoothstep(rim - 34.0, rim - 4.0, d) * smoothstep(-0.1, 0.35, fleck) + 0.9 * smoothstep(0.3, 0.42, fleck + 0.25 * broad)), bare = 0.0;
      for (int i = 0; i < ${LANDINGS.length}; i++) bare = max(bare, 1.0 - smoothstep(BARE[i].z - 14.0, BARE[i].z + 12.0, length(p - BARE[i].xy) + 30.0 * fleck));
      // The paints are mixed as the eye sees them, not as light adds.
      vec3 c = mix(sqrt(${rgb(0x566b30)}), sqrt(${rgb(0x7f8f4c)}), smoothstep(-0.35, 0.3, drift));
      c = mix(c, sqrt(${rgb(0xb9ac68)}), 0.8 * smoothstep(0.12, 0.5, broad + 0.4 * drift));
      c = mix(c, sqrt(${rgb(0xa06a7c)}), 0.8 * smoothstep(0.2, 0.36, f(p - vec2(400.0, 0.0), 55.0, 4)));
      c = mix(c, sqrt(${rgb(0xe0d3c2)}), wear);
      c = mix(c, sqrt(${rgb(0xc9b9a6)}) * (0.96 + 0.16 * drift), 0.86 * bare);
      float laid = 0.0, way = 0.0, slab = 0.0, joint = 0.0;
      for (int i = 0; i < ${WORN.length}; i++) laid = max(laid, 1.0 - smoothstep(WORN[i].z - 1.5, WORN[i].z + 1.5, length(p - WORN[i].xy)));
      for (int i = 0; i < ${RING.length}; i++) laid = max(laid, 1.0 - smoothstep(12.0, 15.0, off(p, ROADS[i] / 0.905).x));
      for (int i = 0; i < ${RING.length + ROADS.length}; i++) { vec2 o = off(p, ROADS[i]); way = max(way, 1.0 - smoothstep(5.2, 5.8, o.x)); float in_ = 1.0 - smoothstep(4.2, 4.8, o.x); if (in_ > slab) { slab = in_; joint = 1.0 - smoothstep(0.3, 0.6, abs(fract(o.y / 6.8) * 6.8 - 0.6)); } }
      c = mix(c, sqrt(${rgb(0xd6c7b4)}), 0.6 * laid);
      c = mix(c, sqrt(${rgb(0xa89a8b)}), way);
      c = mix(c, mix(sqrt(${rgb(0xcdbfad)}), sqrt(${rgb(0xbfb09f)}), joint), slab);
      if (d < ${f1(SHADED - 16)}) c *= 1.0 - 0.686 * (1.0 - open(vec3(p.x, ${f1(LEVEL + 0.5)}, p.y)));
      gl_FragColor = vec4(c, 1.0);
    }`;
  return { map, fragment, uniforms: { uTop: { value: heights }, uEdge: { value: edge } }, heights, edge };
}

/** The plateau's top as a mesh for skinMaterial: finer only where the strip is cut into it, and somewhat where it reaches far out. */
export function groundShape() {
  const N = 200, M = 34, near = (a) => a > 0.55 && a < 2.62, turns = [0];
  while (turns.at(-1) < TAU - 1e-6) { const a = turns.at(-1); turns.push(Math.min(TAU, a + (near(a) ? 0.5 : 0.8) * (TAU / N))); }
  const steps = Array.from({ length: M + 1 }, (_, j) => (j < 4 ? j * 0.11 : 0.44 + (0.56 * (j - 4)) / (M - 4))), pos = [], index = [], n = M + 1;
  for (const a of turns) { const out = brink(a); for (const k of steps) { const x = Math.cos(a) * k * out, z = Math.sin(a) * k * out; pos.push(x, topAt(x, z), z); } }
  for (let i = 0; i < turns.length - 1; i++) for (let j = 0; j < M; j++) { const v = i * n + j; index.push(v, v + 1, v + n, v + 1, v + n + 1, v + n); }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)), count = pos.length / 3, ink = new Uint16Array(count * 4).fill(65535);
  g.setIndex(index);
  g.computeVertexNormals();
  for (let i = 0; i < count; i++) ink[i * 4 + 3] = ((KIND.earth + 0.98) / 16) * 65535;
  return g.setAttribute('ink', new THREE.BufferAttribute(ink, 4, true)).setAttribute('metre', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
}
