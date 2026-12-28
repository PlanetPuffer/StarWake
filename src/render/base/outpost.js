// An outpost on one of the four hills round Cairn (gen/baseplan.js OUTPOSTS), each level standing on the last. I: a few houses on a green terrace of
// their own, a short strip with a small plane by it, a mast that looks out over its side; II: a greenhouse, a shed, two flak guns on stands at its
// edge; III: a watch tower, a flak battery, a pad with a ship; IV: a wall behind it, a great dish, a second battery and a second pad.
// Drawn along its strip: +x is the strip's way, the houses lie at -z of it. Its guns are the game's own (POST_GUNS), seen one by one from near;
// from far off (FAR_GUNS) plain shapes stand for them, the last triangles of its own mesh.
// Its strip's lamps are a draw of their own: they run in a chain while the shield it gives is to be had (sim/baseposts.js), which must be told
// from the tower and by day.
import * as THREE from 'three';
import { OUTPOSTS, POST_FLOOR, POST_GUNS, POST_PADS, POST_STRIP, POST_WALL, onPost } from '../../gen/baseplan.js';
import { levelStands } from '../../sim/base.js';
import { TOWN } from './buildings.js';
import { LIT, crate, plane } from './craft.js';
import { L, P, dish, hall, hash, lampAt, mast, rubble, scaffold, within } from './parts.js';
import { TAU } from './soup.js';

const { off: Z, long: LONG, half: HALF } = POST_STRIP, LAMPS = 9; // of the strip: its line, how far it goes each way, half its width; its lamps on a side
/** Where the plane that is always there stands, by the strip; and the crates beside it. */
const APRON = [33, 11];

/** How far out the terrace goes on the way `a` round: a rounded oblong, no two stretches of its edge alike. */
const edge = (a) => { const c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)); return (1 + 0.05 * hash(Math.round(a * 9), 3)) / ((c / 65) ** 3.4 + (s / 44) ** 3.4) ** (1 / 3.4); };
/** The ground it stands on: green, laid between the houses and the strip, a bank down to the hill with a few stones in it. */
function terrace(c) {
  const { s } = c, N = 44, RINGS = [0, 0.3, 0.55, 0.76, 0.9, 1], on = (i, k, y = 0) => { const a = (i / N) * TAU, r = edge(a) * k; return [Math.cos(a) * r, y, 1 + Math.sin(a) * r]; };
  for (let i = 0; i < N; i++) {
    for (let k = 0; k < RINGS.length - 1; k++) s.quad(on(i, RINGS[k]), on(i, RINGS[k + 1]), on(i + 1, RINGS[k + 1]), on(i + 1, RINGS[k]), P.green);
    const out = (k, j) => on(i + j, 1 + [0, 0.03, 0.1, 0.24][k] * (0.7 + 0.6 * hash((i + j) % N, k)), [0, -0.7, -3.6, -13][k]);
    for (let k = 0; k < 3; k++) s.quad(out(k, 0), out(k + 1, 0), out(k + 1, 1), out(k, 1), P.green);
  }
  for (let i = 0; i < 13; i++) { const [x, , z] = on(hash(i, 5) * N, 1.02 + 0.08 * hash(i, 6)), R = 1.2 + 1.7 * hash(i, 7); s.lathe([x, -2.6, z], [[R * 1.2, 0], [R, R * 0.9], [R * 0.4, R * 1.5], [0.01, R * 1.5]], P.rock, { seg: 5, turn: i, sx: 1.3 }); }
  const laid = [[-37, 20], [-38, 9], [-31, 3], [-12, 2], [-9, 5], [12, 4], [20, 1.5], [44, 2.5], [46, 9], [44, 20]].map(([x, z]) => [x, 0.12, z]); s.fan(laid, P.stone);
}
function strip(c, broken) {
  const { s } = c;
  s.box([2 * LONG + 8, 6, 2 * HALF + 2.4], [0, -5.7, Z], P.edge, { cut: 2.4, cap: P.deck });
  for (let k = 0; k < 8; k++) s.box([5.4, 0.1, 0.7], [-42 + k * 12, 0.3, Z], P.edge);
  for (const e of [-1, 1]) { for (const q of [-4.4, -2.2, 0, 2.2, 4.4]) s.box([5, 0.1, 1.1], [e * (LONG - 2), 0.3, Z + q], P.edge); for (const q of [-1, 1]) s.box([1.2, 0.1, 2 * HALF - 2], [e * (LONG - 7 - q), 0.3, Z], P.rose); }
  for (const [x, z] of lampsOf()) s.box([1, 0.9, 1], [x, 0, z], broken ? P.dark : P.edge, { top: [0.6, 0.6] });
}
/** The lamps along the strip, [along, across, how far from its beginning, 0 to 1]. */
const lampsOf = () => Array.from({ length: LAMPS * 2 }, (_, i) => { const k = i >> 1; return [-LONG + (k * 2 * LONG) / (LAMPS - 1), Z + (i % 2 ? 1 : -1) * (HALF + 0.9), k / (LAMPS - 1)]; });

