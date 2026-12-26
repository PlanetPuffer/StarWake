// What every living thing on a planet is made with: smooth bodies drawn out along a line (`body`), a material whose corners are placed
// in the world by its own few lines of shader (`living`), and the slow noise that clouds, gusts and heat are read from.
import * as THREE from 'three';
import { createRng } from '../../core/rng.js';
import { radialFog } from '../fog.js';

const rgb = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const V = (a) => new THREE.Vector3(...a);

/** A body in the making: tubes, sheets, then `finish()`. `limb` is four numbers a corner that its shader reads as it likes. */
export function body() {
  const pos = [], col = [], limb = [], index = [];
  const put = (p, c, l) => { pos.push(p.x, p.y, p.z); col.push(...c); limb.push(...l); return pos.length / 3 - 1; };
  return {
    /** Through `points`, as wide and high as `radii` ([w, h] each), its `back` over its `belly` (one colour, or one for each point); `move(p, i)` gives a corner's limb. */
    tube(points, radii, { sides = 8, back = 0x888888, belly = back, move = () => [0, 0, 0, 0] } = {}) {
      const ps = points.map(V), from = [], hue = (c, i) => rgb(Array.isArray(c) ? c[i] : c);
      ps.forEach((p, i) => {
        const b = hue(back, i), u = hue(belly, i);
        const along = ps[Math.min(ps.length - 1, i + 1)].clone().sub(ps[Math.max(0, i - 1)]).normalize();
        const side = Math.abs(along.y) > 0.92 ? V([1, 0, 0]) : V([0, 1, 0]).cross(along).normalize(), up = along.clone().cross(side).normalize();
        const [w, h] = Array.isArray(radii[i]) ? radii[i] : [radii[i], radii[i]];
        from.push(pos.length / 3);
        for (let k = 0; k < sides; k++) {
          const a = (k / sides) * 2 * Math.PI, q = p.clone().addScaledVector(side, Math.cos(a) * w).addScaledVector(up, Math.sin(a) * h), t = Math.min(1, Math.max(0, 0.5 + 0.9 * Math.sin(a)));
          put(q, b.map((v, j) => u[j] + (v - u[j]) * t), move(q, i));
        }
      });
      for (let i = 0; i + 1 < ps.length; i++) for (let k = 0; k < sides; k++) { const a = from[i] + k, c = from[i] + ((k + 1) % sides), d = from[i + 1] + k, e = from[i + 1] + ((k + 1) % sides); index.push(a, c, d, c, e, d); }
      for (const [i, turn] of [[0, 1], [ps.length - 1, 0]]) { const m = put(ps[i], hue(back, i), move(ps[i], i)); for (let k = 0; k < sides; k++) { const a = from[i] + k, c = from[i] + ((k + 1) % sides); index.push(...(turn ? [m, c, a] : [m, a, c])); } }
    },
    /** A thin skin between two lines of as many points, the same from both sides; `back` and `under` its colours. */
    sheet(one, two, { back = 0x888888, under = back, edge = back, move = () => [0, 0, 0, 0] } = {}) {
      for (const [face, tint] of [[1, back], [0, under]]) {
        const a = one.map((p, i) => put(V(p), rgb(tint), move(V(p), i))), b = two.map((p, i) => put(V(p), rgb(edge), move(V(p), i)));
        for (let i = 0; i + 1 < a.length; i++) index.push(...(face ? [a[i], b[i], a[i + 1], a[i + 1], b[i], b[i + 1]] : [a[i], a[i + 1], b[i], a[i + 1], b[i + 1], b[i]]));
      }
    },
    finish() {
      const g = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('limb', new THREE.Float32BufferAttribute(limb, 4));
      g.setIndex(index); g.computeVertexNormals();
      return g;
    },
  };
}
/** Numbers for each of a crowd: `name` holds `size` of them. */
export function each(geometry, name, count, size, fill) {
  const a = new Float32Array(count * size);
  for (let i = 0; i < count; i++) { const v = fill(i); for (let k = 0; k < size; k++) a[i * size + k] = v[k]; }
  geometry.instanceCount = count;
  return geometry.setAttribute(name, new THREE.InstancedBufferAttribute(a, size)).attributes[name];
}

/**
 * A lit material whose shader's `place` lines write `objectNormal` and `transformed`, in the world, from `position`, `normal`,
 * `limb` and the crowd's own numbers. `glow`: lines that may add to `totalEmissiveRadiance`. `shared`: the uniforms all life reads.
 */
