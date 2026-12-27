// On Cairn's brink south of the town: the cargo lift on its two masts, down to the lower table, and the town's water falling from its
// spout, twice. What stands is a piece of the base (build.js), and so solid; the cars and the water are life.js's.
import * as THREE from 'three';
import { CLIFF, LEVEL, brink, lowerBrink } from '../../gen/baseplan.js';
import { LIT, crate } from './craft.js';
import { ease } from './movers.js';
import { P, hall, hang, lampAt, mix, within } from './parts.js';
import { TAU } from './soup.js';

/** A place on the brink: `at`, and `yaw`, whose +z looks out over the drop; `put` a point of it. */
const place = (a) => {
  const r = brink(a), yaw = Math.PI / 2 - a, at = [Math.cos(a) * r, LEVEL, Math.sin(a) * r];
  return { yaw, at, put: ([x, y, z]) => [at[0] + x * Math.cos(yaw) + z * Math.sin(yaw), LEVEL + y, at[2] - x * Math.sin(yaw) + z * Math.cos(yaw)] };
};
const LIFT = place(CLIFF.lift), FALLS = place(CLIFF.falls);
const DOWN = 97, FACE = 66; // the lower table under the brink, and how far out the masts stand
const FOG = [700, 2150], post = (c, [x, y, z], h) => { c.s.rod([x, y, z], [x, y + h, z], 0.22, P.edge, 0.14, 4); lampAt(c, [x, y + h, z], LIT.warm, 9); };

/** The lift: a bridge from the brink to two lattice masts, and its depot on the lower table. */
export function lift(c) {
  within(c, LIFT.at, LIFT.yaw, () => {
    const { s } = c;
    s.box([26, 2.4, FACE + 16], [0, -1.6, FACE / 2 - 14], P.shell, { cap: P.floor, cut: 2 });
    for (const e of [-1, 1]) { s.box([1, 1.4, FACE + 10], [e * 12.4, 0.7, FACE / 2 - 14], P.rose); s.rod([e * 9, -1, FACE * 0.55], [e * 8, -44, 14], 1.5, P.shell, 2.2, 6); }
    for (const e of [-1, 1]) { // a mast: four legs, its braces
      for (const x of [-5.4, 5.4]) for (const z of [-1.4, 1.4]) s.rod([e * 8 + x, -DOWN - 6, FACE - 2 + z], [e * 8 + x, 12.4, FACE - 2 + z], 0.42, P.rose, 0.42, 4);
      for (let k = 0; k < 14; k++) { const y = -DOWN + k * 7.6; for (const x of [-5.4, 5.4]) s.rod([e * 8 + x, y, FACE - 3.4], [e * 8 + x, y + 7.6, FACE - 0.6], 0.2, P.rose, 0.2, 3); s.rod([e * 8 - 5.4, y, FACE - 3.4], [e * 8 + 5.4, y + (k % 2 ? 7.6 : 0), FACE - 3.4], 0.2, P.rose, 0.2, 3); }
      lampAt(c, [e * 14.4, 16.4, FACE - 2], LIT.warm, 10);
    }
    s.box([31, 5, 9], [0, 12, FACE - 2], P.patch, { cut: 1.4, top: [0.94, 0.7], cap: P.floor }); s.box([31.6, 1, 9.4], [0, 13.2, FACE - 2], P.rose, { cut: 1.4 }); s.box([9, 6, 9], [0, 0.6, FACE - 17], P.windows, { cut: 1, cap: P.edge });
    for (const x of [-1, 1]) for (const z of [8, 26]) post(c, [x * 11.4, 0.6, z], 5);
    s.box([80, 5, 36], [-3, -DOWN - 5, FACE + 3], P.shell, { cap: P.floor, cut: 5 }); // the stage at its foot, over the lower table's edge: held off the rock as the bridge is
    for (const x of [-30, -8, 14, 28]) s.rod([x, -DOWN - 3, FACE + 8], [x * 0.7, -DOWN - 95, 40], 1.8, P.shell, 2.8, 6);
    hall(c, [-31, -DOWN - 2, FACE - 4], [18, 11, 18], 0.3);
    for (let k = 0; k < 5; k++) crate(c, [20 + (k % 3) * 5, -DOWN + (k > 2 ? 3.2 : 0), FACE - 2 + (k % 2)], [4.4, 3.2, 7], k * 3);
    for (const e of [-1, 1]) post(c, [e * 16, -DOWN - 0.2, FACE + 10], 7);
    hang(c, [-13, -1.4, 2], [-13, -1.4, 30], 8, 0.5);
  });
}
/** Where on its bridge a hauler stands, the two places by it where a freighter lies, on the side `e`, clear of the rock, and where its freight is set down there: { at, yaw }, { at, yaw }, [x, y, z]. */
export const BRIDGE = { at: LIFT.put([0, 0.8, 4]), yaw: LIFT.yaw };
export const berthBy = (e) => ({ at: LIFT.put([e * 39, 2.5, 46]), yaw: LIFT.yaw });
export const stackBy = (e) => LIFT.put([e * 6, 0.8, 31]);
/** What of it a tree would stand in: [x, z, how far round]. */
export const CLEAR = [[LIFT, -31, 62, 18], [LIFT, 0, 69, 26], [LIFT, 28, 66, 16], [LIFT, 0, 0, 20], [LIFT, 0, 30, 20], [FALLS, 0, 54, 26], [FALLS, 0, 84, 16], [FALLS, 0, 6, 16]].map(([{ put }, x, z, r]) => { const p = put([x, 0, z]); return [p[0], p[2], r]; });
const RUNS = [0.03, 0.17, 0.44, 0.56, 0.71, 0.93], RUN = 0.065; // when in their round the cars change places, after waits of no one length, and how long that takes
/** The ways of its two cars: one goes down as the other comes up, both stopped at each end. */
export const CARS = [-1, 1].map((e) => (u) => {
  const down = RUNS.reduce((d, from, i) => d + (i % 2 ? -1 : 1) * ease((u - from) / RUN), 0);
  return { at: LIFT.put([e * 8, mix(0.4 - DOWN, -0.6, e < 0 ? down : 1 - down), FACE + 0.4]), yaw: LIFT.yaw };
});

