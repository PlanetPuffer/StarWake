// What the living things on a planet are made with: smooth bodies drawn out along a line (`body`), the numbers of a crowd of them (`crowd`),
// a lit material that stands each where those numbers say and moves its limbs (`living`), and the slow noise that clouds' shadows and gusts are read from.
import * as THREE from 'three';
import { createRng } from '../../core/rng.js';
import { radialFog } from '../fog.js';
import { FILL_GLSL } from '../relief.js';

const rgb = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const V = (a) => new THREE.Vector3(...a);

/** A body in the making: tubes and sheets, then `finish(size)`. `limb` is four numbers a corner that its shader reads as it likes. */
export function body() {
  const pos = [], col = [], limb = [], index = [];
  const put = (p, c, l) => { pos.push(p.x, p.y, p.z); col.push(...c); limb.push(...l); return pos.length / 3 - 1; };
  return {
    /** Through `points`, as wide and high as `radii` (a number, or [w, h], each), its `back` over its `belly` (one colour, or one for each point); `move(p)` gives a corner's limb. */
    tube(points, radii, { sides = 8, back = 0x888888, belly = back, move = () => [0, 0, 0, 0] } = {}) {
      const ps = points.map(V), from = [], hue = (c, i) => rgb(Array.isArray(c) ? c[i] : c);
      ps.forEach((p, i) => {
        const b = hue(back, i), u = hue(belly, i), along = ps[Math.min(ps.length - 1, i + 1)].clone().sub(ps[Math.max(0, i - 1)]).normalize();
        const side = Math.abs(along.y) > 0.92 ? V([1, 0, 0]) : V([0, 1, 0]).cross(along).normalize(), up = along.clone().cross(side).normalize();
        const [w, h] = Array.isArray(radii[i]) ? radii[i] : [radii[i], radii[i]];
        from.push(pos.length / 3);
        for (let k = 0; k < sides; k++) {
          const a = (k / sides) * 2 * Math.PI, q = p.clone().addScaledVector(side, Math.cos(a) * w).addScaledVector(up, Math.sin(a) * h), t = Math.min(1, Math.max(0, 0.5 + 0.9 * Math.sin(a)));
          put(q, b.map((v, j) => u[j] + (v - u[j]) * t), move(q));
        }
      });
      for (let i = 0; i + 1 < ps.length; i++) for (let k = 0; k < sides; k++) { const a = from[i] + k, c = from[i] + ((k + 1) % sides), d = from[i + 1] + k, e = from[i + 1] + ((k + 1) % sides); index.push(a, c, d, c, e, d); }
      for (const [i, turn] of [[0, 1], [ps.length - 1, 0]]) { const m = put(ps[i], hue(back, i), move(ps[i])); for (let k = 0; k < sides; k++) { const a = from[i] + k, c = from[i] + ((k + 1) % sides); index.push(...(turn ? [m, c, a] : [m, a, c])); } }
    },
    /** A thin skin between two lines of as many points, the same from both sides; `back` and `under` its colours, `edge` the second line's (`rim`: its underside's, for a material that draws front faces alone). */
    sheet(one, two, { back = 0x888888, under = back, edge = back, rim = edge, move = () => [0, 0, 0, 0] } = {}) {
      for (const [face, tint, last] of [[1, back, edge], [0, under, rim]]) {
        const a = one.map((p) => put(V(p), rgb(tint), move(V(p)))), b = two.map((p) => put(V(p), rgb(last), move(V(p))));
        for (let i = 0; i + 1 < a.length; i++) index.push(...(face ? [a[i], b[i], a[i + 1], a[i + 1], b[i], b[i + 1]] : [a[i], a[i + 1], b[i], a[i + 1], b[i + 1], b[i]]));
      }
    },
    /** A box round (x, y, z), `w` by `h` by `d`, its `back` colour over its `belly`. */
    box([x, y, z], [w, h, d], { back = 0x888888, belly = back, move = () => [0, 0, 0, 0] } = {}) {
      for (let axis = 0; axis < 3; axis++) for (const s of [-1, 1]) {
        const four = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => { const q = [0, 0, 0]; q[axis] = s; q[(axis + 1) % 3] = u; q[(axis + 2) % 3] = v; const p = V([x + (q[0] * w) / 2, y + (q[1] * h) / 2, z + (q[2] * d) / 2]); return put(p, rgb(q[1] > 0 ? back : belly), move(p)); });
        index.push(...(s > 0 ? [four[0], four[1], four[2], four[0], four[2], four[3]] : [four[0], four[2], four[1], four[0], four[3], four[2]]));
      }
    },
    /** It, made 1 long along `axis` (0 across, 2 nose to tail), or with none as large as it was drawn. */
    finish(axis = null) {
      const g = new THREE.InstancedBufferGeometry();
      for (const [name, of, size] of [['position', pos, 3], ['color', col, 3], ['limb', limb, 4]]) g.setAttribute(name, new THREE.Float32BufferAttribute(of, size));
      g.setIndex(index);
      g.computeBoundingBox();
      const long = axis === null ? 1 : g.boundingBox.max.getComponent(axis) - g.boundingBox.min.getComponent(axis);
      g.scale(1 / long, 1 / long, 1 / long);
      g.computeVertexNormals();
      return g;
    },
  };
}

