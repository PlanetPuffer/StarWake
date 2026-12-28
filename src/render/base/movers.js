// Everything solid that moves round Cairn, in one draw: each mover's way is worked out once into a row of a picture (KEYS of
// place, turn and size, played round and round), and its corners read it in the vertex shader. A frame hands over the time alone.
// Its lamps are drawn by the same picture (air.js).
import * as THREE from 'three';
import { inOneGo } from '../../core/steps.js';
import { mix3 } from './parts.js';
import { skinMaterial } from './skin.js';
import { createSoup } from './soup.js';

export const KEYS = 256;
const WIDE = KEYS * 2 + 2;
export const ease = (t) => { const u = Math.min(1, Math.max(0, t)); return u * u * (3 - 2 * u); };

/** GLSL: where the mover of row `way.x` is at uTime, how it is turned and how large, and the swing of its legs. */
export const WAY = /* glsl */ `
  attribute vec2 way; uniform highp sampler2D uWays; uniform float uTime;
  vec4 wayKey(int i, int o, int all) { i = (i + all) % all; return texelFetch(uWays, ivec2((i % ${KEYS}) * 2 + o, int(way.x + 0.5) + i / ${KEYS}), 0); }
  vec3 wrapped(vec3 a, vec3 to) { return to + mod(a - to + 3.14159265, 6.2831853) - 3.14159265; }
  mat3 turnOf(vec3 r) { float a = sin(r.x), b = cos(r.x), c = sin(r.y), d = cos(r.y), e = sin(r.z), f = cos(r.z); return mat3(b, 0., -a, 0., 1., 0., a, 0., b) * mat3(1., 0., 0., 0., d, c, 0., -c, d) * mat3(f, e, 0., -e, f, 0., 0., 0., 1.); }
  void wayAt(out vec3 at, out mat3 turn, out float size, out float beat) {
    vec4 how = texelFetch(uWays, ivec2(${KEYS * 2}, int(way.x + 0.5)), 0);
    int all = int(how.w + 0.5); float u = fract(uTime / how.x + how.y) * how.w; int i = int(u); float f = fract(u);
    vec4 a = wayKey(i - 1, 0, all), b = wayKey(i, 0, all), c = wayKey(i + 1, 0, all), d = wayKey(i + 2, 0, all);
    at = 0.5 * (2.0 * b.xyz + (c.xyz - a.xyz) * f + (2.0 * a.xyz - 5.0 * b.xyz + 4.0 * c.xyz - d.xyz) * f * f + (3.0 * b.xyz - a.xyz - 3.0 * c.xyz + d.xyz) * f * f * f);
    vec2 from = texelFetch(uWays, ivec2(${KEYS * 2 + 1}, int(way.x + 0.5)), 0).xy;
    vec4 r = wayKey(i, 1, all), s = wayKey(i + 1, 1, all);
    turn = turnOf(mix(r.xyz, wrapped(s.xyz, r.xyz), f)); size = mix(b.w, c.w, f) * smoothstep(from.x, from.x + 0.01 + from.y, uTime);
    beat = how.z > 0.0 ? sin(uTime * how.z + how.y * 40.0) * min(1.0, distance(b.xyz, c.xyz) * 8.0) : 0.0; // legs go only while they walk
  }`;
const CARRY = /* glsl */ `
  vec3 wayPlace; mat3 wayTurn; float waySize, wayBeat; wayAt(wayPlace, wayTurn, waySize, wayBeat);
  vec3 transformed = position; transformed.z += way.y * wayBeat; transformed = wayTurn * (transformed * waySize) + wayPlace;`;