/** The spout on its two legs, and the pool under it. */
export function spout(c) {
  within(c, FALLS.at, FALLS.yaw, () => {
    const { s } = c;
    s.sweep((t) => ({ x: 0, y: -8 - t * 1.5, z: -8 + 52 * t, nx: 1, nz: 0 }), [[8, -3], [8.6, 3.4], [6.6, 3.4], [6.4, 0], [-6.4, 0], [-6.6, 3.4], [-8.6, 3.4], [-8, -3], [0, -7], [8, -3]], [P.shell, P.edge, P.rose, P.cool, P.rose, P.edge, P.shell, P.shell, P.shell], { steps: 6, ends: P.rose });
    for (const e of [-1, 1]) { s.rod([e * 5, -12, 30], [e * 7, -52, 16], 1.6, P.shell, 2.6, 6); lampAt(c, [e * 7.6, -6, 42], LIT.warm, 9); }
    s.box([26, 22, 10], [0, -19, 2], P.rock, { cut: 3, top: [0.8, 0.7], cap: P.green }); s.box([19, 5, 8], [0, -5, 5], P.rose, { cut: 2, cap: P.edge });
    s.lathe([0, -DOWN - 6, 54], [[21, 0], [19, 5.4], [17, 6.2], [16, 5], [0.01, 5]], [P.rock, P.moss, P.edge, P.rock], { seg: 11, sx: 1.1 });
  });
}