export function living(shared, { name, pars = '', place, glowPars = '', glow = '', uniforms = {}, options = {} }) {
  const material = radialFog(new THREE.MeshLambertMaterial({ vertexColors: true, ...options })), fogged = material.onBeforeCompile;
  material.onBeforeCompile = (shader) => {
    fogged(shader);
    Object.assign(shader.uniforms, shared, uniforms);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\nuniform float uTime; uniform vec4 uShip; attribute vec4 limb;\n${pars}`)
      .replace('#include <beginnormal_vertex>', place).replace('#include <begin_vertex>', '');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nuniform vec3 uFill; uniform float uTime;\n${glowPars}`)
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += diffuseColor.rgb * uFill;\n${glow}`);
  };
  material.customProgramCacheKey = () => `life ${name}`;
  return material;
}

let slow = null;
/** Noise that tiles, 0 to 1, coarse in red and finer in green. */
export function slowNoise() {
  if (slow) return slow;
  const N = 128, r = createRng(0x51f3).fork('slow'), data = new Uint8Array(N * N * 4);
  const layer = (n) => { const g = Array.from({ length: n * n }, () => r.range(0, 1)); return (x, y) => { const fx = (x / N) * n, fy = (y / N) * n, i = Math.floor(fx), j = Math.floor(fy), s = (t) => t * t * (3 - 2 * t), a = s(fx - i), b = s(fy - j), q = (p, o) => g[(o % n) * n + (p % n)]; return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; }; };
  const L = [4, 8, 16, 32, 64].map(layer);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const v = L.map((f) => f(x, y)), at = (y * N + x) * 4;
    data[at] = 255 * Math.min(1, Math.max(0, (v[0] * 0.45 + v[1] * 0.3 + v[2] * 0.16 + v[3] * 0.09 - 0.5) * 1.6 + 0.5)); data[at + 1] = 255 * Math.min(1, Math.max(0, (v[2] * 0.4 + v[3] * 0.35 + v[4] * 0.25 - 0.5) * 1.7 + 0.5)); data[at + 2] = 255 * v[4]; data[at + 3] = 255;
  }
  slow = new THREE.DataTexture(data, N, N); slow.wrapS = slow.wrapT = THREE.RepeatWrapping; slow.magFilter = THREE.LinearFilter; slow.minFilter = THREE.LinearMipmapLinearFilter; slow.generateMipmaps = true; slow.needsUpdate = true;
  return slow;
}

/**
 * The places of a kind of life, the same for a seed: the land in squares of `cell`, at most one place in each, the levelest of a few tries
 * that `fits(x, z, y, rough)` lets by, clear of every site by `off` and of the places in `avoid`. `near(x, z, n, reach)`: the closest to you.
 */
export function homes(terrain, seed, name, { cell = 800, off = 240, tries = 10, round = 90, share = 1, avoid = [], fits = () => true } = {}) {
  const known = new Map();
  const home = (i, j) => {
    const key = `${i},${j}`;
    if (known.has(key)) return known.get(key);
    const r = createRng(seed ^ (i * 73856093) ^ (j * 19349663)).fork(name); let best = null;
    if (r.range(0, 1) < share) for (let t = 0; t < tries; t++) {
      const x = (i + r.range(0.1, 0.9)) * cell, z = (j + r.range(0.1, 0.9)) * cell, y = terrain.heightAt(x, z), lucky = r.range(0, 1);
      if (terrain.pads.some((p) => Math.hypot(p.x - x, p.z - z) < p.radius + off) || avoid.some((p) => Math.hypot(p.x - x, p.z - z) < p.radius + round)) continue;
      let rough = 0; for (let a = 0; a < 6; a++) rough = Math.max(rough, Math.abs(terrain.heightAt(x + Math.cos(a) * round, z + Math.sin(a) * round) - y));
      if (fits(x, z, y, rough) && (!best || rough < best.rough)) best = { key, x, y, z, rough, luck: lucky };
    }
    known.set(key, best);
    return best;
  };
  return {
    near(x, z, n, reach) {
      const out = [], ci = Math.floor(x / cell), cj = Math.floor(z / cell), k = Math.ceil(reach / cell);
      for (let i = ci - k; i <= ci + k; i++) for (let j = cj - k; j <= cj + k; j++) { const h = home(i, j); if (h) { h.far = Math.hypot(h.x - x, h.z - z); if (h.far < reach) out.push(h); } }
      return out.sort((a, b) => a.far - b.far).slice(0, n);
    },
  };
}
/** `n` slots held by the nearest homes: `turn(near, take)` keeps what is still near where it is and calls `take(slot, home, first)` for each newcomer. */
export function slots(n) {
  const held = new Array(n).fill(null); let first = true;
  return { held, turn(near, take) {
    for (let i = 0; i < n; i++) if (held[i] && !near.includes(held[i])) held[i] = null;
    for (const h of near) if (!held.includes(h)) { const i = held.indexOf(null); if (i < 0) return; held[i] = h; take(i, h, first); if (!first) return; } // (one a frame, but for the first)
    first = false;
  } };
}
