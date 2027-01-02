// A forest world's trees (gen/woods.js), all of them one draw of one shape: three open cones and a trunk, 41 triangles, which each tree's own
// numbers make a fir, a broad crown or an old bare trunk. They are kept in squares that wrap round the camera and are planted as they come into
// reach, deep in the haze, where a tree is of no size yet and grows as you near it: nothing ever stands up out of the ground before you. Two
// layers: the first out to where the haze closes, the second nearer, so that the wood thins the further off it is. Low has the first alone.
import * as THREE from 'three';
import { radialFog } from '../fog.js';
import { FILL_GLSL, RELIEF } from '../relief.js';
import { GOLD, LAYERS, OLD, SQUARE as CELL } from '../../gen/woods.js';

const A_FRAME = 14;  // squares of a layer planted in a frame at most: a ship at full Boost crosses fewer
const SIDES = 7, NUMBERS = 8;

/** The one shape, its height 1: `position` a fir's, `broad` and `bare` the same corners in the other two, `tone` how light each is. */
export function treeShape() {
  const fir = [], broad = [], bare = [], tone = [];
  const at = (k, r, y, turn = 0) => { const a = ((k + turn) / SIDES) * Math.PI * 2; return [Math.cos(a) * r, y, Math.sin(a) * r]; };
  const odd = (k, n) => (((k % SIDES) * 37 + n * 17) % 11) / 11 - 0.5; // each corner's own unevenness
  // A cone's two rings in each shape, [its foot's radius, height, its top's radius, height], and how light foot and top are.
  const cones = [
    { fir: [0.26, 0.1, 0.09, 0.44], broad: [0.13, 0.16, 0.33, 0.42], bare: [0.034, 0, 0.026, 0.42], tone: [0.5, 1.0, 0.36, 0.72] },
    { fir: [0.19, 0.36, 0.06, 0.72], broad: [0.33, 0.42, 0.27, 0.74], bare: [0.13, 0.38, 0.018, 0.5], tone: [0.62, 1.14, 0.72, 1.08] },
    { fir: [0.125, 0.64, 0, 1], broad: [0.27, 0.74, 0, 1], bare: [0.022, 0.42, 0, 1], tone: [0.76, 1.3, 1.08, 1.3] },
  ];
  cones.forEach((c, n) => {
    const ring = (of, k, top) => {
      const [r0, y0, r1, y1] = c[of], j = k % SIDES, u = odd(j, n + (of === 'broad' && !top ? 0 : 1) * 3);
      if (of === 'fir') return top ? at(k, r1, y1, 0.5 * n) : at(k, r0 * (j % 2 ? 0.86 : 1.06), y0 + (j % 2 ? 0.035 : -0.02), 0.5 * n); // its skirt hangs in points
      if (of === 'broad') { const m = n + (top ? 1 : 0), v = odd(j, m * 5); return top && r1 === 0 ? [0.03, y1, 0] : at(k, (top ? r1 : r0) * ((j + m) % 2 ? 0.76 : 1.14) * (1 + 0.2 * v), (top ? y1 : y0) + ((j + m) % 2 ? 0.05 : -0.05) + 0.08 * odd(j, m * 3 + 1), 0.5 * m); } // in bulges, no two rings over each other
      if (n === 1) return top ? at(k, r1, y1) : at(k, j % 3 === 0 ? r0 : 0.01, y0 + 0.1 * u); // three dead limbs
      return at(k, top ? r1 : r0, top ? y1 : y0);
    };
    for (let k = 0; k < SIDES; k++) {
      const quad = [[k, 0], [k, 1], [k + 1, 0], [k + 1, 0], [k, 1], [k + 1, 1]].slice(0, n === 2 ? 3 : 6);
      for (const [i, top] of quad) {
        fir.push(...ring('fir', i, top)); broad.push(...ring('broad', i, top)); bare.push(...ring('bare', i, top));
        tone.push(c.tone[top], c.tone[2 + top]);
      }
    }
  });
  for (let k = 0; k < 3; k++) for (const [i, top] of [[k, 0], [k, 1], [k + 1, 0], [k + 1, 0], [k, 1], [k + 1, 1]]) { // the trunk
    const a = (i / 3) * Math.PI * 2, p = [Math.cos(a) * 0.028, top ? 0.2 : -0.06, Math.sin(a) * 0.028];
    fir.push(...p); broad.push(...p); bare.push(...p.map((v) => v * 0.9)); tone.push(-1, -1);
  }
  // Each corner once, however many faces meet in it: the shader's work is by corner.
  const seen = new Map(), index = [], kept = { position: [], broad: [], bare: [], tone: [] };
  for (let i = 0; i < fir.length / 3; i++) {
    const own = { position: fir.slice(3 * i, 3 * i + 3), broad: broad.slice(3 * i, 3 * i + 3), bare: bare.slice(3 * i, 3 * i + 3), tone: tone.slice(2 * i, 2 * i + 2) }, key = JSON.stringify(own);
    if (!seen.has(key)) { seen.set(key, seen.size); for (const name of Object.keys(kept)) kept[name].push(...own[name]); }
    index.push(seen.get(key));
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setIndex(index);
  for (const name of Object.keys(kept)) g.setAttribute(name, new THREE.Float32BufferAttribute(kept[name], name === 'tone' ? 2 : 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(kept.position.length), 3)); // (its faces' own are taken in the shader)
  return g;
}

const PARS = /* glsl */ `
const float OLD = ${OLD.toFixed(2)}, GOLD = ${GOLD.toFixed(2)};
attribute vec3 broad, bare;
attribute vec2 tone;
attribute vec4 stands, own; // where its foot is and how high it stands; its kind, turn, tint and how far off it is seen
uniform float uTime;
uniform vec4 uWind; // the wind's way, how strong
varying vec3 vLeaf;
varying float vBark;
`;
const PLACED = /* glsl */ `
vec3 transformed = own.x < 0.5 ? position : own.x < 1.5 ? broad : bare;
{
  float c = cos(own.y), s = sin(own.y), far = distance(stands.xz, cameraPosition.xz), size = stands.w * (1.0 - smoothstep(0.8 * own.w, own.w, far));
  vLeaf = transformed * stands.w * (own.x < 0.5 ? vec3(1.0, 2.2, 1.0) : vec3(1.0));
  transformed = vec3(c * transformed.x - s * transformed.z, transformed.y, s * transformed.x + c * transformed.z) * size;
  float up = transformed.y * transformed.y / 30.0, gust = sin(uTime * 0.9 - dot(stands.xz, uWind.xy) * 0.012) * 0.5 + 0.5;
  transformed.xz += uWind.xy * uWind.z * up * (0.25 + 0.75 * gust + 0.2 * sin(uTime * 2.3 + own.y * 40.0));
  transformed += stands.xyz;
}`;
const COLOURED = /* glsl */ `
{
  float t = own.z, light = own.x < 0.5 ? tone.x : tone.y;
  // Dark in an old stand, light in a young one, golden from GOLD on.
  vec3 green = own.x < 0.5 ? mix(mix(vec3(0.016, 0.056, 0.034), vec3(0.03, 0.088, 0.03), smoothstep(0.0, OLD, t)), vec3(0.1, 0.19, 0.04), smoothstep(OLD, GOLD - 0.1, t))
    : mix(mix(vec3(0.05, 0.11, 0.024), vec3(0.085, 0.145, 0.026), smoothstep(0.0, OLD, t)), vec3(0.2, 0.25, 0.045), smoothstep(OLD, GOLD - 0.1, t));
  if (t >= GOLD) green = mix(vec3(0.33, 0.25, 0.034), vec3(0.36, 0.165, 0.024), (t - GOLD) / (1.0 - GOLD));
  vec3 bark = own.x < 0.5 ? vec3(0.075, 0.05, 0.035) : own.x < 1.5 ? vec3(0.13, 0.11, 0.09) : mix(vec3(0.34, 0.32, 0.29), vec3(0.2, 0.16, 0.125), t);
  vBark = tone.x < 0.0 || own.x > 1.5 ? 1.0 : 0.0;
  vColor = vBark > 0.5 ? bark : green * light;
}`;

// Clumps of leaf and needle over the plain faces, light on dark; lost to its middle tone before a pixel covers a clump.
const LEAVES = /* glsl */ `varying vec3 vLeaf; varying float vBark;
float lhash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float clump(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); vec2 e = vec2(0.0, 1.0);
	return mix(mix(mix(lhash(i), lhash(i + e.yxx), f.x), mix(lhash(i + e.xyx), lhash(i + e.yyx), f.x), f.y), mix(mix(lhash(i + e.xxy), lhash(i + e.yxy), f.x), mix(lhash(i + e.xyy), lhash(i + e.yyy), f.x), f.y), f.z); }
float leaves() {
	vec3 w = fwidth(vLeaf); float fine = 1.0 - smoothstep(0.35, 1.3, max(w.x, max(w.y, w.z)));
	if (fine <= 0.0 || vBark > 0.5) return 1.0;
	float a = clump(vLeaf * 1.15 + 40.0), b = clump(vLeaf * 3.1 + 90.0);
	return 1.0 + fine * (0.72 * smoothstep(0.25, 0.8, 0.45 * a + 0.55 * b) - 0.36);
}
`;

/** The trees' own look, in the ground's light. */
function treeMaterial(fill, uniforms) {
  const material = radialFog(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })), fogged = material.onBeforeCompile;
  material.onBeforeCompile = (shader) => {
    fogged(shader);
    Object.assign(shader.uniforms, uniforms, { uFill: { value: fill } });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${PARS}`).replace('#include <begin_vertex>', PLACED).replace('#include <color_vertex>', COLOURED);
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', `uniform float uFill;\n${LEAVES}${FILL_GLSL}\nvoid main() {`)
      .replace('#include <color_fragment>', '#include <color_fragment>\n\tdiffuseColor.rgb *= leaves();')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += skyFill(diffuseColor.rgb, uFill);');
  };
  material.customProgramCacheKey = () => 'forest trees';
  return material;
}

/**
 * The trees of `woods` (gen/woods.js) on `biome`'s ground, under a wind along `wind`. `mesh`; `material`, for the shade and the life of the ground to be laid on
 * before its first use; `update(eye, time, quality, { limit, settled })` each frame; `near(x, z, visit)`: every tree in the squares round (x, z), as (x, y, z, height, kind, tint); `tops`.
 */
export function createWood(woods, biome, wind) {
  const time = { value: 0 }, geometry = treeShape();
  const material = treeMaterial(RELIEF[biome].fill, { uTime: time, uWind: { value: new THREE.Vector4(Math.cos(wind), Math.sin(wind), 0.045, 0) } });
  const layers = LAYERS.map((l, id) => {
    const side = 2 * Math.ceil(l.seen[1] / CELL) + 1, cells = side * side;
    const half = (side - 1) / 2, outward = Array.from({ length: cells }, (_, k) => [(k % side) - half, Math.floor(k / side) - half]).filter((a) => Math.hypot(...a) * CELL < l.seen[1] + 2 * CELL).sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
    return { ...l, id, side, outward, i: new Int32Array(cells).fill(1 << 30), j: new Int32Array(cells), held: new Uint8Array(cells), trees: new Float32Array(cells * l.tries * NUMBERS), lie: 0 };
  });
  const most = layers.reduce((n, l) => n + l.held.length * l.tries, 0), data = new THREE.InstancedInterleavedBuffer(new Float32Array(most * NUMBERS), NUMBERS, 1);
  data.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('stands', new THREE.InterleavedBufferAttribute(data, 4, 0));
  geometry.setAttribute('own', new THREE.InterleavedBufferAttribute(data, 4, 4));
  const mesh = new THREE.Mesh(geometry, material), found = [];
  mesh.name = 'wood';
  mesh.frustumCulled = false; // it stands all round you
  mesh.renderOrder = -0.5;    // after the sky and before the ground, which costs more to draw and which it hides
  const slotOf = (l, i, j) => (((j % l.side) + l.side) % l.side) * l.side + (((i % l.side) + l.side) % l.side);

  function plant(l, i, j, slot) {
    found.length = 0;
    woods.trees(l.id, i, j, CELL, l.tries, found);
    found.forEach(([x, y, z, h, kind, turn, tint, luck], k) => l.trees.set([x, y, z, h, kind, turn * Math.PI * 2, tint, l.seen[0] + (l.seen[1] - l.seen[0]) * luck], (slot * l.tries + k) * NUMBERS));
    l.i[slot] = i; l.j[slot] = j; l.held[slot] = found.length;
  }
  /** All that stands, for the GPU, the nearest squares first: what a tree hides is then not drawn. */
  function gather(ci, cj) {
    let n = 0;
    for (const l of shown) {
      const from = n;
      for (const [a, b] of l.outward) {
        const slot = slotOf(l, ci + a, cj + b), first = slot * l.tries * NUMBERS, many = l.held[slot] * NUMBERS;
        for (let k = 0; k < many; k++) data.array[n * NUMBERS + k] = l.trees[first + k];
        n += l.held[slot];
      }
      l.lie = n - from;
    }
    data.clearUpdateRanges();
    data.addUpdateRange(0, Math.max(1, n) * NUMBERS);
    data.needsUpdate = true;
  }
  let known = 0, shown = layers; // (Low has the first alone)
  /** The wood gives way to `settled` ([{ x, z, r, glade? }], see planetlife/index.js), which grows: those near where you land are known before it is planted, the rest found far off in the haze. */
  function giveWay(settled) {
    for (; known < settled.length; known++) {
      const { x, z, r, glade = r } = settled[known];
      woods.keepOff({ x, z, r: glade });
      for (const l of layers) for (let j = Math.floor((z - glade) / CELL) - 1; j <= Math.floor((z + glade) / CELL) + 1; j++) for (let i = Math.floor((x - glade) / CELL) - 1; i <= Math.floor((x + glade) / CELL) + 1; i++) { const slot = slotOf(l, i, j); if (l.i[slot] === i && l.j[slot] === j) { l.i[slot] = 1 << 30; l.at = null; } }
    }
  }
  return {
    mesh, material,
    get standing() { return layers.map((l) => l.lie); },
    update(eye, now, quality, { limit = A_FRAME, settled = [] } = {}) {
      giveWay(settled);
      time.value = now;
      const ci = Math.floor(eye.x / CELL), cj = Math.floor(eye.z / CELL);
      let any = shown.length !== (quality === 'low' ? 1 : 2);
      if (any) shown = quality === 'low' ? layers.slice(0, 1) : layers;
      for (const l of shown) {
        if (l.at === ci * 65536 + cj) continue;
        let done = 0;
        for (const [a, b] of l.outward) {
          if (done >= limit) break;
          const i = ci + a, j = cj + b, slot = slotOf(l, i, j);
          if (l.i[slot] === i && l.j[slot] === j) continue;
          plant(l, i, j, slot);
          done++;
        }
        if (done < limit) l.at = ci * 65536 + cj; // all planted, until the camera is over the next square
        any ||= done > 0;
      }
      if (any) gather(ci, cj);
      geometry.instanceCount = shown.reduce((sum, l) => sum + l.lie, 0);
      return any;
    },
    near(x, z, visit) {
      const ci = Math.floor(x / CELL), cj = Math.floor(z / CELL);
      for (const l of shown) for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) {
        const slot = slotOf(l, i, j);
        if (l.i[slot] !== i || l.j[slot] !== j) continue;
        for (let k = 0; k < l.held[slot]; k++) { const o = (slot * l.tries + k) * NUMBERS, t = l.trees; visit(t[o], t[o + 1], t[o + 2], t[o + 3], t[o + 4], t[o + 6]); }
      }
    },
    /** The tops of the trees within `far` of (x, z) that a bird can sit on, of those planted, [x, y, z] each, the nearest first. */
    tops(x, z, far) {
      const out = [], from = (v) => Math.floor((v - far) / CELL), to = (v) => Math.floor((v + far) / CELL);
      for (const l of shown) for (let i = from(x); i <= to(x); i++) for (let j = from(z); j <= to(z); j++) {
        const slot = slotOf(l, i, j);
        if (l.i[slot] === i && l.j[slot] === j) for (let k = 0; k < l.held[slot]; k++) { const o = (slot * l.tries + k) * NUMBERS, t = l.trees, d = Math.hypot(t[o] - x, t[o + 2] - z); if (d < far) out.push([t[o], t[o + 1] + t[o + 3], t[o + 2], d]); }
      }
      return out.sort((a, b) => a[3] - b[3]);
    },
    dispose() { geometry.dispose(); material.dispose(); },
  };
}
