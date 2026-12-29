// The light and the paint of the mockup, over the game's own renderer. Every lamp, fire and torch of a place is worked out
// once into a grid of light (createField): any number of them then costs a surface one more texture read, and the haze a few.
import * as THREE from 'three';
import { panelMap } from '../../../src/render/kitship.js';
import { shapes } from './shapes.js';

const RANGE = 10; // the brightest light the grid holds
/** What everything drawn here shares: the hour, the haze, the grid. */
export const U = {
  uField: { value: null }, uLow: { value: new THREE.Vector3() }, uSize: { value: new THREE.Vector3(1, 1, 1) }, uLamps: { value: 1 }, uTime: { value: 0 },
  uSunWay: { value: new THREE.Vector3(0.5, 0.1, -0.6).normalize() }, uSunTone: { value: new THREE.Color(1, 0.6, 0.3) }, uHigh: { value: new THREE.Color() }, uLowSky: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() },
  uUpper: { value: new THREE.Color(0.3, 0.3, 0.35) }, uUnder: { value: new THREE.Color(0.12, 0.1, 0.08) }, uHaze: { value: new THREE.Vector3(1 / 2600, 0, 0) }, uNight: { value: 0 }, uSpace: { value: 0 }, uShare: { value: 1 },
};
const NOISE = /* glsl */ `
float h3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
float fbm(vec3 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * n3(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }`;
const AIR = /* glsl */ `
uniform sampler3D uField; uniform vec3 uLow, uSize, uSunWay, uSunTone, uHigh, uLowSky, uGlow, uUpper, uUnder, uHaze; uniform float uLamps, uTime, uNight, uSpace, uShare;
${NOISE}
vec4 gridAt(vec3 p) { vec3 q = (p - uLow) / uSize; vec4 v = texture(uField, q); vec3 e = smoothstep(vec3(0.0), vec3(0.04), q) * smoothstep(vec3(0.0), vec3(0.04), 1.0 - q); return vec4(v.rgb * v.rgb * ${RANGE.toFixed(1)} * e.x * e.y * e.z * uLamps, v.a); }
vec3 skyAt(vec3 d, float sharp) {
  float sun = max(dot(d, uSunWay), 0.0);
  if (uSpace > 0.5) { // dust in the dark: brown banks lit from the sun's side, stars where it is thin
    float f = fbm(d * 2.1 + 17.3), g = fbm(d * 6.3 + f * 2.2 + 11.0), bank = smoothstep(0.42, 0.74, f * 0.5 + g * 0.6), lane = smoothstep(0.52, 0.72, fbm(d * 3.7 + 31.0 + g));
    vec3 c = uHigh + uLowSky * bank * (0.35 + 1.1 * g) * (1.0 - 0.75 * lane) + uGlow * (0.12 * pow(sun, 3.0) * (0.5 + bank) + 0.55 * pow(sun, 24.0) + 1.1 * pow(sun, 300.0));
    vec3 q = d * 210.0, i = floor(q); float s = h3(i + 0.5);
    c += sharp * step(0.9965, s) * smoothstep(0.32, 0.0, length(fract(q) - 0.5)) * (1.0 - 0.8 * bank) * vec3(1.0, 0.86, 0.72) * 1.6 * fract(s * 7919.0);
    return c + sharp * uSunTone * 26.0 * smoothstep(0.99965, 0.9998, sun);
  }
  float up = max(d.y, 0.0), smoke = fbm(vec3(d.xz / (up + 0.16) * 0.75, uTime * 0.012)), bar = fbm(vec3(atan(d.x, d.z) * 3.0, d.y * 17.0 + smoke, 4.0));
  vec3 c = mix(uLowSky, uHigh, 1.0 - exp(-up * 3.4));
  c *= 0.62 + 0.85 * smoothstep(0.25, 0.72, smoke);
  c = mix(c, uLowSky * 0.42, smoothstep(0.5, 0.75, bar) * exp(-up * 5.0) * 0.75);
  c += uGlow * (0.4 * pow(sun, 5.0) + 0.7 * pow(sun, 40.0)) * (0.55 + 0.6 * smoke);
  c += sharp * uSunTone * 9.0 * smoothstep(0.99885, 0.9991, sun) * (1.0 - 0.8 * smoothstep(0.52, 0.66, bar));
  vec3 q = d * 190.0, i = floor(q); float s = h3(i + 0.5);
  return c + sharp * uNight * step(0.9975, s) * smoothstep(0.3, 0.0, length(fract(q) - 0.5)) * smoothstep(0.62, 0.35, smoke) * smoothstep(0.12, 0.4, up) * vec3(0.9, 0.85, 0.8) * 0.8;
}
/** What the haze between the eye and \`p\` does to \`c\`: uHaze is how thick, how fast it thins upward, and how much of the lamps' light it catches. */
vec3 hazed(vec3 c, vec3 p, float far) {
  vec3 d = p - cameraPosition; float l = min(length(d), far); vec3 w = d / max(length(d), 1e-3);
  float thick = uHaze.y > 0.0 ? (abs(w.y) > 1e-4 ? (exp(-max(cameraPosition.y, 0.0) * uHaze.y) - exp(-max(cameraPosition.y + w.y * l, 0.0) * uHaze.y)) / (w.y * uHaze.y) : l * exp(-max(cameraPosition.y, 0.0) * uHaze.y)) : l;
  float a = 1.0 - exp(-thick * uHaze.x);
  if (uSpace > 0.5) a = min(a, 0.62);
  vec3 air = skyAt(normalize(vec3(w.x, uSpace > 0.5 ? w.y : max(w.y, 0.05), w.z)), 0.0), lit = vec3(0.0);
  if (uHaze.z > 0.0) { float s = min(l, 620.0), j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); for (int i = 0; i < 14; i++) { float t = s * (float(i) + j) / 14.0; lit += gridAt(cameraPosition + w * t).rgb * exp(-t * uHaze.x); } lit *= s / 14.0 * uHaze.z; }
  return c * (1.0 - a) + air * a + lit;
}`;

