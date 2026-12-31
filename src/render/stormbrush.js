// The Storm Fort's light: threads of lightning with their haze, rounds of light, puffs and jets of gas, all of it one draw of quads whose
// buffers are made once, laid anew each frame and turned to the eye by the shader; and the shapes lightning takes (kink, fork). Whoever
// throws lightning of its kind draws with it: the fort itself (stormlight.js, stormwalls.js), the rogues' cruiser (roguecruiserlight.js).
import * as THREE from 'three';

const HAZE = [0.62, 0.76, 1]; // of its lightning, unless it is given another
const GAS = [0.55, 0.68, 0.9], LAID = [0.16, 0.42, 1.25];
const THIN = 0.12;     // gas and glows are this faint right before the eye
const RIBBON = 0, GLOW = 1, PUFF = 2;
export const AT_YOU = 0.25, JET = 3, WAY_LAID = 3.5; // (a ribbon that comes straight at you, so dimmed less where it is seen end on; a jet; a jet, but bluer: a way through the cloud, that is not to be taken for the lightning)

const vertexShader = /* glsl */`
attribute vec3 along; attribute vec4 shape; attribute vec2 size; // shape: across, up (a ribbon's: how far along it), its kind, its light; size: half as wide (world units), and the most pixels a ribbon's thread takes
uniform float uPixel, uFine;
varying vec4 vShape;
void main() {
  vec4 p = modelViewMatrix * vec4(position, 1.0);
  float dot1 = max(-p.z, 1.0) * uPixel, wide = size.x;
  vShape = shape;
  if (shape.z > 0.5) vShape.w *= mix(${THIN}, 1.0, smoothstep(20.0, 160.0, -p.z)); // you see out from inside it
  if (shape.z > 1.5 && shape.z < 2.5) { // a puff you are in is not drawn: it would cover the screen
    vShape.w *= smoothstep(0.6, 1.6, -p.z / wide);
    if (-p.z < 0.6 * wide) wide = 0.0;
  }
  if (shape.z > 0.5 && shape.z < 2.5) p.xy += shape.xy * wide;
  else {
    vec3 d = (modelViewMatrix * vec4(along, 0.0)).xyz, across = cross(d, p.xyz);
    float l = length(across);
    vShape.w *= min(1.0, 0.05 + 1.2 * pow(max(l / (length(d) * length(p.xyz) + 1e-6), 0.0), 1.6) + (shape.z > 0.1 && shape.z < 0.5 ? 0.22 : 0.0)); // seen end on, its haze would pile up
    if (shape.z < 0.5) {
      vShape.w *= min(1.0, 0.35 + wide / (dot1 * 0.5));
      wide = min(dot1 * size.y * uFine, max(wide, dot1 * 0.42)) * 9.0;
    } else { // gas you are in or right by is thin air, and never wider than a rope: near the eye its quads would be sheets
      wide = max(min(wide, 0.07 * max(-p.z, 0.0)), dot1 * 2.0);
      vShape.w *= smoothstep(6.0, 36.0, -p.z);
    }
    if (l > 1e-6) p.xyz += across / l * shape.x * wide;
  }
  gl_Position = projectionMatrix * p;
}`;
const vec = (c) => `vec3(${c.map((x) => x.toFixed(3)).join(', ')})`;
const fragmentShader = /* glsl */`
varying vec4 vShape; uniform float uTime; uniform vec3 uHaze;
float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main() {
  float light = vShape.w;
  if (vShape.z > 2.5) { // a jet of gas, seen by its puffs, that run along it
    float fall = 1.0 - abs(vShape.x), c = n(vec2(vShape.y * 0.16 - uTime * 5.0, vShape.x * 1.6 + 3.0)) * 0.6 + n(vec2(vShape.y * 0.5 - uTime * 9.0, vShape.x * 3.5)) * 0.4;
    float rope = 0.0; // …and wound of three strands
    for (int k = 0; k < 3; k++) { float s = vShape.x - 0.55 * sin(vShape.y * 0.055 + float(k) * 2.094 - uTime * 1.6); rope += exp(-s * s * 26.0); }
    gl_FragColor = vec4(mix(${vec(GAS)}, ${vec(LAID)}, step(3.2, vShape.z)) * (fall * fall * (0.2 + 0.9 * smoothstep(0.3, 0.75, c)) + 0.6 * rope * min(1.0, 3.0 * fall) * (0.3 + 0.9 * c)) * light, 1.0);
    return;
  }
  float r = vShape.z < 0.5 ? abs(vShape.x) : length(vShape.xy);
  if (r > 1.0) discard;
  float fall = 1.0 - r;
  if (vShape.z < 0.5) gl_FragColor = vec4((vec3(1.2) * (1.0 - smoothstep(0.05, 0.12, r)) + uHaze * (0.07 * pow(max(fall, 0.0), 3.0) + 0.32 * pow(max(fall, 0.0), 9.0))) * light, 1.0); // a thread a ninth of it, its haze the rest
  else if (vShape.z < 1.5) gl_FragColor = vec4(uHaze * (0.16 * pow(max(fall, 0.0), 2.2) + 0.7 * pow(max(fall, 0.0), 9.0)) * light, 1.0);
  else {
    float s = fract(vShape.z) * 370.0, c = n(vShape.xy * 1.6 + s) * 0.65 + n(vShape.xy * 4.2 - s + uTime * 0.4) * 0.35;
    gl_FragColor = vec4(${vec(GAS)} * pow(max(fall, 0.0), 1.3) * smoothstep(0.22, 0.85, c + 0.25 * fall) * light, 1.0);
  }
}`;