/** The base's skin made to carry the movers. `uniforms`: { uTime, uWays }. */
export function movingSkin(noise, uniforms) {
  const material = skinMaterial(noise), { onBeforeCompile } = material;
  material.onBeforeCompile = (shader, r) => {
    onBeforeCompile.call(material, shader, r);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${WAY}`)
      .replace('#include <beginnormal_vertex>', `${CARRY}\nvec3 objectNormal = wayTurn * normal;`).replace('#include <begin_vertex>', '');
  };
  material.customProgramCacheKey = () => 'base movers';
  return material;
}

const shapes = new Map(); // every look, drawn once for good: a name is one drawing
/** A crowd of movers: `shape(name, draw)` for each look, `add(name, way, …)` each of them, then `finish()`, or `finishing()` in steps. */
export function createMovers() {
  const list = [];
  let data = null, picture = null;
  return {
    list, shapes,
    /**
     * `draw(c)` puts it down with its foot on 0, its bow to +z. `c.limb(k, high, fn)`: what `fn` draws swings to and fro by `k` at its foot, held
     * at `high`; `c.lamp([x, y, z], size, tone, blink)`: a light it carries, `size` its glow's by night, `blink` how often a second it comes round.
     */
    shape(name, draw) {
      if (shapes.has(name)) return;
      const s = createSoup(), limbs = [], lamps = [];
      const lit = { ...s, stand: (_at, _yaw, fn) => fn(), turned: (_map, fn) => fn() }; // (the one soup under its other names: `within` turns it once, not three times)
      draw({ s, glow: lit, vines: lit, limb(k, high, fn) { const from = s.parts.kinds.length; fn(); limbs.push([from, s.parts.kinds.length, k, high]); }, lamp: (at, size, tone, blink = 0) => lamps.push([...s.at(at), size, tone, blink]) });
      const swing = new Float32Array(s.parts.kinds.length);
      for (const [a, b, k, high] of limbs) for (let i = a; i < b; i++) swing[i] = k * Math.max(0, 1 - s.pos[i * 3 + 1] / high);
      shapes.set(name, { soup: s, swing, lamps, geometry: null });
    },
    /** `way(u)`: { at: [x, y, z], yaw, pitch, roll, size: 0 while it is gone } at share `u` of its round of `period` s, kept in `rows` of the picture; `step`: how fast its legs go. */
    add(name, way, { period = 60, phase = 0, step = 0, size = 1, rows = 1, stops = null, stays = false } = {}) { const last = list.at(-1); list.push({ name, way, period, phase, step, size, rows, stops, stays, row: last ? last.row + last.rows : 0 }); },
    /** Hides all of it till it comes back after `time`, or with null has it all there; when each does: what flies and drives as it is next at a stop, the rest one after another; what `stays` was never gone. */
    since(time) {
      const from = list.map(({ row, period, phase, rows, stops, stays }, n) => {
        const all = KEYS * rows, key = (time / period + phase) * all, at = time === null || stays ? -1 : stops ? time + ((stops(Math.ceil(key) % all) - (Math.ceil(key) % all) + Math.ceil(key) - key) * period) / all : time + 2 + (n * 0.37) % 6;
        data.set([at, at < 0 ? 0 : 0.8], (row * WIDE + KEYS * 2 + 1) * 4);
        return at;
      });
      if (picture) picture.needsUpdate = true;
      return from;
    },
    /** Mover `n` is gone for good. */
    drop(n) { data[(list[n].row * WIDE + KEYS * 2 + 1) * 4] = 1e9; picture.needsUpdate = true; },
    /** How many corners the first `n` movers have: as far as they are drawn alone. */
    corners: (n) => list.slice(0, n).reduce((sum, { name }) => sum + shapes.get(name).swing.length, 0),
    /** Where mover `n` is at `time`, by the picture: as the shader has it. */
    at(n, time) {
      const { row, rows, period, phase } = list[n], all = KEYS * rows, u = (((time / period + phase) % 1) + 1) % 1 * all, i = Math.floor(u), f = u - i;
      const [a, b, c, d] = [-1, 0, 1, 2].map((k) => { const j = (i + k + all) % all, p = ((row + Math.floor(j / KEYS)) * WIDE + (j % KEYS) * 2) * 4; return [data[p], data[p + 1], data[p + 2]]; });
      return [0, 1, 2].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f ** 3));
    },
    /** { geometry, ways }: all of them as one, and the picture of their ways. */
    finish() { return inOneGo(this.finishing()); },
    *finishing() {
      const deep = list.at(-1).row + list.at(-1).rows;
      data = new Float32Array(WIDE * 4 * deep);
      let n = 0;
      for (const m of list) {
        const shape = shapes.get(m.name), all = KEYS * m.rows;
        if (!shape.geometry) { shape.geometry = shape.soup.finish(0.6); yield; }
        n += shape.swing.length;
        for (let i = 0; i < all; i++) { const { at, yaw = 0, pitch = 0, roll = 0, size = 1 } = m.way(i / all); data.set([...at, m.size * size, yaw, pitch, roll, 0], ((m.row + Math.floor(i / KEYS)) * WIDE + (i % KEYS) * 2) * 4); }
        data.set([m.period, m.phase, m.step, all], (m.row * WIDE + KEYS * 2) * 4);
        data[(m.row * WIDE + KEYS * 2 + 1) * 4] = -1;
        yield;
      }
      const ways = new THREE.DataTexture(data, WIDE, deep, THREE.RGBAFormat, THREE.FloatType), geometry = new THREE.BufferGeometry();
      ways.needsUpdate = true;
      picture = ways;
      for (const [key, Kind, size] of [['position', Float32Array, 3], ['normal', Int8Array, 4], ['ink', Uint16Array, 4], ['metre', Float32Array, 2], ['way', Float32Array, 2]]) {
        const out = new Kind(n * size);
        let at = 0;
        list.forEach(({ name, row }) => {
          const shape = shapes.get(name);
          if (key === 'way') { for (const k of shape.swing) { out[at++] = row; out[at++] = k; } return; }
          const { array } = shape.geometry.attributes[key];
          out.set(array, at);
          at += array.length;
        });
        geometry.setAttribute(key, new THREE.BufferAttribute(out, size, Kind !== Float32Array));
        yield;
      }
      return { geometry, ways };
    },
  };
}

// ---------- ways ----------
const headed = (p, q) => [Math.atan2(q[0] - p[0], q[2] - p[2]), Math.atan2(q[1] - p[1], Math.hypot(q[0] - p[0], q[2] - p[2]))];
/** To and fro on foot through `points` ([x, y, z, share of the round]), eased between them, facing where it goes next. */
export function road(points) {
  const at = (u) => { let i = 0; while (i < points.length - 2 && points[i + 1][3] <= u) i++; const [a, b] = [points[i], points[i + 1]]; return mix3(a.slice(0, 3), b.slice(0, 3), ease((u - a[3]) / (b[3] - a[3] || 1))); };
  const heading = (u) => { for (const d of [0.012, 0.03, 0.08, 0.2, 0.4]) { const [p, q] = [at(Math.max(0, u - d * 0.3)), at(Math.min(1, u + d))]; if (Math.hypot(q[0] - p[0], q[2] - p[2]) > 0.4) return headed(p, q)[0]; } return headed(points.at(-2), points.at(-1))[0]; };
  return (u) => ({ at: at(u), yaw: heading(u) });
}
/** Round a closed line of [x, y, z], at one speed, its corners taken `soft` before and after them. */
export function round(points, soft = 2) {
  const legs = points.map((p, i) => Math.hypot(...p.map((v, k) => points[(i + 1) % points.length][k] - v))), all = legs.reduce((a, b) => a + b, 0);
  const at = (u) => { let d = (((u % 1) + 1) % 1) * all, i = 0; while (d > legs[i] && i < legs.length - 1) d -= legs[i++]; return mix3(points[i], points[(i + 1) % points.length], d / legs[i]); };
  const near = soft / all, turned = (u) => mix3(mix3(at(u - near), at(u + near), 0.5), at(u), 0.4); // no corner is turned on the spot
  return (u) => { const [yaw, up] = headed(at(u - 0.005), at(u + 0.005)); return { at: turned(u), yaw, pitch: -up }; };
}