function houses(c) {
  within(c, [-26, 0, -9], 0.2, () => TOWN.houses(c, 1, 0.8));
  within(c, [5, 0, -7], -0.5, () => TOWN.house(c));
}
function gear(c) {
  const { s } = c;
  s.stand([APRON[0], 0.1, APRON[1]], 2.5, () => plane({ s, lamp() {} }), 1.25);
  within(c, [5, 0, 9], 0, () => { s.box([15, 0.7, 11], [0, -0.2, 0], P.stone, { cut: 2 }); for (let k = 0; k < 4; k++) crate(c, [-4.6 + (k % 3) * 4, k === 3 ? 2.9 : 0.5, -2 + (k % 2)], [3, 2.4, 5], k + 1); });
  // The wind's sock; the mast it looks out from; beds of green by the houses.
  s.rod([-46, 0, 14], [-46, 9, 14], 0.25, P.edge, 0.15, 4); s.turned(([x, y, z]) => [-46 + z, 8.6 - z * 0.12 + y, 14 + x], () => s.hull([[0, 0.9, 0.9], [1.6, 0.8, 0.8], [3.2, 0.62, 0.62], [5, 0.4, 0.4]], (z) => (z > 1.6 && z < 3.2 ? P.edge : P.rose)));
  s.box([8, 8, 8], [27, -0.4, -20], P.rock, { cut: 1.4, top: [0.76, 0.76] }); s.box([7.4, 2.6, 7.4], [27, 7.6, -20], P.windows, { cut: 1.4 }); s.box([8.6, 0.9, 8.6], [27, 10.2, -20], P.rose, { cut: 1.6, cap: P.floor });
  mast(c, [24.6, 11, -21.6], 15); c.lamps.push([...s.at([24.6, 26, -21.6]), 8, L.rose, 0.4]); within(c, [28.6, 11, -19], 2.4, () => dish(c, [0, 2.6, 0], 3.6));
  for (let k = 0; k < 4; k++) { s.box([13, 1, 3.4], [46, 0, -13 + k * 5.4], P.edge, { cut: 0.6, cap: k % 2 ? P.moss : P.green }); s.box([11.4, 1.1 + (k % 2) * 0.7, 1.6], [46, 0.8, -13 + k * 5.4], P.green, { cut: 0.5, top: [0.96, 0.4] }); }
  for (const [x, z] of [[-10, 15], [19, 16], [-42, 3]]) { s.rod([x, 0, z], [x, 5.6, z], 0.22, P.steel, 0.16, 4); lampAt(c, [x, 5.6, z], LIT.warm, 7); }
}

/** Whether a tree that reaches `w` at (x, z) is in the way of an outpost of `posts`: on its terrace, by its guns, wall or pads, or where its planes come in. */
export const inWay = (posts, x, z, w) => OUTPOSTS.some((o) => {
  if (!posts[o.id]) return false;
  const p = x - o.x, q = z - o.z, c = Math.cos(o.yaw), s = Math.sin(o.yaw), u = p * c - q * s, along = Math.abs(u), across = p * s + q * c;
  const beside = [...POST_GUNS, ...POST_PADS].some((g) => g.from <= posts[o.id].level && Math.hypot(u - g.at[0], across - g.at[1]) < 18 + w);
  return beside || (along < 74 + w && Math.abs(across - 1) < 52 + w) || (along < 150 && Math.abs(across - Z) < 14 + w);
});

// ---------- levels II to IV ----------

