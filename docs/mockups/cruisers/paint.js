// How a cruiser of this mockup is painted: one material for a whole hull, whatever its side. Each corner carries its own
// colour, its finish and how open it is to the sky; the ship kit's panel lines and worn edges lie over a navy's plate, and
// the same shader chars it where it is hurt and tears it where it has broken. Lengths here are the world's.
import * as THREE from 'three';
import { SLOTS } from '../../../src/gen/shipkit/kit.js';

export const WOUNDS = 8;
/** Each paint's roughness, metalness, how strongly the panel lines show on it, and how easily its edges wear (as render/kitship.js). */
const FINISH = { body: [0.62, 0.08, 1, 1], accent: [0.55, 0.1, 1, 1], patch: [0.66, 0.1, 1, 1], dark: [0.55, 0.45, 0.7, 0.7], metal: [0.45, 0.55, 0.5, 0.4], glass: [0.12, 0.2, 0, 0], soot: [0.9, 0, 0, 0], fire: [1, 0, 0, 0], lamp: [1, 0, 0, 0], flesh: [0.6, 0.1, 0.5, 0.4], vein: [1, 0, 0, 0] };
/** What burns of itself: an engine's or a gun's fire, a lamp, a window (the kit's `vein`). */
const GLOW = { fire: 1, lamp: 2, vein: 3, glass: -1 };

/** Bake kit geometry `g` (its triangles' paints by number) in `paints`, `scale` world units to one of the kit's. */
export function bake(g, paints, scale) {
  const n = g.attributes.position.count, slot = g.attributes.slot, color = new Float32Array(3 * n), finish = new Float32Array(4 * n), glow = new Float32Array(n), out = new THREE.BufferGeometry();
  for (let i = 0; i < n; i++) {
    const s = SLOTS[slot.getX(i)];
    paints[s].toArray(color, 3 * i);
    finish.set(FINISH[s], 4 * i);
    glow[i] = GLOW[s] ?? 0;
  }
  out.setAttribute('position', new THREE.BufferAttribute(g.attributes.position.array.map((v) => v * scale), 3));
  for (const k of ['normal', 'uv', 'lit']) out.setAttribute(k, g.attributes[k]);
  out.setAttribute('edge', new THREE.BufferAttribute(g.attributes.edge.array.map((v) => v * scale), 3));
  out.setAttribute('color', new THREE.BufferAttribute(color, 3));
  out.setAttribute('finish', new THREE.BufferAttribute(finish, 4));
  out.setAttribute('glow', new THREE.BufferAttribute(glow, 1));
  return out;
}

/** Clean panels, a hair apart in tone, split again and again (render/kitship.js panelMap, which is the game's). */
let panels = null;
export function panelMap() {
  if (panels) return panels;
  const size = 1024, c = document.createElement('canvas'), x = c.getContext('2d');
  c.width = c.height = size;
  let seed = 17;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, range = (a, b) => a + (b - a) * rnd();
  const line = (a) => { x.strokeStyle = `rgba(30,34,42,${a})`; };
  const cut = (l, t, w, h, depth) => {
    if (depth > 0 && (w > 190 || h > 260)) {
      const down = h > w * range(1, 2.4), k = Math.round((range(0.36, 0.64) * (down ? h : w)) / 8) * 8;
      if (down) { cut(l, t, w, k, depth - 1); cut(l, t + k, w, h - k, depth - 1); } else { cut(l, t, k, h, depth - 1); cut(l + k, t, w - k, h, depth - 1); }
      return;
    }
    const tone = Math.round(range(206, 252));
    x.fillStyle = `rgb(${tone},${tone},${tone})`;
    x.fillRect(l, t, w, h);
    line(0.55); x.lineWidth = 2.4; x.strokeRect(l, t, w, h);
    if (w > 60 && h > 60 && rnd() < 0.5) { x.fillStyle = 'rgba(30,34,42,0.4)'; for (let k = 10; k < w - 8; k += 16) x.fillRect(l + k, t + 7, 4, 4); }
    if (w > 70 && h > 70 && rnd() < 0.4) { line(0.45); x.lineWidth = 2; x.strokeRect(l + w * 0.25, t + h * 0.3, w * 0.4, h * 0.3); }
  };
  cut(0, 0, size, size, 9);
  panels = new THREE.CanvasTexture(c);
  panels.wrapS = panels.wrapT = THREE.RepeatWrapping;
  panels.repeat.set(0.3, 0.3);
  panels.anisotropy = 8;
  panels.colorSpace = THREE.SRGBColorSpace;
  return panels;
}