/** A number from 0 to 1 of `seed` and `i` alone. */
export function rnd(seed, i) {
  let h = Math.imul(seed ^ 0x5bd1e995, 0x27d4eb2d) ^ Math.imul(i + 1, 0x165667b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 0x100000000;
}

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), _x = new THREE.Vector3();

/** A way across `d` at random, into `out`. */
export function across(d, seed, i, out) {
  out.set(rnd(seed, i) - 0.5, rnd(seed, i + 1) - 0.5, rnd(seed, i + 2) - 0.5);
  return out.addScaledVector(d, -out.dot(d) / (d.lengthSq() || 1)).normalize();
}

/** Kinks the line in `out` whose ends stand at points `at` and `at + n` (`n` a power of two): each half's middle put off by up to `rough` of its length. */
export function kink(out, at, n, rough, seed) {
  for (let step = n; step > 1; step /= 2) for (let i = 0; i < n; i += step) {
    _a.fromArray(out, (at + i) * 3);
    _b.fromArray(out, (at + i + step) * 3);
    _d.copy(_b).sub(_a);
    const long = _d.length(), k = (at + i) * 7 + step;
    across(_d, seed, k, _x);
    _a.addScaledVector(_d, 0.38 + 0.24 * rnd(seed, k + 3)).addScaledVector(_x, long * rough * (0.25 + rnd(seed, k + 4))).toArray(out, (at + i + step / 2) * 3);
  }
}

/** A line of `n` pieces from the point at `from` of `out`, laid at `at`: `long`, on the way it was going there but off to a side. */
export function fork(out, from, at, n, long, seed) {
  _a.fromArray(out, from * 3);
  _d.fromArray(out, (from + 1) * 3).sub(_a);
  if (_d.lengthSq() < 1e-9) _d.set(0, 1, 0);
  _d.normalize();
  across(_d, seed, 1, _x);
  _d.addScaledVector(_x, 0.6 + 0.7 * rnd(seed, 5)).normalize();
  _a.toArray(out, at * 3);
  _a.addScaledVector(_d, long).toArray(out, (at + n) * 3);
  kink(out, at, n, 0.17, seed);
}