/** The stand of a gun at [x, z], so `wide` and `up` so high, on the edge of the ground. */
const gunStand = (c, { at: [x, z], wide: R, up }) => {
  c.s.lathe([x, 0, z], [[R * 1.4, -9], [R * 1.2, 0.6], [R * 1.05, up - 1.8], [R * 1.2, up - 1.2], [R * 1.2, up], [0.01, up]], [P.rock, P.shell, P.edge, P.rose, P.deck], { seg: 8, turn: TAU / 16 });
  lampAt(c, [x, up, z + R * 1.08], LIT.warm, 5);
};
/** A pad on the hill beside its ground, a ramp up to it from there. */
const pad = (c, { at: [x, z], out }) => {
  c.s.lathe([x, -5, z], [[14, 0], [12.6, 5.6], [9.4, 5.6], [8.3, 5.6], [0.01, 5.6]], [P.rock, P.deck, P.rose, P.deck], { seg: 10 });
  c.s.box([9, 0.8, 6], [x - out * 14, -0.35, z], P.stone);
  for (const e of [-1, 1]) lampAt(c, [x, 0.6, z + e * 11], LIT.white, 5);
};
/** The watch tower: a white shaft between two pink fins, its room lit all round. */
function watchTower({ s, lamps }, [x, y, z]) {
  s.lathe([x, y, z], [[4.8, -6], [3.9, 3], [2.3, 7], [1.9, 23], [4.1, 25], [4.1, 28.4], [4.7, 28.8], [3.4, 30.4], [0.01, 31]], [P.rock, P.edge, P.shell, P.shell, P.windows, P.edge, P.rose, P.floor], { seg: 8 });
  for (const e of [-1, 1]) s.box([1.5, 26, 1.6], [x + e * 3.9, y, z], P.rose, { top: [0.5, 0.7] });
  s.rod([x, y + 30, z], [x, y + 40, z], 0.2, P.steel, 0.08, 4); lamps.push([...s.at([x, y + 40, z]), 8, L.rose, 0.4]);
}
/** The great dish at IV, that looks out over the valley. */
const bowl = (s, [x, y, z]) => {
  s.rod([x, y - 6, z], [x, y, z], 1.3, P.steel, 0.9, 6);
  s.turned(([p, q, r]) => [x + p, y + q * 0.8 - r * 0.6, z + q * 0.6 + r * 0.8], () => {
    s.lathe([0, 0, 0], [[1, -0.7], [5, 0.4], [7.4, 2.6], [7.4, 3], [4.8, 1.1], [0.01, 0.2]], [P.steel, P.shell, P.rose, P.edge, P.edge], { seg: 10 });
    s.rod([0, 0.2, 0], [0, 5.4, 0], 0.22, P.steel, 0.3, 4);
  });
};
const WALLED = POST_WALL.at;
const ADDS = [null, null,
  (c) => { within(c, [-2, 0, -28], 0.3, () => TOWN.greenhouse(c, 0, 0.7)); hall(c, [-53, 0, -4], [15, 8, 13], 0.1, { ribs: 2 }); },
  (c) => { watchTower(c, [13, 0, -21]); within(c, [-31, 0, -34], 0.15, () => TOWN.house(c)); within(c, [40, 0, -29], -0.5, () => TOWN.house(c)); },
  (c) => {
    const { s } = c;
    WALLED.slice(1).forEach(([p, q], i) => {
      const [a, b] = WALLED[i], long = Math.hypot(p - a, q - b);
      within(c, [(a + p) / 2, 0, (b + q) / 2], Math.atan2(b - q, p - a), () => { s.box([long + 1.5, 16.6, 4.6], [0, -10, 0], P.rock, { top: [1, 0.7] }); s.box([long, 1.1, 3.8], [0, 6.6, 0], P.shell, { cap: P.edge }); });
    });
    WALLED.forEach(([x, z], i) => s.lathe([x, 0, z], [[5, -10], [3.6, 7], [4.5, 8.8], [0.01, 8.8]], [P.rock, P.rose, P.floor], { seg: 5, turn: i }));
    s.box([11, 18, 9], [-6, -8, -48], P.rock, { cut: 2, cap: P.floor }); bowl(s, [-6, 15.4, -48]);
  },
];
/** From how far off its guns are plain shapes in its own mesh, and nearer the game's own. */
export const FAR_GUNS = 900;
export const gunsNear = (o, { x, y, z }) => Math.hypot(x - o.x, y - o.top, z - o.z) < FAR_GUNS;
/** What level `n` brings to outpost `o`, its guns and ships apart. */
const adds = (c, n) => {
  ADDS[n](c);
  for (const g of POST_GUNS) if (g.from === n) gunStand(c, g);
  for (const p of POST_PADS) if (p.from === n) pad(c, p);
};
/** The top level of outpost `o`, `n`, burnt: what it brought lies cut down and black, what is under it stands. */
function lost(c, o, n, mending) {
  const from = c.s.mark(), lit = c.glow.mark(), leaves = c.vines.mark(), lamps = c.lamps.length, floor = o.top + POST_FLOOR, none = () => -1e6;
  adds(c, n);
  c.s.wreck(from, (p, q) => floor + 1 + 7 * Math.max(0, 0.5 + 0.7 * Math.sin(p * 0.27 + 1) * Math.cos(q * 0.31)), 20); c.glow.wreck(lit, none); c.vines.wreck(leaves, none); c.lamps.length = lamps;
  const hit = [...POST_GUNS, ...POST_PADS].filter((g) => g.from === n).map(({ at, up = 0.6 }) => [...at, Math.min(up, 5)]);
  hit.forEach(([x, z, y], k) => {
    if (k === 0 && !mending) rubble(c, [x, y, z], 7, 3.4, n);
    c.burns.push([...c.s.at([x, y, z]), 24]);
    if (mending && k === 0) within(c, [x, 0, z], 0, () => scaffold(c, [16, 9, 16], { crane: false }));
    if (!mending) { if (k < 2) c.smoke.push([...c.s.at([x, y + 1, z]), 1.3 - 0.5 * k]); c.fires.push([...c.s.at([x + 2, y + 2, z]), 4]); }
  });
}
/** Outpost `o` (OUTPOSTS) drawn as it stands, `{ level, broken, mending }`. */
export function outpost(c, o, { level, broken, mending }) {
  const stands = levelStands({ level, broken });
  within(c, [o.x, o.top + POST_FLOOR, o.z], o.yaw, () => {
    terrace(c); strip(c, stands === 0);
    if (stands === 0) { burnt(c, o, mending); return; }
    houses(c); gear(c);
    for (let n = 2; n <= stands; n++) adds(c, n);
    if (broken) lost(c, o, level, mending);
    for (const { id, at: [x, z], up, from } of POST_GUNS) if (from <= stands) { const [a, b, d] = c.s.at([x, up + 0.2, z]); c.guns.push({ id, x: a, y: b, z: d, yaw: Math.atan2(a - o.x, d - o.z), post: o.id }); }
  });
}
/** The plain shapes of its guns, for its mesh to end with. */
export function farGuns(s, o, { level, broken }) {
  s.stand([o.x, o.top + POST_FLOOR, o.z], o.yaw, () => {
    for (const { id, at: [x, z], up, from } of POST_GUNS) if (from <= levelStands({ level, broken })) s.stand([x, up, z], Math.atan2(x, z), () => FAR[id](s));
  });
}
const FAR = {
  flak(s) { s.box([5.6, 1.4, 5.6], [0, 0, 0], P.dark); s.box([4.6, 3, 5], [0, 1.4, -0.4], P.shell, { top: [0.8, 0.8] }); for (const e of [-1, 1]) s.rod([e * 1.1, 3, 1.4], [e * 1.1, 6.6, 7.4], 0.42, P.steel, 0.34, 4); },
  flakbattery(s) { s.box([8, 1.5, 8], [0, 0, 0], P.dark); s.box([7, 2.4, 6.4], [0, 1.5, -0.6], P.shell, { top: [0.86, 0.8] }); s.turned(([x, y, z]) => [x, 4 + y * 0.86 + z * 0.5, z * 0.86 - y * 0.5], () => { s.box([8, 3.4, 8], [0, 0, 0], P.steel, { cap: P.edge }); s.box([7, 2.6, 0.3], [0, 0.4, 4.1], P.black); }); },
};
function burnt(c, o, mending) {
  const at = ([x, y, z]) => c.s.at([x, y, z]), from = c.s.mark(), lit = c.glow.mark(), lamps = c.lamps.length, floor = o.top + POST_FLOOR;
  houses(c); gear(c);
  c.s.wreck(from, (p, q) => floor + 0.8 + 6.5 * Math.max(0, 0.5 + 0.7 * Math.sin(p * 0.33 + 1) * Math.cos(q * 0.41))); c.glow.wreck(lit, () => -1e6); c.lamps.length = lamps;
  for (const [x, z, R, h] of [[-31, -13, 9, 4], [-17, -5, 7, 3.4], [6, -6, 7, 3], [27, -20, 5, 3], [APRON[0], APRON[1], 5, 2]].slice(0, mending ? 1 : 5)) rubble(c, [x, 0, z], R, h, x + z);
  for (const [x, z, R] of [[-8, Z + 1, 5.4], [33, Z - 3, 4.2]]) { c.s.lathe([x, 0.34, z], [[R * 1.3, 0], [R, 0.7], [R * 0.72, 0.1], [0.01, 0.06]], [P.rock, P.dark, P.black], { seg: 9, turn: x }); }
  for (const [x, z, R] of [[-26, -9, 30], [8, 0, 24], [-8, Z, 17], [33, Z - 3, 14], [27, -20, 13]]) c.burns.push([...at([x, 2, z]), R]);
  if (mending) { within(c, [-26, 0, -9], 0.2, () => scaffold(c, [30, 13, 24])); return; }
  c.smoke.push([...at([-26, 5, -9]), 1.5], [...at([9, 3, -5]), 0.8]);
  for (const [x, z, R] of [[-23, -5, 5], [-34, -14, 4], [8, -3, 4]]) c.fires.push([...at([x, 3.5, z]), R]);
}