/** The water, one draw: its sheets fall in the shader, and so does the spray at each foot. `light`: { uTime, uDusk, uFogTone } of life.js. */
export function water(noise, light) {
  const pos = [], look = [], index = [];
  const quad = (...corners) => { const n = pos.length / 3; for (const [p, l] of corners) { pos.push(...FALLS.put(p)); look.push(...l); } index.push(n, n + 1, n + 2, n, n + 2, n + 3); };
  // `look`: across, how far down (or a corner of a puff), what it is (0 and 1 a sheet, 3 the open channel, 9 spray), and which puff.
  const sheet = (half, top, from, to, reach) => {
    const at = (x, t, q) => [[x * half * (1 + t * 0.35), mix(top, to, t), from + reach * Math.sqrt(t) - q * 1.6 + Math.cos(x * 1.4) * 1.2], [x, t * (top - to), q, 0]];
    for (const q of [0, 1]) for (let i = 0; i < 14; i++) for (let k = 0; k < 4; k++) { const [x0, x1, t0, t1] = [k / 2 - 1, (k + 1) / 2 - 1, i / 14, (i + 1) / 14]; quad(at(x0, t0, q), at(x1, t0, q), at(x1, t1, q), at(x0, t1, q)); }
  };
  const edge = lowerBrink(CLIFF.falls) - brink(CLIFF.falls);
  sheet(6, -9.4, 43.6, -DOWN - 0.6, 12); sheet(8, -DOWN - 1.4, edge + 15, -DOWN - 86, 62); // (the second over rock that leans out as it goes down)
  for (const [y, z0, z1, half] of [[-8.4, 4, 44, 6], [-DOWN - 0.7, 41, edge + 16, 8]]) quad([[-half, y, z0], [-1, 0, 3, 0]], [[half, y, z0], [1, 0, 3, 0]], [[half, y - 0.9, z1], [1, z1 - z0, 3, 0]], [[-half, y - 0.9, z1], [-1, z1 - z0, 3, 0]]);
  for (let i = 0; i < 8; i++) quad([[0, -DOWN - 0.8, 54], [0, 13, 3, 0]], ...[0, 1, 2].map((k) => { const t = ((i * 2 + k) / 16) * TAU, x = 17 * Math.cos(t), z = 16 * Math.sin(t); return [[x, -DOWN - 0.8, 54 + z], [x / 8, 13 + z, 3, 0]]; })); // the pool
  const spray = (y, z, wide, n) => { for (let i = 0; i < n; i++) { const p = [(i / (n - 1) - 0.5) * wide, y, z + (i % 3) * 3]; quad(...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [p, [a, b, 9, i]])); } };
  spray(-DOWN + 2, 54, 18, 9); spray(-DOWN - 82, edge + 78, 26, 10);
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('look', new THREE.Float32BufferAttribute(look, 4));
  g.setIndex(index);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uNoise: { value: noise }, uTime: light.uTime, uDusk: light.uDusk, uFogTone: light.uFogTone },
    vertexShader: `attribute vec4 look; varying vec4 vLook; varying float vFar, vAge; uniform float uTime;
      void main() {
        vLook = look; vAge = fract(uTime * 0.22 + look.w * 0.37); bool puff = look.z > 8.0;
        vec4 v = viewMatrix * vec4(position + vec3(0.0, puff ? vAge * 13.0 : 0.0, 0.0), 1.0);
        if (puff) v.xy += look.xy * mix(3.0, 12.0, vAge);
        vFar = length(v.xyz); gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: `uniform sampler2D uNoise; uniform float uTime, uDusk; uniform vec3 uFogTone; varying vec4 vLook; varying float vFar, vAge;
      void main() {
        vec3 c = vec3(0.47, 0.53, 0.58); float a;
        if (vLook.z > 8.0) { float n = texture2D(uNoise, vLook.xy * 0.05 + vLook.w * 0.3).r; a = 0.3 * smoothstep(1.0, 0.1, length(vLook.xy)) * smoothstep(0.25, 0.65, n) * smoothstep(0.0, 0.2, vAge) * (1.0 - vAge); }
        else if (vLook.z > 2.0) { float n = texture2D(uNoise, vec2(vLook.x * 0.09, vLook.y * 0.02 - uTime * 0.12)).r; c = mix(vec3(0.1, 0.24, 0.3), vec3(0.42, 0.5, 0.55), smoothstep(0.52, 0.72, n)); a = 0.9; }
        else {
          float v = vLook.y, s = texture2D(uNoise, vec2(vLook.x * 0.16 + vLook.z * 0.31, sqrt(v + 4.0) * 0.075 - uTime * 0.13)).r, f = texture2D(uNoise, vec2(vLook.x * 0.4 + 0.5, sqrt(v + 4.0) * 0.16 - uTime * 0.27)).g;
          a = smoothstep(0.3, 0.62, s * 0.75 + f * 0.35 + 0.12 * (1.0 - vLook.z)) * smoothstep(1.0, 0.72, abs(vLook.x) + 0.22 * (f - 0.5)) * 0.94;
          c = mix(vec3(0.22, 0.34, 0.42), c, smoothstep(0.35, 0.7, f + 0.004 * v));
        }
        c *= 1.0 - 0.72 * uDusk; gl_FragColor = vec4(mix(c, uFogTone, smoothstep(${FOG[0].toFixed(1)}, ${FOG[1].toFixed(1)}, vFar)), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  return Object.assign(mesh, { name: 'water', renderOrder: 7 });
}