const VERTEX = `
attribute vec4 finish; attribute vec3 edge; attribute float lit, glow;
varying vec4 vFinish; varying vec3 vEdge, vAt; varying float vLit, vGlow;
void main() { vFinish = finish; vEdge = edge; vAt = position; vLit = lit; vGlow = glow;`;
const FRAGMENT = `
uniform float uFill, uFire, uLamp, uWindow, uTime, uDead; uniform vec3 uRim; uniform vec4 uWound[${WOUNDS}]; uniform vec4 uKeep;
varying vec4 vFinish; varying vec3 vEdge, vAt; varying float vLit, vGlow;
float hash3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise3(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z); }
void main() {
  // Broken: only what stands between uKeep's two torn edges (z) is of this piece.
  float ragged = (noise3(vAt * 0.09) - 0.5) * 26.0 + (floor(noise3(vAt * vec3(0.3, 0.3, 0.05)) * 5.0) - 2.0) * 1.8;
  float tear = min(vAt.z + ragged - uKeep.x, uKeep.y - vAt.z - ragged);
  if (tear < 0.0) discard;`;

function patch(shader) {
  Object.assign(shader.uniforms, this.userData.u);
  shader.vertexShader = shader.vertexShader.replace('void main() {', VERTEX);
  shader.fragmentShader = shader.fragmentShader.replace('void main() {', FRAGMENT)
    .replace('#include <map_fragment>', 'vec3 panel = texture2D(map, vMapUv).rgb;')
    .replace('#include <color_fragment>', `
      vec3 paint = vColor * mix(vec3(1.0), panel, vFinish.z);
      paint *= 1.0 - 0.16 * smoothstep(0.35, 0.8, noise3(vAt * vec3(0.05, 0.05, 0.012))) * vFinish.w; // long streaks of wear, run aft
      float worn = min(vEdge.x, min(vEdge.y, vEdge.z)), rub = noise3(vAt * 0.5) * 0.6 + noise3(vAt * 1.7) * 0.4;
      worn = vFinish.w * (1.0 - smoothstep(0.03, 0.08 + 0.4 * smoothstep(0.45, 0.78, rub), worn));
      float pale = dot(vColor, vec3(0.3, 0.6, 0.1));
      paint = mix(paint, mix(vColor * 1.6 + 0.05, vColor * 0.5 + 0.02, smoothstep(0.35, 0.6, pale)), worn * 0.75);
      float bare = 0.0, ember = 0.0, burnt = 0.0, torn = 0.0;
      if (vGlow < 0.5) {
        float rough = noise3(vAt * 0.16) * 0.6 + noise3(vAt * 0.55) * 0.4, near = 1e3;
        for (int i = 0; i < ${WOUNDS}; i++) if (uWound[i].w > 0.0) near = min(near, distance(vAt, uWound[i].xyz) - uWound[i].w);
        near += (rough - 0.5) * 16.0;
        burnt = max(1.0 - smoothstep(-2.0, 14.0, near), 1.0 - smoothstep(0.0, 26.0, tear + (rough - 0.5) * 20.0));
        bare = 1.0 - smoothstep(-5.0, -4.0, near);
        torn = 1.0 - smoothstep(0.0, 1.5, tear);
        paint = mix(paint, vec3(0.016, 0.014, 0.013), 0.9 * burnt);
        vec3 rib = abs(fract(vAt * vec3(0.12, 0.12, 0.09)) - 0.5);
        float frame = smoothstep(0.38, 0.41, max(rib.y, rib.z));
        paint = mix(paint, mix(vec3(0.006), vec3(0.13, 0.12, 0.115), frame), bare);
        ember = max((1.0 - smoothstep(0.0, 1.1, abs(near + 4.4))) * smoothstep(0.52, 0.78, noise3(vAt * 0.4)), torn * smoothstep(0.5, 0.8, noise3(vAt * 0.35 + 3.0)));
        ember += 0.35 * bare * (1.0 - frame) * smoothstep(0.55, 0.8, noise3(vAt * 0.12 + vec3(0.0, 0.0, uTime * 0.3)));
      }
      if (!gl_FrontFacing && uKeep.x > -900.0 || !gl_FrontFacing && uKeep.y < 900.0) paint = vec3(0.02, 0.018, 0.017) * (0.5 + noise3(vAt * 0.2));
      paint = mix(paint, vec3(dot(paint, vec3(0.3, 0.6, 0.1))) * 0.55, uDead);
      diffuseColor.rgb = vGlow > 0.5 ? vec3(0.0) : paint;`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(vFinish.x, 0.95, burnt);')
    .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mix(vFinish.y, 0.6, worn * (1.0 - burnt));')
    .replace('#include <emissivemap_fragment>', `
      float facing = saturate(dot(normal, normalize(vViewPosition)));
      totalEmissiveRadiance += vec3(1.05, 0.27, 0.035) * ember * (0.75 + 0.25 * sin(uTime * 3.0 + vAt.x * 0.2));
      if (vGlow > 2.5) totalEmissiveRadiance += vColor * uWindow;
      else if (vGlow > 1.5) totalEmissiveRadiance += vColor * uLamp;
      else if (vGlow > 0.5) totalEmissiveRadiance += mix(vColor, vec3(1.0), 0.5 * vLit * vLit) * (0.04 + 0.96 * vLit * vLit) * uFire;
      else if (vGlow < -0.5) {
        vec3 back = inverseTransformDirection(reflect(-normalize(vViewPosition), normal), viewMatrix);
        totalEmissiveRadiance += mix(vec3(0.01, 0.016, 0.026), vec3(0.12, 0.2, 0.27), smoothstep(-0.1, 0.75, back.y)) * (0.4 + 0.8 * pow(max(0.0, 1.0 - facing), 2.0));
      } else totalEmissiveRadiance += paint * uFill * vLit * (0.4 + 0.6 * facing) + uRim * pow(max(0.0, 1.0 - facing), 2.5) * (1.0 - burnt);`)
    .replace('#include <aomap_fragment>', 'if (vGlow < 0.5) { reflectedLight.indirectDiffuse *= vLit; reflectedLight.directDiffuse *= 0.3 + 0.7 * vLit; reflectedLight.directSpecular *= vLit; reflectedLight.indirectSpecular *= vLit; }');
}

/** The material: `fill` the share of its own paint it gives off, `rim` the light along its edge. Its dials are `userData.u`. */
export function cruiserMaterial({ fill = 0.14, rim = 0x10141a, window = 1 } = {}) {
  const m = new THREE.MeshStandardMaterial({ map: panelMap(), vertexColors: true, side: THREE.DoubleSide });
  m.userData.u = {
    uFill: { value: fill }, uFire: { value: 1.3 }, uLamp: { value: 1.6 }, uWindow: { value: window }, uTime: { value: 0 }, uDead: { value: 0 },
    uRim: { value: new THREE.Color(rim) }, uWound: { value: Array.from({ length: WOUNDS }, () => new THREE.Vector4()) }, uKeep: { value: new THREE.Vector4(-1e3, 1e3, 0, 0) },
  };
  m.onBeforeCompile = patch;
  m.customProgramCacheKey = () => 'cruiser';
  return m;
}

/** How open each corner is to what is round it (1 open, less in a corner), from the triangles `p` themselves on a coarse grid (as the ship kit's `corners`). */
export function openness(p, normals) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (let i = 0; i < p.length; i++) { lo[i % 3] = Math.min(lo[i % 3], p[i]); hi[i % 3] = Math.max(hi[i % 3], p[i]); }
  const cell = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 110, N = [0, 1, 2].map((c) => Math.ceil((hi[c] - lo[c]) / cell) + 4), grid = new Uint8Array(N[0] * N[1] * N[2]);
  const id = (x, y, z) => { const a = Math.floor((x - lo[0]) / cell) + 2, b = Math.floor((y - lo[1]) / cell) + 2, c = Math.floor((z - lo[2]) / cell) + 2; return a < 0 || b < 0 || c < 0 || a >= N[0] || b >= N[1] || c >= N[2] ? -1 : (a * N[1] + b) * N[2] + c; };
  for (let t = 0; t < p.length; t += 9) {
    const side = (a) => Math.hypot(p[t + a] - p[t], p[t + a + 1] - p[t + 1], p[t + a + 2] - p[t + 2]), m = Math.max(1, Math.ceil(Math.max(side(3), side(6)) / cell / 0.8));
    for (let i = 0; i <= m; i++) for (let j = 0; j <= m - i; j++) { const a = i / m, b = j / m, c = 1 - a - b, k = id(p[t] * c + p[t + 3] * a + p[t + 6] * b, p[t + 1] * c + p[t + 4] * a + p[t + 7] * b, p[t + 2] * c + p[t + 5] * a + p[t + 8] * b); if (k >= 0) grid[k] = 1; }
  }
  const ways = Array.from({ length: 22 }, (_, i) => { const y = 1 - (2 * (i + 0.5)) / 22, a = i * 2.39996, s = Math.sqrt(1 - y * y); return [Math.cos(a) * s, y, Math.sin(a) * s]; }), out = new Float32Array(p.length / 3);
  for (let i = 0; i < p.length; i += 3) {
    let shut = 0, sum = 0;
    for (const d of ways) {
      const k = d[0] * normals[i] + d[1] * normals[i + 1] + d[2] * normals[i + 2];
      if (k < 0.15) continue;
      sum += k;
      for (let s = 1; s <= 7; s++) {
        const f = cell * (1 + s * 1.15), g = id(p[i] + normals[i] * cell * 1.6 + d[0] * f, p[i + 1] + normals[i + 1] * cell * 1.6 + d[1] * f, p[i + 2] + normals[i + 2] * cell * 1.6 + d[2] * f);
        if (g >= 0 && grid[g]) { shut += k * (1 - (s - 1) / 9); break; }
      }
    }
    out[i / 3] = sum ? 1 - 0.75 * (shut / sum) : 1;
  }
  return out;
}

