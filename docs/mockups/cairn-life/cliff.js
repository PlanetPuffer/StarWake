// On Cairn's cliff west of the port: the cargo lift on its two masts, and the town's water falling from its spout, twice.
import * as THREE from 'three';
import { LEVEL, brink, lowerBrink } from '../../../src/gen/baseplan.js';
import { P, hang, within } from '../../../src/render/base/parts.js';
import { LIT, crate, COATS, person } from './craft.js';
import { hall, lampAt, post } from './port.js';
import { ease, mix } from './movers.js';

const DEG = Math.PI / 180, LIFT = 103 * DEG, FALLS = 114 * DEG;
const frame = (a) => { const r = brink(a), yaw = Math.PI / 2 - a, at = [Math.cos(a) * r, LEVEL, Math.sin(a) * r]; return { yaw, at, put: ([x, y, z]) => [at[0] + x * Math.cos(yaw) + z * Math.sin(yaw), LEVEL + y, at[2] - x * Math.sin(yaw) + z * Math.cos(yaw)] }; };
export const LIFT_AT = frame(LIFT), FALLS_AT = frame(FALLS);
const DOWN = 97, FACE = 50;

/** The lift: a bridge from the brink to two lattice masts, a car on each, and its depot on the lower table. */
export function lift(c, m) {
  const { yaw, at, put } = LIFT_AT;
  within(c, at, yaw, () => {
    const { s } = c;
    s.box([26, 2.4, FACE + 16], [0, -1.6, FACE / 2 - 14], P.white, { cap: P.floor, cut: 2 }); for (const e of [-1, 1]) { s.box([1, 1.4, FACE + 10], [e * 12.6, 0.8, FACE / 2 - 14], P.rose); s.rod([e * 9, -2, FACE * 0.55], [e * 8, -44, 14], 1.5, P.white, 2.2, 6); }
    for (const e of [-1, 1]) { // a mast: four legs, its braces, its head
      for (const x of [-5.4, 5.4]) for (const z of [-1.4, 1.4]) s.rod([e * 8 + x, -DOWN - 6, FACE - 2 + z], [e * 8 + x, 12, FACE - 2 + z], 0.42, P.rose, 0.42, 4);
      for (let k = 0; k < 14; k++) { const y = -DOWN + k * 7.6; for (const x of [-5.4, 5.4]) s.rod([e * 8 + x, y, FACE - 3.4], [e * 8 + x, y + 7.6, FACE - 0.6], 0.2, P.rose, 0.2, 3); s.rod([e * 8 - 5.4, y, FACE - 3.4], [e * 8 + 5.4, y + (k % 2 ? 7.6 : 0), FACE - 3.4], 0.2, P.rose, 0.2, 3); }
      lampAt(c, [e * 14.4, 13, FACE - 2], LIT.warm, 9, 1);
    }
    s.box([31, 5, 9], [0, 12, FACE - 2], P.patch, { cut: 1.4, top: [0.94, 0.7], cap: P.floor }); s.box([31.6, 1, 9.4], [0, 13.2, FACE - 2], P.rose, { cut: 1.4 }); s.box([9, 6, 9], [0, 0.8, FACE - 17], P.windows, { cut: 1, cap: P.edge });
    for (const x of [-1, 1]) { post(c, [x * 12, 0.8, 8], 5); post(c, [x * 12, 0.8, 26], 5); }
    s.box([40, 9, 26], [0, -DOWN - 9, FACE + 3], P.rock, { cut: 5, cap: P.stone }); hall(c, [-31, -DOWN - 2, FACE - 4], [18, 11, 18], 0.3, { ribs: 2 }); for (let k = 0; k < 5; k++) crate(c, [20 + (k % 3) * 5, -DOWN + (k > 2 ? 3.2 : 0), FACE - 2 + (k % 2)], [4.4, 3.2, 7], k * 3); for (const e of [-1, 1]) post(c, [e * 17, -DOWN, FACE + 12], 7);
    hang(c, [-13, -1.4, 2], [-13, -1.4, 30], 8, 0.5);
  });
  m.shape('lift car', (d, limb) => { d.s.box([10, 1.2, 12], [0, 0, 6.4], P.edge, { cap: P.floor }); d.s.box([10.4, 0.7, 12.4], [0, 0.3, 6.4], P.rose); for (const x of [-4.7, 4.7]) { d.s.box([0.5, 7, 0.8], [x, 0.5, 0.6], P.steel); d.s.rod([x, 7.4, 0.6], [x, 1, 11.8], 0.2, P.steel, 0.2, 4); d.s.box([0.3, 0.3, 11], [x, 2, 6.6], P.metal); } crate(d, [-2, 1.2, 5.4], [4, 3.2, 7], 0); crate(d, [2.4, 1.2, 6], [3.6, 2.8, 6], 2); within(d, [0, 1.2, 11], 2, () => person(d, limb, COATS[3])); d.s.box([0.8, 0.8, 0.8], [0, 7.6, 0.6], LIT.amber); });
  const go = (u) => ease((u - 0.1) / 0.32) - ease((u - 0.6) / 0.32);
  for (const e of [-1, 1]) m.add('lift car', (u) => ({ at: put([e * 8, mix(-DOWN, -0.6, e < 0 ? go(u) : 1 - go(u)), FACE - 0.4]), yaw }), { period: 34 });
}