/** Up to `room` quads of it under `scene`, in a mesh called `name`, their haze of the colour `haze`; nothing is made before the first is laid for (see begin). */
export function createStormBrush(scene, name, room, haze = HAZE) {
  let mesh = null, quads = 0;
  const at = { pos: null, along: null, shape: null, size: null }, laid = [], wire = new Float32Array(9 * 3);

  function build() {
    const geometry = new THREE.BufferGeometry(), index = new Uint16Array(room * 6);
    for (let i = 0; i < room; i++) index.set([0, 1, 2, 1, 3, 2].map((k) => i * 4 + k), i * 6);
    for (const [called, key, n] of [['position', 'pos', 3], ['along', 'along', 3], ['shape', 'shape', 4], ['size', 'size', 2]]) {
      const attribute = new THREE.BufferAttribute(new Float32Array(room * 4 * n), n).setUsage(THREE.DynamicDrawUsage);
      geometry.setAttribute(called, attribute);
      at[key] = attribute;
      laid.push({ a: attribute, range: { start: 0, count: 0 } });
    }
    geometry.setIndex(new THREE.BufferAttribute(index, 1));
    mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: { uHaze: { value: new THREE.Vector3(...haze) }, uTime: { value: 0 }, uPixel: { value: 0.001 }, uFine: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    mesh.name = name;
    mesh.frustumCulled = false; // laid anew each frame
    mesh.renderOrder = 5;
    scene.add(mesh);
  }

  /** Corner `c` of the next quad. */
  function corner(c, x, y, z, dx, dy, dz, sx, sy, kind, light, wide, most) {
    const i = quads * 4 + c;
    at.pos.setXYZ(i, x, y, z);
    at.along.setXYZ(i, dx, dy, dz);
    at.shape.setXYZW(i, sx, sy, kind, light);
    at.size.setXY(i, wide, most);
  }
  /** The `n` + 1 places of `line` from its `from`th, as a ribbon `wide` (`wide1` at its far end), as bright as `light(u, i)`, or `light` throughout. */
  function ribbon(line, from, n, wide, light, { kind = RIBBON, wide1 = wide, most = 3.4 } = {}) {
    let run = 0;
    for (let i = 0; i < n && quads < room; i++, quads++) {
      const o = (from + i) * 3, u = i / n, v = (i + 1) / n;
      const x = line[o], y = line[o + 1], z = line[o + 2], X = line[o + 3], Y = line[o + 4], Z = line[o + 5];
      const b = i > 0 ? o - 3 : o, e = i < n - 1 ? o + 6 : o + 3; // its corners lie square to the way through each end, as its neighbours' do
      const long = Math.sqrt((X - x) ** 2 + (Y - y) ** 2 + (Z - z) ** 2), l0 = typeof light === 'number' ? light : light(u, i), l1 = typeof light === 'number' ? light : light(v, i + 1);
      const w0 = wide + (wide1 - wide) * u, w1 = wide + (wide1 - wide) * v;
      for (let s = 0; s < 2; s++) {
        corner(s, x, y, z, X - line[b], Y - line[b + 1], Z - line[b + 2], s * 2 - 1, run, kind, l0, w0, most);
        corner(s + 2, X, Y, Z, line[e] - x, line[e + 1] - y, line[e + 2] - z, s * 2 - 1, run + long, kind, l1, w1, most);
      }
      run += long;
    }
  }
  /** A round of light at `p`, `r` across its half; with `seed` (0 to 1) a puff of gas. */
  function glow(p, r, light, seed = -1) {
    if (quads >= room || light <= 0.004) return;
    for (let c = 0; c < 4; c++) corner(c, p.x, p.y, p.z, 0, 0, 0, (c % 2) * 2 - 1, c < 2 ? -1 : 1, seed < 0 ? GLOW : PUFF + seed * 0.4, light, r, 0);
    quads++;
  }

  /** A small arc over a ball `r` round `p`, one shape for each `seed`. */
  function crawl(p, r, seed, light) {
    if (light <= 0.01) return;
    _d.set(rnd(seed, 1) - 0.5, rnd(seed, 2) - 0.5, rnd(seed, 3) - 0.5).normalize();
    across(_d, seed, 4, _x);
    _a.copy(p).addScaledVector(_d, r * 0.35).toArray(wire, 0);
    _b.copy(p).addScaledVector(_d, r * 0.3).addScaledVector(_x, r * (0.9 + 0.5 * rnd(seed, 8))).toArray(wire, 24);
    kink(wire, 0, 8, 0.24, seed);
    ribbon(wire, 0, 8, 0.07, light, { most: 1.5 });
  }

  return {
    ribbon, glow, crawl,
    /** Its mesh, made now if it was not. */
    ready() { if (!mesh) build(); return mesh; },
    /** Before a frame's light is laid: none of it yet. */
    begin() {
      if (!mesh) build();
      quads = 0;
    },
    /** All of this frame's is laid, at `time`. */
    end(time) {
      mesh.visible = quads > 0;
      mesh.geometry.setDrawRange(0, quads * 6);
      for (let i = 0; i < laid.length; i++) { // (the same range each frame: addUpdateRange would make one, and Math.hypot above makes one a call)
        const { a, range } = laid[i];
        range.start = 0;
        range.count = quads * 4 * a.itemSize;
        if (a.updateRanges[0] !== range) a.updateRanges.push(range); // (the renderer empties the list as it sends it)
        a.needsUpdate = true;
      }
      mesh.material.uniforms.uTime.value = time;
    },
    hide() { if (mesh) mesh.visible = false; },
    /** For `camera`, on a screen `heightPx` high. */
    draw(camera, heightPx) {
      if (!mesh?.visible) return;
      mesh.material.uniforms.uPixel.value = (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)) / (camera.zoom * heightPx);
      mesh.material.uniforms.uFine.value = heightPx / 900;
    },
    dispose() {
      if (!mesh) return;
      scene.remove(mesh);
      mesh.geometry.dispose();
      mesh.material.dispose();
      mesh = null;
    },
  };
}