/** The one paint of every shape: its colour, plates, rust and grime, the sky's light, and the grid's. */
export function scrapMaterial() {
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.7, metalness: 0.12 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, { uPanels: { value: panelMap() } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec3 color, edge; attribute vec4 aFin, aTint; varying vec3 vPaint, vRim, vOwn, vWay, vAt, vFace; varying vec4 vFin; varying float vSeed;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vPaint = aFin.x > 0.5 && aFin.x < 1.5 ? aTint.rgb : color; vRim = edge; vFin = aFin; vSeed = aTint.w; vOwn = position; vWay = normal;
vAt = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz; mat3 stood = mat3(modelMatrix * instanceMatrix); vFace = normalize(stood * (normal / vec3(dot(stood[0], stood[0]), dot(stood[1], stood[1]), dot(stood[2], stood[2]))));`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vPaint, vRim, vOwn, vWay, vAt, vFace; varying vec4 vFin; varying float vSeed; uniform sampler2D uPanels;\n${AIR}`)
      .replace('#include <map_fragment>', `
        vec3 own = vOwn + vSeed * 37.0, face = normalize(vFace) * (gl_FrontFacing ? 1.0 : -1.0), w = abs(vWay), g = own / vFin.w;
        vec2 gx = w.x > w.y && w.x > w.z ? g.zy : w.y > w.z ? g.zx : g.xy;
        vec3 dx = dFdx(g), dy = dFdy(g); vec2 ax = w.x > w.y && w.x > w.z ? dx.zy : w.y > w.z ? dx.zx : dx.xy, ay = w.x > w.y && w.x > w.z ? dy.zy : w.y > w.z ? dy.zx : dy.xy;
        float kind = vFin.x, panel = textureGrad(uPanels, gx, ax, ay).g, big = fbm(own / vFin.w * 2.2), fine = n3(own * 0.9) * 0.6 + n3(own * 2.7) * 0.4, run = n3(vec3(own.x * 0.5, vAt.y * 0.035, own.z * 0.5));
        vec3 paint = vPaint;
        if (kind > 3.5) { vec3 c = floor(own / 2.6); float q = h3(c); paint = mix(vec3(0.42, 0.33, 0.22), q < 0.3 ? vec3(0.42, 0.13, 0.05) : q < 0.5 ? vec3(0.1, 0.17, 0.2) : vec3(0.5, 0.42, 0.3), step(0.35, h3(c + 5.0))); }
        else {
          paint *= panel * (0.72 + 0.5 * big);
          float rust = smoothstep(0.53, 0.78, big * 0.72 + run * 0.3 + fine * 0.14 + (1.0 - panel) * 0.35);
          paint = mix(paint, mix(vec3(0.13, 0.05, 0.022), vec3(0.34, 0.14, 0.05), fine), rust * 0.82);
          paint *= mix(1.0, 0.5, smoothstep(0.55, 0.8, run) * (1.0 - abs(face.y)));
          float rim = min(vRim.x, min(vRim.y, vRim.z)); paint = mix(paint, vec3(0.42, 0.33, 0.25), (1.0 - smoothstep(0.004, 0.05, rim)) * step(0.42, fine) * 0.55);
        }
        float open = clamp(vFin.y, 0.0, 1.0);
        diffuseColor.rgb = kind > 1.5 && kind < 3.5 ? vec3(0.03) : paint;`)
      .replace('#include <emissivemap_fragment>', `
        vec4 near = gridAt(vAt + face * 7.0); float sky = mix(1.0, near.a, uShare) * open;
        totalEmissiveRadiance += paint * (mix(uUnder, uUpper, 0.5 + 0.5 * face.y) * sky + near.rgb * (0.35 + 0.65 * open));
        totalEmissiveRadiance += paint * uGlow * 0.14 * pow(max(dot(face, uSunWay) * 0.5 + 0.5, 0.0), 2.0) * sky;
        if (kind > 1.5 && kind < 2.5) { float on = h3(vec3(vFin.z, vSeed * 91.7, 3.0)), lit = step(0.3, on) * (0.35 + 0.65 * fract(on * 13.0)); totalEmissiveRadiance = mix(vec3(1.0, 0.42, 0.12), vec3(1.0, 0.7, 0.38), fract(on * 29.0)) * (0.03 + 2.6 * lit * mix(0.6, 1.0, clamp(uLamps, 0.0, 1.0))); }
        if (kind > 2.5 && kind < 3.5) totalEmissiveRadiance = vec3(1.0, 0.3, 0.06) * (2.2 + 1.2 * n3(own * 0.6 + uTime * 0.7));`)
      .replace('#include <opaque_fragment>', `outgoingLight = hazed(outgoingLight, vAt, 1e5);\n#include <opaque_fragment>`);
  };
  return m;
}