/** Hive kit pieces `list` (painted, indexed) as this material reads them; `glow` 3 for its lights, else 0. */
export function bakeLoose(list, { glow = 0, finish = [0.6, 0.12, 0.55, 0.5] } = {}) {
  const flat = list.map((g) => g.toNonIndexed()), n = flat.reduce((s, g) => s + g.attributes.position.count, 0), out = new THREE.BufferGeometry();
  const make = (name, size) => { const a = new Float32Array(n * size); out.setAttribute(name, new THREE.BufferAttribute(a, size)); return a; };
  const position = make('position', 3), normal = make('normal', 3), color = make('color', 3), uv = make('uv', 2), fin = make('finish', 4), burn = make('glow', 1).fill(glow), edge = make('edge', 3).fill(99);
  let v = 0;
  for (const g of flat) { position.set(g.attributes.position.array, 3 * v); normal.set(g.attributes.normal.array, 3 * v); color.set(g.attributes.color.array, 3 * v); v += g.attributes.position.count; }
  for (let i = 0; i < n; i++) { fin.set(finish, 4 * i); uv[2 * i] = (position[3 * i] + position[3 * i + 1]) * 0.07; uv[2 * i + 1] = position[3 * i + 2] * 0.07; }
  void burn; void edge;
  out.setAttribute('lit', new THREE.BufferAttribute(glow ? new Float32Array(n).fill(1) : openness(position, normal), 1));
  return out;
}
