// Everything solid that moves round Cairn, in one draw: each mover's way is worked out once into a row of a picture (64 keys of
// place, turn and size, played round and round), and its corners read it in the vertex shader. A frame hands over the time alone.
import * as THREE from 'three';
import { createSoup } from '../../../src/render/base/soup.js';

export const KEYS = 64;
const TAU = Math.PI * 2;
export const mix = (a, b, t) => a + (b - a) * t;
export const ease = (t) => { const u = Math.min(1, Math.max(0, t)); return u * u * (3 - 2 * u); };
export const mix3 = (a, b, t) => a.map((v, i) => mix(v, b[i], t));

const WAY_GLSL = /* glsl */ `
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
  turn = turnOf(mix(r.xyz, wrapped(s.xyz, r.xyz), f)); size = mix(b.w, c.w, f);
  beat = how.z > 0.0 ? sin(uTime * how.z + how.y * 40.0) * min(1.0, distance(b.xyz, c.xyz) * 4.0) : 0.0; // legs go only while they walk
}`;
const CARRY = /* glsl */ `
  vec3 wayPlace; mat3 wayTurn; float waySize, wayBeat; wayAt(wayPlace, wayTurn, waySize, wayBeat);
  vec3 transformed = position; transformed.z += way.y * wayBeat; transformed = wayTurn * (transformed * waySize) + wayPlace;`;