/** The sky round the eye. */
export function sky() {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.ShaderMaterial({
    uniforms: U, side: THREE.BackSide, depthWrite: false, depthTest: false, vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position * 100.0, 1.0); }',
    fragmentShader: `varying vec3 vD; ${AIR} void main() { vec3 d = normalize(vD), c = skyAt(d, 1.0); gl_FragColor = vec4(uSpace > 0.5 ? c : hazed(c, cameraPosition + d * 620.0, 620.0) * 0.35 + c * 0.65, 1.0); }`,
  }));
  m.frustumCulled = false; m.renderOrder = -10;
  return m;
}

/** The Breaking Shore's ground, `height(x, z)` over [cx, cz], and the sea it runs down into at y = 0: mud, drag marks down to the water, wet pools with an oily skin, slag still hot (`slag`: [x, z, radius, heat]). */
export function ground(height, [cx, cz], half, slag, cells = 420) {
  const g = new THREE.PlaneGeometry(half * 2, half * 2, cells, cells).rotateX(-Math.PI / 2).translate(cx, 0, cz), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)));
  g.computeVertexNormals();
  const uSlag = { value: Array.from({ length: 12 }, (_, i) => new THREE.Vector4(...(slag[i] ?? [0, 0, 1, 0]))) };
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, { uSlag });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt, vFace;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position; vFace = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vAt, vFace; uniform vec4 uSlag[12];\n${AIR}`)
      .replace('#include <map_fragment>', `
        vec3 face = normalize(vFace), q = vec3(vAt.xz * 0.01, 0.0); float big = fbm(q * 0.8), mid = fbm(q * 5.0), fine = n3(vec3(vAt.xz * 0.45, 0.0));
        float tr = n3(vec3(vAt.z * 0.11 + 1.5 * n3(vec3(vAt.xz * 0.006, 2.0)), vAt.x * 0.0035, 8.0)), track = smoothstep(0.62, 0.76, tr) * smoothstep(-160.0, 60.0, vAt.x + 260.0);
        vec3 paint = mix(vec3(0.125, 0.11, 0.098), vec3(0.26, 0.22, 0.18), mid * 0.7 + fine * 0.3); paint = mix(paint, vec3(0.2, 0.1, 0.05), smoothstep(0.5, 0.72, fbm(q * 2.3 + 9.0)) * 0.7); paint *= 1.0 - 0.5 * track;
        float pool = smoothstep(0.55, 0.6, big * 0.7 + mid * 0.18 + track * 0.12 + 0.2 * smoothstep(7.0, 0.0, vAt.y)) * smoothstep(0.9, 0.99, face.y);
        float hot = 0.0; for (int i = 0; i < 12; i++) { float d = distance(vAt.xz, uSlag[i].xy) / uSlag[i].z; hot += uSlag[i].w * smoothstep(1.0, 0.1, d + 0.5 * (mid - 0.5)); }
        diffuseColor.rgb = mix(paint, vec3(0.012, 0.011, 0.012), pool);`)
      .replace('#include <emissivemap_fragment>', `
        vec4 near = gridAt(vAt + face * 8.0); float shut = mix(1.0, near.a, 0.85);
        totalEmissiveRadiance += diffuseColor.rgb * (uUpper * shut + near.rgb * 1.1);
        vec3 eye = normalize(vAt - cameraPosition), back = reflect(eye, normalize(face + vec3(0.03 * (n3(vec3(vAt.xz * 0.3, uTime * 0.4)) - 0.5), 0.0, 0.03 * (n3(vec3(vAt.zx * 0.3, 4.0)) - 0.5)))); back.y = abs(back.y);
        float fres = 0.05 + 0.95 * pow(1.0 - max(dot(-eye, face), 0.0), 4.0), skin = fbm(q * 9.0 + 3.0) * 9.0;
        vec3 oil = 0.5 + 0.5 * cos(vec3(0.0, 2.1, 4.2) + skin);
        totalEmissiveRadiance += (pool + 0.16 * smoothstep(9.0, 0.0, vAt.y)) * fres * (skyAt(back, 0.0) * mix(vec3(1.0), 0.55 + 0.9 * oil, 0.35) * shut + gridAt(vAt + back * 34.0).rgb * 0.5 + gridAt(vAt + back * 90.0).rgb * 0.35);
        float crack = pow(1.0 - abs(2.0 * fbm(vec3(vAt.xz * 0.075, uTime * 0.02)) - 1.0), 7.0); totalEmissiveRadiance += hot * vec3(1.0, 0.24, 0.035) * (0.16 + 3.4 * crack);`)
      .replace('#include <opaque_fragment>', 'outgoingLight = hazed(outgoingLight, vAt, 1e5);\n#include <opaque_fragment>');
  };
  const land = new THREE.Mesh(g, m); land.receiveShadow = true;
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: U, vertexShader: 'varying vec3 vAt; void main() { vAt = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }',
    fragmentShader: `varying vec3 vAt; ${AIR} void main() {
      vec3 eye = normalize(vAt - cameraPosition); float far = length(vAt - cameraPosition), calm = 1.0 / (1.0 + far * 0.004); vec2 w = vAt.xz * 0.045;
      vec3 n = normalize(vec3((n3(vec3(w, uTime * 0.35)) - 0.5 + 0.5 * (n3(vec3(w * 3.7, uTime * 0.6)) - 0.5)) * 0.34 * calm, 1.0, (n3(vec3(w.yx + 9.0, uTime * 0.3)) - 0.5 + 0.5 * (n3(vec3(w.yx * 3.3, uTime * 0.5)) - 0.5)) * 0.34 * calm)), back = reflect(eye, n); back.y = abs(back.y) + 0.02;
      float f = 0.04 + 0.96 * pow(1.0 - max(dot(-eye, n), 0.0), 4.0);
      vec3 c = vec3(0.012, 0.013, 0.013) * uUpper * 2.0 + f * (skyAt(normalize(back), 0.35) + gridAt(vAt + back * 50.0).rgb * 0.4 + gridAt(vAt + back * 140.0).rgb * 0.3);
      gl_FragColor = vec4(hazed(c, vAt, 1e5), 1.0); }`,
  }));
  sea.position.set(cx, 0, cz);
  return { land, sea };
}

/** A place being put together: `add(shape, position, { turn, size, tint })` stands a shape there, `lamp` a light with no shape; `build()` makes its meshes. */
export function createPlace() {
  const stood = new Map(), lamps = [], all = shapes(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const add = (name, at, { turn = [0, 0, 0], quat = null, size = 1, tint = 0x8a8070, dark = false } = {}) => {
    if (!all[name]) throw new Error(`no shape "${name}"`);
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...at), quat ?? q.setFromEuler(e.set(...turn, 'YXZ')).clone(), Array.isArray(size) ? new THREE.Vector3(...size) : new THREE.Vector3(size, size, size));
    const list = stood.get(name) ?? []; stood.set(name, list); list.push({ m, tint, seed: Math.abs(Math.sin(at[0] * 12.9 + at[1] * 78.2 + at[2] * 37.7)) % 1 });
    if (!dark) for (const [x, y, z, color, power, reach] of all[name].lamps) lamps.push({ at: new THREE.Vector3(x, y, z).applyMatrix4(m), color, power, reach });
    return m;
  };
  const lamp = (at, color, power, reach = 60) => lamps.push({ at: new THREE.Vector3(...at), color, power, reach });
  function build(material) {
    const group = new THREE.Group(), c = new THREE.Color(); let triangles = 0;
    for (const [name, list] of stood) {
      const { geometry } = all[name], g = new THREE.BufferGeometry();
      for (const [n, a] of Object.entries(geometry.attributes)) g.setAttribute(n, a);
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(({ tint, seed }) => { c.set(tint); return [c.r, c.g, c.b, seed]; })), 4));
      const mesh = new THREE.InstancedMesh(g, material, list.length); mesh.name = name; mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
      list.forEach(({ m }, i) => mesh.setMatrixAt(i, m)); group.add(mesh); triangles += (geometry.attributes.position.count / 3) * list.length;
    }
    return { group, triangles: Math.round(triangles), draws: stood.size };
  }
  return { add, lamp, lamps, stood, build };
}

/** The grid of light of `place` between `low` and `high`, `cell` across: what its lamps throw, held off by what stands between, and how open each place is to the sky (its alpha). */
export function createField(place, low, high, cell) {
  const [nx, ny, nz] = [0, 1, 2].map((i) => Math.ceil((high[i] - low[i]) / cell)), n = nx * ny * nz, solid = new Uint8Array(n), light = new Float32Array(n * 3), all = shapes(), v = new THREE.Vector3(), c = new THREE.Color();
  const cellOf = (p) => { const x = Math.floor((p.x - low[0]) / cell), y = Math.floor((p.y - low[1]) / cell), z = Math.floor((p.z - low[2]) / cell); return x < 0 || y < 0 || z < 0 || x >= nx || y >= ny || z >= nz ? -1 : x + nx * (y + ny * z); };
  for (const [name, list] of place.stood) {
    const p = all[name].geometry.attributes.position, marks = [];
    for (let t = 0; t < p.count; t += 3) { const [a, b, d] = [0, 1, 2].map((i) => new THREE.Vector3().fromBufferAttribute(p, t + i)), m = Math.max(1, Math.min(12, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(d), d.distanceTo(a)) / cell * 1.4))); for (let i = 0; i < m; i++) for (let j = 0; j < m - i; j++) { const u = (i + 0.33) / m, w = (j + 0.33) / m; marks.push(new THREE.Vector3().addScaledVector(a, u).addScaledVector(b, w).addScaledVector(d, 1 - u - w)); } }
    const seen = new Set(), few = marks.filter((m) => { const k = `${Math.round(m.x / cell * 1.5)},${Math.round(m.y / cell * 1.5)},${Math.round(m.z / cell * 1.5)}`; return seen.has(k) ? false : seen.add(k); });
    for (const { m } of list) for (const mark of few) { const i = cellOf(v.copy(mark).applyMatrix4(m)); if (i >= 0) solid[i] = Math.min(255, solid[i] + 1); }
  }
  for (const { at, color, power, reach } of place.lamps) {
    c.set(color); const R = Math.ceil(reach / cell), [cx, cy, cz] = [(at.x - low[0]) / cell - 0.5, (at.y - low[1]) / cell - 0.5, (at.z - low[2]) / cell - 0.5];
    for (let z = Math.max(0, Math.ceil(cz - R)); z <= Math.min(nz - 1, cz + R); z++) for (let y = Math.max(0, Math.ceil(cy - R)); y <= Math.min(ny - 1, cy + R); y++) for (let x = Math.max(0, Math.ceil(cx - R)); x <= Math.min(nx - 1, cx + R); x++) {
      const [dx, dy, dz] = [x - cx, y - cy, z - cz], d = Math.hypot(dx, dy, dz) * cell; if (d > reach) continue;
      let left = (power * (1 - (d / reach) ** 2) ** 2) / (1 + (d / (reach * 0.2)) ** 2);
      const steps = Math.floor(d / cell); for (let s = 2; s < steps - 1; s++) { const f = s / steps; if (solid[Math.round(cx + dx * f) + nx * (Math.round(cy + dy * f) + ny * Math.round(cz + dz * f))]) left *= 0.45; }
      const i = (x + nx * (y + ny * z)) * 3; light[i] += c.r * left; light[i + 1] += c.g * left; light[i + 2] += c.b * left;
    }
  }
  // How open to the sky: the share of five ways up that get clear, softened over the cells round it.
  const open = new Float32Array(n), WAYS = [[0, 1, 0], [0.8, 0.7, 0], [-0.8, 0.7, 0], [0, 0.7, 0.8], [0, 0.7, -0.8]];
  for (let z = 0, i = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++, i++) {
    let sum = 0;
    for (const [a, b, d] of WAYS) { let clear = 1; for (let s = 1.6; s < 14; s += 1.3) { const X = Math.round(x + a * s), Y = Math.round(y + b * s), Z = Math.round(z + d * s); if (X < 0 || Z < 0 || Y >= ny || X >= nx || Z >= nz) break; if (solid[X + nx * (Y + ny * Z)]) clear *= 0.5; } sum += clear; }
    open[i] = 0.12 + 0.88 * (sum / WAYS.length);
  }
  const data = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) data[i * 4 + k] = Math.min(255, Math.sqrt(light[i * 3 + k] / RANGE) * 255); data[i * 4 + 3] = open[i] * 255; }
  const map = new THREE.Data3DTexture(data, nx, ny, nz); map.format = THREE.RGBAFormat; map.minFilter = map.magFilter = THREE.LinearFilter; map.wrapS = map.wrapT = map.wrapR = THREE.ClampToEdgeWrapping; map.needsUpdate = true;
  const use = () => { U.uField.value = map; U.uLow.value.set(...low); U.uSize.value.set(nx * cell, ny * cell, nz * cell); };
  return { use, solid: (p) => { const i = cellOf(p); return i >= 0 && solid[i] > 0; }, cells: n };
}

/** Soft puffs that face the eye: smoke lit by the grid and the sky. `list`: { at, size, dark, spin, drift } ; `place(i, t)` moves one. */
export function smoke(list) {
  const g = new THREE.InstancedBufferGeometry(), quad = new THREE.PlaneGeometry(1, 1); g.index = quad.index; g.setAttribute('position', quad.attributes.position); g.setAttribute('uv', quad.attributes.uv); g.instanceCount = list.length;
  const at = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 4), 4), way = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 4), 4); g.setAttribute('aAt', at); g.setAttribute('aWay', way);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 aAt, aWay; varying vec2 vUv; varying vec4 vLit; varying vec3 vAt; varying float vSeed, vThin; ${AIR.replace(/gl_FragCoord\.xy/g, 'vec2(0.0)')}
      void main() { vUv = uv * 2.0 - 1.0; float c = cos(aWay.x), s = sin(aWay.x); vec2 q = mat2(c, s, -s, c) * position.xy * aAt.w; vec4 mv = viewMatrix * vec4(aAt.xyz, 1.0); mv.xy += q; vAt = aAt.xyz; vSeed = aWay.w; vThin = aWay.y * smoothstep(aAt.w * 0.12, aAt.w * 0.75, -mv.z);
        vLit = vec4(gridAt(aAt.xyz).rgb * 0.5 + gridAt(aAt.xyz - vec3(0.0, aAt.w * 0.3, 0.0)).rgb * 0.5, aWay.z); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec2 vUv; varying vec4 vLit; varying vec3 vAt; varying float vSeed, vThin; ${AIR}
      void main() { float r = length(vUv), f = fbm(vec3(vUv * 1.9 + vSeed * 17.0, vSeed * 9.0 + uTime * 0.05)), a = smoothstep(1.0, 0.25, r + (0.5 - f) * 1.3) * vThin; if (a < 0.004) discard;
        vec3 soot = mix(vec3(0.05, 0.045, 0.042), vec3(0.33, 0.27, 0.22), vLit.a) * (0.6 + 0.8 * f); vec3 c = soot * (uUpper * 1.1 + uGlow * 0.55 * pow(max(dot(normalize(vAt - cameraPosition), uSunWay), 0.0), 3.0) + vLit.rgb * 1.5);
        gl_FragColor = vec4(hazed(c, vAt, 1e5), a); }`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 5;
  const spots = list.map((o) => ({ ...o }));
  /** Moved to time `t` and set far to near for `eye`. */
  mesh.userData.set = (t, eye) => {
    for (const s of spots) { s.move?.(s, t); s.far = (s.at[0] - eye.x) ** 2 + (s.at[1] - eye.y) ** 2 + (s.at[2] - eye.z) ** 2; }
    spots.sort((a, b) => b.far - a.far);
    spots.forEach((s, i) => { at.setXYZW(i, ...s.at, s.size); way.setXYZW(i, s.spin, s.thin, s.pale, s.seed); }); at.needsUpdate = way.needsUpdate = true;
  };
  return mesh;
}