/** The spout and its pools. */
export function spout(c) {
  within(c, FALLS_AT.at, FALLS_AT.yaw, () => {
    const { s } = c;
    s.sweep((t) => ({ x: 0, y: -8 - t * 1.5, z: -8 + 52 * t, nx: 1, nz: 0 }), [[8, -3], [8.6, 3.4], [6.6, 3.4], [6.4, 0], [-6.4, 0], [-6.6, 3.4], [-8.6, 3.4], [-8, -3], [0, -7], [8, -3]], [P.white, P.edge, P.rose, P.cool, P.rose, P.edge, P.white, P.shell, P.shell], { steps: 6, ends: P.rose });
    for (const e of [-1, 1]) { s.rod([e * 5, -14, 30], [e * 7, -52, 16], 1.6, P.white, 2.6, 6); lampAt(c, [e * 7.6, -5.4, 42], LIT.warm, 9); }
    s.box([26, 22, 10], [0, -19, 2], P.rock, { cut: 3, top: [0.8, 0.7], cap: P.green }); s.box([19, 5, 8], [0, -5, 5], P.rose, { cut: 2, cap: P.edge });
    s.lathe([0, -DOWN - 6, 54], [[21, 0], [19, 5.4], [17, 6.2], [16, 5], [0.01, 5]], [P.rock, P.moss, P.edge, P.rock], { seg: 11, sx: 1.1 });
  });
}
/** The water, one draw: the sheets fall in the shader, and so does the spray at each foot. */
export function water(noise) {
  const pos = [], look = [], index = [], { put } = FALLS_AT, quad = (a, b, d, e) => { const n = pos.length / 3; for (const [p, l] of [a, b, d, e]) { pos.push(...p); look.push(...l); } index.push(n, n + 1, n + 2, n, n + 2, n + 3); };
  const edge = lowerBrink(FALLS) - brink(FALLS), sheet = (half, from, to, reach, foot, layers) => { for (let q = 0; q < layers; q++) for (let i = 0; i < 14; i++) for (let k = 0; k < 4; k++) { const at = (x, t) => { const y = mix(from[0], to, t), z = from[1] + reach * Math.sqrt(t) - q * 1.6 + Math.cos(x * 1.4) * 1.2; return [put([x * half * (1 + t * 0.35), y, z]), [x, t * (from[0] - to), q, foot]]; }; const [x0, x1, t0, t1] = [k / 2 - 1, (k + 1) / 2 - 1, i / 14, (i + 1) / 14]; quad(at(x0, t0), at(x1, t0), at(x1, t1), at(x0, t1)); } };
  sheet(6, [-9.4, 43.6], -DOWN - 0.6, 12, 1, 2); sheet(8, [-DOWN - 1.4, edge + 2], -DOWN - 86, 14, 1, 2);
  for (const [y0, z0, z1, half] of [[-8.4, 4, 44, 6], [-DOWN - 0.7, 41, edge + 3, 8]]) quad([put([-half, y0, z0]), [-1, 0, 3, 0]], [put([half, y0, z0]), [1, 0, 3, 0]], [put([half, y0 - 0.9, z1]), [1, z1 - z0, 3, 0]], [put([-half, y0 - 0.9, z1]), [-1, z1 - z0, 3, 0]]);
  const spray = (y, z, wide, n) => { for (let i = 0; i < n; i++) { const p = put([(i / (n - 1) - 0.5) * wide, y, z + (i % 3) * 3]); for (const [a, b] of [[[-1, -1], 0], [[1, -1], 0], [[1, 1], 0], [[-1, 1], 0]]) { pos.push(...p); look.push(a[0] + 10, a[1], 9, i + b); } const k = pos.length / 3 - 4; index.push(k, k + 1, k + 2, k, k + 2, k + 3); } };
  spray(-DOWN + 2, 54, 18, 9); spray(-DOWN - 82, edge + 18, 26, 10);
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('look', new THREE.Float32BufferAttribute(look, 4)); g.setIndex(index);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: { value: 0 }, uNoise: { value: noise }, uDusk: { value: 0 }, uFogTone: { value: new THREE.Color() } },
    vertexShader: `attribute vec4 look; varying vec4 vLook; varying float vFar, vAge; uniform float uTime;
      void main() { vLook = look; vec3 p = position; vAge = 0.0; vec4 v;
        if (look.z > 8.0) { vAge = fract(uTime * 0.22 + look.w * 0.37); p.y += vAge * 13.0; v = viewMatrix * vec4(p, 1.0); v.xy += (look.xy - vec2(10.0, 0.0)) * mix(3.0, 12.0, vAge); } else v = viewMatrix * vec4(p, 1.0);
        vFar = length(v.xyz); gl_Position = projectionMatrix * v; }`,
    fragmentShader: `uniform sampler2D uNoise; uniform float uTime, uDusk; uniform vec3 uFogTone; varying vec4 vLook; varying float vFar, vAge;
      void main() { vec3 c = vec3(0.47, 0.53, 0.58); float a;
        if (vLook.z > 8.0) { vec2 q = vLook.xy - vec2(10.0, 0.0); float n = texture2D(uNoise, q * 0.05 + vLook.w * 0.3).r; a = 0.3 * smoothstep(1.0, 0.1, length(q)) * smoothstep(0.25, 0.65, n) * smoothstep(0.0, 0.2, vAge) * (1.0 - vAge); }
        else if (vLook.z > 2.0) { float n = texture2D(uNoise, vec2(vLook.x * 0.09, vLook.y * 0.02 - uTime * 0.12)).r; c = mix(vec3(0.1, 0.24, 0.3), vec3(0.42, 0.5, 0.55), smoothstep(0.52, 0.72, n)); a = 0.9; }
        else { float v = vLook.y, s = texture2D(uNoise, vec2(vLook.x * 0.16 + vLook.z * 0.31, sqrt(v + 4.0) * 0.075 - uTime * 0.13)).r, f = texture2D(uNoise, vec2(vLook.x * 0.4 + 0.5, sqrt(v + 4.0) * 0.16 - uTime * 0.27)).g;
          a = smoothstep(0.3, 0.62, s * 0.75 + f * 0.35 + 0.12 * (1.0 - vLook.z)) * smoothstep(1.0, 0.72, abs(vLook.x) + 0.22 * (f - 0.5)) * 0.94; c = mix(vec3(0.22, 0.34, 0.42), c, smoothstep(0.35, 0.7, f + 0.004 * v)); }
        c *= 1.0 - 0.72 * uDusk; gl_FragColor = vec4(mix(c, uFogTone, smoothstep(700.0, 2150.0, vFar)), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
  mesh.name = 'water'; mesh.frustumCulled = false; mesh.renderOrder = 7;
  return mesh;
}