const RUNS = 1.5; // s the chain takes along a strip
/**
 * The lamps of the outposts' strips, a draw for all: `show(posts)` as the state has them, `update(time, fight, lamps, tall)` each frame drawn, `fight`
 * the attack flown over them (sim/basefight.js) or null, `lamps` 0 by day to 1 by night, `tall` the picture's height in pixels.
 */
export function createStripLamps() {
  const at = [], how = [], uniforms = { uTime: { value: 0 }, uTall: { value: 1 }, uDusk: { value: 0 }, uLit: { value: new THREE.Vector4() } }, whole = OUTPOSTS.map(() => false);
  OUTPOSTS.forEach((o, i) => { for (const [x, z, along] of lampsOf()) { const [p, q] = onPost(o, x, z); at.push(p, o.top + POST_FLOOR + 1.3, q); how.push(i, along); } });
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)).setAttribute('how', new THREE.Float32BufferAttribute(how, 2));
  // By day they stand before the deck in their colour, by night they are light.
  const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms,
    vertexShader: `attribute vec2 how; uniform float uTime, uTall; uniform vec4 uLit; varying float vOn, vRuns;
      void main() {
        float lit = uLit[int(how.x + 0.5)], t = fract(uTime / ${RUNS.toFixed(2)}) * 1.5 - how.y; vRuns = step(1.5, lit);
        vOn = lit < 0.5 ? 0.0 : mix(0.5, 0.2 + 1.0 * smoothstep(-0.03, 0.03, t) * exp(-max(t, 0.0) * 5.0), vRuns);
        vec4 v = viewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * v; gl_Position.z -= 0.004 * gl_Position.w;
        gl_PointSize = clamp((3.4 + 3.4 * vRuns * vOn) * uTall * projectionMatrix[1][1] / gl_Position.w, 3.0, 90.0);
        if (vOn <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: `uniform float uDusk; varying float vOn, vRuns;
      void main() {
        float r = 2.0 * length(gl_PointCoord - 0.5), a = vOn * (0.6 * pow(max(0.0, 1.0 - r), 1.6) + pow(max(0.0, 1.0 - r), 6.0)); vec3 c = mix(vec3(1.0, 0.66, 0.36), vec3(0.3, 0.82, 1.0), vRuns);
        gl_FragColor = vec4(c * a * mix(1.1, 0.9, uDusk), min(1.0, a) * (1.0 - uDusk));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  Object.assign(points, { name: 'strips', frustumCulled: false, renderOrder: 9, visible: false });
  return {
    points,
    show(posts = {}) {
      OUTPOSTS.forEach(({ id }, i) => { whole[i] = levelStands(posts[id]) > 0; });
      points.visible = whole.includes(true);
    },
    update(time, fight, lamps, tall) {
      uniforms.uTime.value = time; uniforms.uDusk.value = lamps; uniforms.uTall.value = tall;
      for (let i = 0; i < whole.length; i++) uniforms.uLit.value.setComponent(i, !whole[i] ? 0 : fight && fight.over === null && fight.posts.lit(OUTPOSTS[i].id) ? 2 : 1);
    },
  };
}
