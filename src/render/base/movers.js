// Everything solid that moves round Cairn, in one draw: each mover's way is worked out once into a row of a picture (KEYS of
// place, turn and size, played round and round), and its corners read it in the vertex shader. A frame hands over the time alone.
// Its lamps are drawn by the same picture (air.js).
import * as THREE from 'three';
import { inOneGo } from '../../core/steps.js';
import { mix, mix3 } from './parts.js';
import { skinMaterial } from './skin.js';
import { TAU, createSoup } from './soup.js';

export const KEYS = 256;
const WIDE = KEYS * 2 + 1;
export const ease = (t) => { const u = Math.min(1, Math.max(0, t)); return u * u * (3 - 2 * u); };

/** GLSL: where the mover of row `way.x` is at uTime, how it is turned and how large, and the swing of its legs. */
export const WAY = /* glsl */ `
  attribute vec2 way; uniform highp sampler2D uWays; uniform float uTime;
  vec4 wayKey(int i, int o) { return texelFetch(uWays, ivec2(((i + ${KEYS}) % ${KEYS}) * 2 + o, int(way.x + 0.5)), 0); }
  vec3 wrapped(vec3 a, vec3 to) { return to + mod(a - to + 3.14159265, 6.2831853) - 3.14159265; }
  mat3 turnOf(vec3 r) { float a = sin(r.x), b = cos(r.x), c = sin(r.y), d = cos(r.y), e = sin(r.z), f = cos(r.z); return mat3(b, 0., -a, 0., 1., 0., a, 0., b) * mat3(1., 0., 0., 0., d, c, 0., -c, d) * mat3(f, e, 0., -e, f, 0., 0., 0., 1.); }
  void wayAt(out vec3 at, out mat3 turn, out float size, out float beat) {
    vec4 how = texelFetch(uWays, ivec2(${KEYS * 2}, int(way.x + 0.5)), 0);
    float u = fract(uTime / how.x + how.y) * ${KEYS}.0; int i = int(u); float f = fract(u);
    vec4 a = wayKey(i - 1, 0), b = wayKey(i, 0), c = wayKey(i + 1, 0), d = wayKey(i + 2, 0);
    at = 0.5 * (2.0 * b.xyz + (c.xyz - a.xyz) * f + (2.0 * a.xyz - 5.0 * b.xyz + 4.0 * c.xyz - d.xyz) * f * f + (3.0 * b.xyz - a.xyz - 3.0 * c.xyz + d.xyz) * f * f * f);
    vec4 r = wayKey(i, 1), s = wayKey(i + 1, 1);
    turn = turnOf(mix(r.xyz, wrapped(s.xyz, r.xyz), f)); size = b.w;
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
  let data = null;
  return {
    list, shapes,
    /**
     * `draw(c)` puts it down with its foot on 0, its bow to +z. `c.limb(k, high, fn)`: what `fn` draws swings to and fro by `k` at its foot, held
     * at `high`; `c.lamp([x, y, z], size, tone, blink)`: a light it carries, `size` its glow's by night, `blink` how often a second it comes round.
     */
    shape(name, draw) {
      if (shapes.has(name)) return;
      const s = createSoup(), limbs = [], lamps = [];
      draw({ s, glow: s, vines: s, limb(k, high, fn) { const from = s.parts.kinds.length; fn(); limbs.push([from, s.parts.kinds.length, k, high]); }, lamp: (at, size, tone, blink = 0) => lamps.push([...s.at(at), size, tone, blink]) });
      const swing = new Float32Array(s.parts.kinds.length);
      for (const [a, b, k, high] of limbs) for (let i = a; i < b; i++) swing[i] = k * Math.max(0, 1 - s.pos[i * 3 + 1] / high);
      shapes.set(name, { soup: s, swing, lamps, geometry: null });
    },
    /** `way(u)`: { at: [x, y, z], yaw, pitch, roll } at share `u` of its round of `period` s; `step`: how fast its legs go. */
    add(name, way, { period = 60, phase = 0, step = 0, size = 1 } = {}) { list.push({ name, way, period, phase, step, size }); },
    /** Where mover `row` is at `time`, by the picture: as the shader has it. */
    at(row, time) {
      const o = row * WIDE * 4, u = (((time / list[row].period + list[row].phase) % 1) + 1) % 1 * KEYS, i = Math.floor(u), f = u - i;
      const [a, b, c, d] = [-1, 0, 1, 2].map((k) => { const p = o + ((i + k + KEYS) % KEYS) * 8; return [data[p], data[p + 1], data[p + 2]]; });
      return [0, 1, 2].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f ** 3));
    },
    /** { geometry, ways }: all of them as one, and the picture of their ways. */
    finish() { return inOneGo(this.finishing()); },
    *finishing() {
      data = new Float32Array(WIDE * 4 * list.length);
      let n = 0;
      const first = new Map(); // of all on one way, the row that worked it out
      for (const [row, m] of list.entries()) {
        const shape = shapes.get(m.name);
        if (!shape.geometry) { shape.geometry = shape.soup.finish(0.6); yield; }
        n += shape.swing.length;
        const like = first.get(m.way) ?? row, o = row * WIDE * 4;
        first.set(m.way, like);
        if (like < row) data.copyWithin(o, like * WIDE * 4, (like * WIDE + KEYS * 2) * 4);
        else for (let i = 0; i < KEYS; i++) { const { at, yaw = 0, pitch = 0, roll = 0 } = m.way(i / KEYS); data.set([...at, m.size, yaw, pitch, roll, 0], o + i * 8); }
        for (let i = 0; i < KEYS; i++) data[o + i * 8 + 3] = m.size;
        data.set([m.period, m.phase, m.step, 0], (row * WIDE + KEYS * 2) * 4);
        if (like === row) yield;
      }
      const ways = new THREE.DataTexture(data, WIDE, list.length, THREE.RGBAFormat, THREE.FloatType), geometry = new THREE.BufferGeometry();
      ways.needsUpdate = true;
      for (const [key, Kind, size] of [['position', Float32Array, 3], ['normal', Int8Array, 4], ['ink', Uint16Array, 4], ['metre', Float32Array, 2], ['way', Float32Array, 2]]) {
        const out = new Kind(n * size);
        let at = 0;
        list.forEach(({ name }, row) => {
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
/** Along an air lane, a closed line of many [x, y, z], leaning into its turns. */
export function flown(points) {
  const way = round(points, 9);
  return (u) => { const p = way(u), turn = way(u + 0.004).yaw - way(u - 0.004).yaw; return { ...p, roll: -2.2 * Math.asin(Math.sin(turn)) }; };
}
/** A hop from `a` to `b` and back by way of `cruise` over both: up, across, down, and `rest` of its round on the ground at each, where it turns. */
export function hop(a, b, cruise, { rest = 0.14 } = {}) {
  const go = 0.5 - rest, yaw = headed(a, b)[0];
  const fly = (p, q, t) => { const v = ease((t - 0.22) / 0.56), y = t < 0.5 ? mix(p[1], cruise, ease(t / 0.24)) : mix(q[1], cruise, ease((1 - t) / 0.24)); return [mix(p[0], q[0], v), y, mix(p[2], q[2], v)]; };
  return (u) => {
    const back = u >= 0.5, v = back ? u - 0.5 : u, t = Math.min(1, v / go), turn = ease(((v - go) / rest) * 1.4 - 0.2);
    return { at: back ? fly(b, a, t) : fly(a, b, t), yaw: yaw + (back ? Math.PI : 0) + turn * Math.PI, pitch: t < 1 ? 0.16 * Math.sin(ease((t - 0.2) / 0.6) * TAU) : 0 };
  };
}