/** What every one of a crowd is told each frame: where it is and how big (0: not there), which way it faces and how far round its step or its wingbeat is, and four numbers of its kind's own. */
export function crowd(geometry, count) {
  const held = ['aAt', 'aWay', 'aHow'].map((name) => {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute(name, a);
    return a;
  });
  geometry.instanceCount = count;
  return {
    set(i, x, y, z, size, fx, fy, fz, beat, a, b, c, d) {
      const [at, way, how] = held, k = i * 4;
      at.array[k] = x; at.array[k + 1] = y; at.array[k + 2] = z; at.array[k + 3] = size;
      way.array[k] = fx; way.array[k + 1] = fy; way.array[k + 2] = fz; way.array[k + 3] = beat;
      how.array[k] = a; how.array[k + 1] = b; how.array[k + 2] = c; how.array[k + 3] = d;
    },
    hide(i) { held[0].array[i * 4 + 3] = 0; },
    send() { for (const a of held) a.needsUpdate = true; },
  };
}
/** Page code every shader of a crowd begins with: `standing()` turns a body's own axes to where it faces. */
export const CROWD_GLSL = /* glsl */ `uniform float uLifeTime; attribute vec4 limb, aAt, aWay, aHow;
mat3 standing() { vec3 f = normalize(aWay.xyz + vec3(0.0, 0.0, 1e-5)), s = normalize(cross(vec3(0.0, 1.0, 0.0), f)); return mat3(s, cross(f, s), f); }`;

/**
 * A lit material for a crowd: its `place` lines write `objectNormal` and `transformed`, in the world, from `position`, `normal` and the
 * crowd's numbers. `fill`: the share of the open sky's light that reaches its shaded side, as the ground's (relief.js); all of its light is the
 * scene's own. `glow`: fragment lines that may add to `totalEmissiveRadiance` or change `diffuseColor`. `shared`: the uniforms all life reads;
 * `uniforms`: its own; `both`: what is declared to both its shaders.
 */
export function living(shared, { name, fill, uniforms = {}, both = '', pars = '', place, glow = '' }) {
  const material = radialFog(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })), fogged = material.onBeforeCompile;
  material.onBeforeCompile = (shader) => {
    fogged(shader);
    shader.uniforms.uLifeTime = shared.uLifeTime;
    shader.uniforms.uFillShare = { value: fill };
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${CROWD_GLSL}\n${both}\n${pars}`)
      .replace('#include <beginnormal_vertex>', place).replace('#include <begin_vertex>', '');
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', `uniform float uFillShare, uLifeTime;\n${both}\n${FILL_GLSL}\nvoid main() {`)
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += skyFill(diffuseColor.rgb, uFillShare);\n${glow}`);
  };
  material.customProgramCacheKey = () => `life ${name}`;
  return material;
}

const held = new Map(); // one material of each of life's programs: three drops a program with its last material, and the next planet would compile it anew
const programOf = (m) => [m.type, m.customProgramCacheKey(), m.vertexShader, m.fragmentShader].join('\n');
/** The material that keeps `material`'s program compiled, or undefined. */
export const heldFor = (material) => held.get(programOf(material));
/** `material`, its planet left: freed, unless it is the first of its program, which is never let go. */
export function letGo(material) {
  const key = programOf(material);
  if (!held.has(key)) held.set(key, material);
  if (held.get(key) !== material) material.dispose();
}

const NOON = 1.7; // the sun's strength at noon, as surface.js makes it
/** How much of noon's light `sun` gives as it stands, 0 to 1. */
export const daylight = (sun) => Math.min(1, (Math.max(sun.color.r, sun.color.g, sun.color.b) * sun.intensity) / NOON);

/** A village's lamps, for `living`: pale white, set by its place lines' `vLamp` and shining more as the light goes (`uLamps`: lamplight). */
export const LAMPS = Object.freeze({ both: 'varying float vLamp; uniform float uLamps;', glow: 'totalEmissiveRadiance += vec3(0.95, 0.92, 0.76) * vLamp * uLamps;' });
export const lamplight = (sun) => 1.15 - 0.75 * daylight(sun);

let slow = null;
/** Noise that tiles, 0 to 1, coarse in red and finer in green: one picture for the page, made the first time a planet wants it. */
export function slowNoise() {
  if (slow) return slow;
  const N = 128, r = createRng(0x51f3).fork('slow'), data = new Uint8Array(N * N * 4), sums = [new Float32Array(N * N), new Float32Array(N * N)];
  for (const [n, coarse, fine] of [[4, 0.45, 0], [8, 0.3, 0], [16, 0.16, 0.4], [32, 0.09, 0.35], [64, 0, 0.25]]) {
    const g = Array.from({ length: n * n }, () => r.range(0, 1)), i = [], next = [], ease = [];
    for (let x = 0; x < N; x++) { const f = (x / N) * n, t = f - Math.floor(f); i.push(Math.floor(f)); next.push((Math.floor(f) + 1) % n); ease.push(t * t * (3 - 2 * t)); }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const p = i[x], q = next[x], a = ease[x], u = i[y] * n, v = next[y] * n, top = g[u + p] + (g[u + q] - g[u + p]) * a, low = g[v + p] + (g[v + q] - g[v + p]) * a, h = top + (low - top) * ease[y];
      sums[0][y * N + x] += coarse * h; sums[1][y * N + x] += fine * h;
    }
  }
  const byte = (v, k) => 255 * Math.min(1, Math.max(0, (v - 0.5) * k + 0.5));
  for (let k = 0; k < N * N; k++) { data[k * 4] = byte(sums[0][k], 1.6); data[k * 4 + 1] = byte(sums[1][k], 1.7); data[k * 4 + 3] = 255; }
  slow = new THREE.DataTexture(data, N, N);
  slow.wrapS = slow.wrapT = THREE.RepeatWrapping; slow.magFilter = THREE.LinearFilter; slow.minFilter = THREE.LinearMipmapLinearFilter; slow.generateMipmaps = true; slow.needsUpdate = true;
  return slow;
}