/** `skin` (base/skin.js) made to carry the movers. `uniforms`: { uTime, uWays, uLamp }. */
export function movingSkin(material, uniforms) {
  const { onBeforeCompile } = material;
  material.onBeforeCompile = (shader, r) => {
    onBeforeCompile.call(material, shader, r);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${WAY_GLSL}`)
      .replace('#include <beginnormal_vertex>', `${CARRY}\nvec3 objectNormal = wayTurn * normal;`).replace('#include <begin_vertex>', '');
    lampsOf(shader);
  };
  material.customProgramCacheKey = () => 'cairn movers';
  return material;
}
const lampsOf = (shader) => { shader.fragmentShader = `uniform float uLamp;\n${shader.fragmentShader.replace('totalEmissiveRadiance = vInk;', 'totalEmissiveRadiance = vInk * uLamp;')}`; };
/** The still skin with its lamps turned up at dusk. */
export function lampSkin(material, uniforms) {
  const { onBeforeCompile } = material;
  material.onBeforeCompile = (shader, r) => { onBeforeCompile.call(material, shader, r); shader.uniforms.uLamp = uniforms.uLamp; lampsOf(shader); };
  material.customProgramCacheKey = () => 'cairn lamps';
  return material;
}

/** A crowd of movers: `shape(name, draw)` once for each look, `add(name, way, { period, phase, step })`, then `finish(material)`. */
export function createMovers() {
  const shapes = new Map(), list = [];
  return {
    list,
    /** `draw(c, limb)`: `limb(k, high, fn)`: what `fn` draws swings to and fro `k` at its foot, held at `high`. */
    shape(name, draw) {
      if (shapes.has(name)) return;
      const s = createSoup(), limbs = [], c = { s, glow: s, vines: s, lamps: [], guns: [], ships: [], burns: [], smoke: [], fires: [], rim: [] };
      draw(c, (k, high, fn) => { const from = s.parts.kinds.length; fn(); limbs.push([from, s.parts.kinds.length, k, high]); });
      const swing = new Float32Array(s.parts.kinds.length);
      for (const [a, b, k, high] of limbs) for (let i = a; i < b; i++) swing[i] = k * Math.max(0, 1 - s.pos[i * 3 + 1] / high);
      shapes.set(name, { geometry: s.finish(0.6), swing });
    },
    /** `way(u)`: { at: [x, y, z], yaw, pitch, roll, size } at share `u` of its round. */
    add(name, way, { period = 60, phase = 0, step = 0 } = {}) { list.push({ name, way, period, phase, step }); return list.length - 1; },
    /** Where mover `i` is at `time`, as the shader has it but for the smoothing. */
    at(i, time) { const m = list[i]; return m.way((((time / m.period + m.phase) % 1) + 1) % 1); },
    finish(material, uniforms) {
      const wide = KEYS * 2 + 1, data = new Float32Array(wide * 4 * Math.max(1, list.length)); let n = 0;
      list.forEach((m, row) => {
        n += shapes.get(m.name).swing.length;
        for (let i = 0; i < KEYS; i++) { const { at, yaw = 0, pitch = 0, roll = 0, size = 1 } = m.way(i / KEYS), o = (row * wide + i * 2) * 4; data.set([...at, size, yaw, pitch, roll, 0], o); }
        data.set([m.period, m.phase, m.step, 0], (row * wide + KEYS * 2) * 4);
      });
      const ways = new THREE.DataTexture(data, wide, Math.max(1, list.length), THREE.RGBAFormat, THREE.FloatType); ways.needsUpdate = true; uniforms.uWays.value = ways;
      const geometry = new THREE.BufferGeometry(), way = new Float32Array(n * 2), kinds = { position: [Float32Array, 3], normal: [Int8Array, 4], ink: [Uint16Array, 4], metre: [Float32Array, 2] };
      for (const [key, [Kind, size]] of Object.entries(kinds)) { const out = new Kind(n * size); let at = 0; for (const m of list) { const a = shapes.get(m.name).geometry.attributes[key].array; out.set(a, at); at += a.length; } geometry.setAttribute(key, new THREE.BufferAttribute(out, size, Kind !== Float32Array)); }
      let at = 0; list.forEach((m, row) => { for (const k of shapes.get(m.name).swing) { way[at++] = row; way[at++] = k; } });
      geometry.setAttribute('way', new THREE.BufferAttribute(way, 2));
      const mesh = new THREE.Mesh(geometry, material); mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.name = 'movers';
      return mesh;
    },
  };
}

// ---------- ways ----------
/** A way through `points` ([x, y, z, share of the round]), eased between them, facing where it goes; `face` ([share, yaw] list) holds its bow while it stands. */
export function road(points, { size = 1, hide = false, level = false } = {}) {
  const at = (u) => { let i = 0; while (i < points.length - 2 && points[i + 1][3] <= u) i++; const [a, b] = [points[i], points[i + 1]], t = Math.min(1, Math.max(0, (u - a[3]) / (b[3] - a[3] || 1))); return mix3(a.slice(0, 3), b.slice(0, 3), t); };
  const heading = (u) => { for (const d of [0.012, 0.03, 0.08, 0.2, 0.4]) { const [p, q] = [at(Math.max(0, u - d * 0.3)), at(Math.min(1, u + d))]; if (Math.hypot(q[0] - p[0], q[2] - p[2]) > 0.4) return [Math.atan2(q[0] - p[0], q[2] - p[2]), Math.atan2(q[1] - p[1], Math.hypot(q[0] - p[0], q[2] - p[2]))]; } const n = points.length, [p, q] = [points[n - 2], points[n - 1]]; return [Math.atan2(q[0] - p[0], q[2] - p[2]), 0]; };
  return (u) => { const [yaw, up] = heading(u); return { at: at(u), yaw, pitch: level ? 0 : -up, size: hide && (u < 0.03 || u > 0.97) ? 0 : size }; };
}
/** Round a closed line of [x, y, z], at one speed. */
export function round(points, { size = 1 } = {}) {
  const legs = points.map((p, i) => Math.hypot(...p.map((v, k) => points[(i + 1) % points.length][k] - v))), all = legs.reduce((a, b) => a + b, 0);
  const at = (u) => { let d = (((u % 1) + 1) % 1) * all, i = 0; while (d > legs[i] && i < legs.length - 1) d -= legs[i++]; return mix3(points[i], points[(i + 1) % points.length], d / legs[i]); };
  return (u) => { const [p, q] = [at(u - 0.006), at(u + 0.006)]; return { at: at(u), yaw: Math.atan2(q[0] - p[0], q[2] - p[2]), pitch: -Math.atan2(q[1] - p[1], Math.hypot(q[0] - p[0], q[2] - p[2])), size }; };
}
const bezier = (a, b, c, d, t) => { const k = 1 - t; return a.map((v, i) => k * k * k * v + 3 * k * k * t * b[i] + 3 * k * t * t * c[i] + t * t * t * d[i]); };
/**
 * A ship's call at a berth: in from `from`, slowing, down on `berth` with its bow to `yaw`, up again and off to `to`. `into`: the point it
 * comes in by and goes out by (over the berth, or before the mouth of its bay). `stay`: the share of its round it lies there.
 */
export function call({ from, to, berth, yaw, into, stay = 0.34, bow = yaw, size = 1, bank = 0.5 }) {
  const fly = (1 - stay) / 2, near = (far, k) => [mix(into[0], far[0], k), into[1] + (far[1] - into[1]) * k * 0.4, mix(into[2], far[2], k)], ahead = (y, k) => [into[0] - Math.sin(y) * k, into[1] + 6, into[2] - Math.cos(y) * k];
  const at = (u) => {
    if (u < fly) { const t = u / fly; if (t < 0.8) return bezier(from, near(from, 0.45), ahead(yaw, 90), into, 1 - (1 - t / 0.8) ** 1.9); return mix3(into, berth, ease((t - 0.8) / 0.2)); }
    if (u > 1 - fly) { const t = (1 - u) / fly; if (t < 0.8) return bezier(to, near(to, 0.45), ahead(bow + Math.PI, 90), into, 1 - (1 - t / 0.8) ** 1.9); return mix3(into, berth, ease((t - 0.8) / 0.2)); }
    return berth;
  };
  const way = (u, d) => { const [p, q] = [at(Math.max(0, u - d)), at(Math.min(1, u + d))]; return [q[0] - p[0], q[1] - p[1], q[2] - p[2]]; };
  const turnOf = (u) => {
    const lies = u < 0.5 ? yaw : bow, k = u < fly ? ease((u / fly - 0.62) / 0.2) : u > 1 - fly ? ease(((1 - u) / fly - 0.62) / 0.2) : 1, [x, , z] = way(u, 0.004), goes = Math.atan2(x, z), d = ((lies - goes + Math.PI * 3) % TAU) - Math.PI;
    if (k >= 1) { const t = ease((u - fly) / stay); return yaw + (((bow - yaw + Math.PI * 3) % TAU) - Math.PI) * t; }
    return goes + d * k;
  };
  return (u) => {
    const yawNow = turnOf(u), [x, y, z] = way(u, 0.004), flat = Math.hypot(x, z), moving = u < fly * 0.66 || u > 1 - fly * 0.66, bend = moving ? ((turnOf(u + 0.01) - turnOf(u - 0.01) + Math.PI * 3) % TAU) - Math.PI : 0;
    return { at: at(u), yaw: yawNow, pitch: moving ? -Math.atan2(y, flat || 1) * 0.6 : 0, roll: Math.max(-0.6, Math.min(0.6, -bend * bank * 4)), size: u < 0.03 || u > 0.96 ? 0 : size };
  };
}
/** A hop between two landing places, up and over, resting at each: there, and back again. */
export function hop(a, b, { rest = 0.14, high = 26, size = 1 } = {}) {
  const go = 0.5 - rest, yaw = Math.atan2(b[0] - a[0], b[2] - a[2]), at = (p, q, t) => { const v = ease((t - 0.12) / 0.76), up = ease(t / 0.3) * ease((1 - t) / 0.3); return [mix(p[0], q[0], v), mix(p[1], q[1], v) + high * up, mix(p[2], q[2], v)]; };
  return (u) => { const back = u >= 0.5, t = Math.min(1, ((back ? u - 0.5 : u) / go)), turn = ease((((back ? u - 0.5 : u) - go) / rest) * 1.4 - 0.2); return { at: back ? at(b, a, t) : at(a, b, t), yaw: yaw + (back ? Math.PI : 0) + turn * Math.PI, pitch: 0.16 * Math.sin(t * TAU) * (t < 1 ? 1 : 0), size }; };
}
/** A smooth way through `points` ([x, y, z, share]), banking into its turns; `lead`: pitches with its climb. */
export function curve(points, { size = 1, bank = 0, lead = 1, closed = false, hide = false } = {}) {
  const n = points.length, get = (i) => (closed ? points[((i % n) + n) % n] : points[Math.max(0, Math.min(n - 1, i))]);
  const at = (u) => { let i = 0; while (i < n - 2 && points[i + 1][3] <= u) i++; if (closed && u >= points[n - 1][3]) i = n - 1; const b = get(i), c = get(i + 1), end = closed && i === n - 1 ? 1 : c[3], f = Math.min(1, Math.max(0, (u - b[3]) / (end - b[3] || 1))), a = get(i - 1), d = get(i + 2); return [0, 1, 2].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f ** 3)); };
  const way = (u) => { const w = (v) => (closed ? ((v % 1) + 1) % 1 : Math.min(1, Math.max(0, v))), [p, q] = [at(w(u - 0.005)), at(w(u + 0.005))]; return [q[0] - p[0], q[1] - p[1], q[2] - p[2]]; }, yawOf = (u) => { const [x, , z] = way(u); return Math.atan2(x, z); };
  return (u) => { const [x, y, z] = way(u), bend = ((yawOf(u + 0.012) - yawOf(u - 0.012) + Math.PI * 3) % (Math.PI * 2)) - Math.PI; return { at: at(u), yaw: Math.atan2(x, z), pitch: -lead * Math.atan2(y, Math.hypot(x, z) || 1), roll: Math.max(-0.7, Math.min(0.7, -bend * bank)), size: hide && (u < 0.03 || u > 0.96) ? 0 : size }; };
}
