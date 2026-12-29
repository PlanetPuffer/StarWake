// The mines and the warp gate: `npm run round -- docs/mockups/space-wrecks/minesgate.js <out>`.
import * as THREE from 'three';
import { createKit, SLOTS } from '../../../src/gen/shipkit/kit.js';
import { faces, ngon, pipe, solid, stack, stand } from '../../../src/gen/shipkit/groundparts.js';
import { createGate } from '../../../src/render/gate.js';
import { enemyMineGeometry } from '../../../src/render/mine.js'; // "today" on the sheet was the horned ball of before this pick

const TAU = Math.PI * 2, speck = (k) => k.box([0.01, 0.01, 0.01], [0, 0, 0], {});
const shown = (name, object) => ({ name, pieces: { body: { draw: speck }, hull: { object } }, pose() {} });

// ---------- mines ----------
const LIGHT = new THREE.Vector3(0.4, 0.8, 0.45).normalize(), RED = new THREE.Color(1.0, 0.15, 0.1);
/** A mine's drawing as the game would draw it: unlit, its shade in its colours, its lamps in the danger red (`heat` of them). */
function unlit(draw, paints, heat = 1) {
  const k = createKit(); draw(k);
  const g = k.finish(); const flat = g.index ? g.toNonIndexed() : g, p = flat.attributes.position, colors = new Float32Array(p.count * 3), [a, b, c] = [0, 1, 2].map(() => new THREE.Vector3()), shade = new THREE.Color(), n = new THREE.Vector3();
  const slot = flat.attributes.slot ?? flat.attributes.aSlot;
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    n.copy(b).sub(a).cross(c.sub(a)).normalize();
    const name = SLOTS[Math.round(slot.getX(i))];
    if (name === 'lamp') shade.copy(RED).multiplyScalar(heat); else shade.set(paints[name]).multiplyScalar(0.3 + 0.7 * Math.max(0, n.dot(LIGHT)));
    for (let j = 0; j < 3; j++) shade.toArray(colors, (i + j) * 3);
  }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', p); out.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return new THREE.Mesh(out, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false, side: THREE.DoubleSide }));
}
const BONE = { body: 0xd6cbb0, patch: 0xb2a78e, dark: 0x3b3833, metal: 0x8d877a, accent: 0xb9452f };
const ring = (n, r, y) => ngon(n, r).map(([x, z]) => [x, y, z]);
const lathe = (k, rows, n, o) => solid(k, rows.map(([y, r]) => ring(n, r, y)), o);
const AXES = [[0, 0, 0], [Math.PI, 0, 0], [Math.PI / 2, 0, 0], [Math.PI / 2, Math.PI / 2, 0], [Math.PI / 2, Math.PI, 0], [Math.PI / 2, -Math.PI / 2, 0]];
export const MINES = {
  /** A. The same horned ball, built: two pale shells with a red seam burning between them all the way round. */
  A: (k) => {
    for (const s of [-1, 1]) stand(k, [0, 0, 0], [s > 0 ? 0 : Math.PI, 0, 0], () => { lathe(k, [[0.2, 0.98], [0.26, 1.08], [0.46, 0.98], [0.82, 0.66], [0.98, 0.3]], 10, { paint: (b, i) => (b === 0 ? 'dark' : b === 2 && i % 5 === 0 ? 'patch' : 'body'), ends: ['dark', 'dark'] }); });
    lathe(k, [[-0.2, 0.94], [0, 1.02], [0.2, 0.94]], 10, { paint: 'lamp', ends: [null, null] });
    AXES.forEach((t, i) => stand(k, [0, 0, 0], t, () => { const o = i < 2 ? 0.9 : 0.98; lathe(k, [[o, 0.27], [o + 0.18, 0.24], [o + 0.2, 0.13], [1.72, 0.09]], 6, { paint: (b) => (b < 1 ? 'dark' : 'patch'), ends: [null, null] }); lathe(k, [[1.56, 0.12], [1.72, 0.2], [1.9, 0.08]], 6, { paint: 'lamp', ends: ['lamp', 'lamp'] }); }));
  },
  /** B. A burr: a small dark heart in a cage of long pale blades, seen by its shape. */
  B: (k) => {
    lathe(k, [[-0.62, 0.2], [-0.3, 0.6], [0.3, 0.6], [0.62, 0.2]], 8, { paint: 'lamp', ends: ['dark', 'dark'] });
    for (const y of [-0.42, 0, 0.42]) lathe(k, [[y - 0.08, y ? 0.6 : 0.72], [y + 0.08, y ? 0.6 : 0.72]], 8, { paint: 'dark', ends: ['dark', 'dark'] });
    const dirs = [...[-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => [x, y, z]))), [0, 1.7, 0], [0, -1.7, 0]];
    for (const d of dirs) { const l = Math.hypot(...d), u = d.map((v) => v / l), at = (r) => u.map((v) => v * r); pipe(k, at(0.5), at(0.95), 0.12, { r1: 0.24, n: 4, paint: 'dark' }); pipe(k, at(0.92), at(1.9), 0.24, { r1: 0.02, n: 4, paint: 'body' }); }
  },
  /** C. A lantern: a flat drum with striped fins, one great red eye above and one below. */
  C: (k) => {
    lathe(k, [[-0.36, 0.8], [-0.24, 1.0], [0.24, 1.0], [0.36, 0.8]], 12, { paint: (b, i) => (b === 1 ? (i % 2 ? 'body' : 'accent') : 'patch'), ends: ['patch', 'patch'] });
    for (const s of [-1, 1]) stand(k, [0, 0, 0], [s > 0 ? 0 : Math.PI, 0, 0], () => { lathe(k, [[0.34, 0.66], [0.52, 0.6], [0.52, 0.5]], 12, { paint: 'dark', ends: [null, null] }); lathe(k, [[0.4, 0.5], [0.66, 0.44], [0.84, 0.24], [0.9, 0.08]], 10, { paint: 'lamp', ends: [null, 'lamp'] }); });
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; stand(k, [0, 0, 0], [0, a, 0], () => solid(k, [[0.9, 0.3], [1.35, 0.46], [1.88, 0.2]].map(([z, h]) => [[-0.07, -h], [0.07, -h], [0.07, h], [-0.07, h]].map(([x, y]) => [x, y, z])), { paint: (b) => (b ? (i % 2 ? 'accent' : 'body') : 'patch'), ends: ['dark', 'dark'] })); }
  },
};
const todayMine = () => {
  const g = enemyMineGeometry().toNonIndexed(), lamp = g.attributes.lamp, color = g.attributes.color, red = RED.clone().multiplyScalar(1);
  for (let i = 0; i < lamp.count; i++) if (lamp.getX(i) > 0.5) red.toArray(color.array, i * 3);
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false }));
};

// ---------- the gate ----------
const CYAN = new THREE.Color(0x6ff3ff), WARM = new THREE.Color(1, 0.36, 0.05), DISC = 30;
export const GATE_PAINTS = { body: 0x6a747e, patch: 0x505963, dark: 0x1e2227, metal: 0x9ba3a9, accent: 0x3f8f9c, lamp: 0x6ff3ff, iron: 0x4b535c };
/** Its light: the ring's own colour at the ring's own heat, `tube` thick at `r`; its disc; and the lamps at `lamps` ([x, y, z, size]), warm once the first chapter is done. */
const light = (r, tube, lamps, warm = false) => () => {
  const g = new THREE.Group(), basic = (color, by) => new THREE.MeshBasicMaterial({ color: color.clone().multiplyScalar(by), toneMapped: false, fog: false });
  g.add(new THREE.Mesh(new THREE.TorusGeometry(r, tube, 10, 96), basic(CYAN, 2.5)));
  g.add(new THREE.Mesh(new THREE.CircleGeometry(r, 64), new THREE.MeshBasicMaterial({ color: CYAN.clone().multiplyScalar(0.6), transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })));
  for (const [x, y, z, s, turn = 0] of lamps) { const m = new THREE.Mesh(new THREE.BoxGeometry(s, s * 2.2, s), basic(warm ? WARM : CYAN, warm ? 1.7 : 1.4)); m.position.set(x, y, z); m.rotation.z = turn; g.add(m); }
  return g;
};
/** A stretch of ring from angle a to b, its section `pts` ([out, z]). */
const arc = (k, a, b, pts, steps, o) => solid(k, Array.from({ length: steps + 1 }, (_, i) => { const t = a + ((b - a) * i) / steps; return pts.map(([r, z]) => [Math.cos(t) * r, Math.sin(t) * r, z]); }), o);
const at = (a, r, z = 0) => [Math.cos(a) * r, Math.sin(a) * r, z];
const box4 = (r0, r1, z) => [[r0, -z], [r1, -z], [r1, z], [r0, z]];
const six = (r, s, off = 0) => Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * TAU + off; return [...at(a, r), s, a - Math.PI / 2]; });
export const GATES = {
  /** A. A built ring: armoured segments round a groove its light runs in, six coils standing on it. */
  A: { draw: (k) => {
    const n = 24;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, b = a + (TAU / n) * 0.93, big = i % 4 === 0;
      for (const s of [-1, 1]) arc(k, a, b, [[31, s * 0.4], [31.6, s * 1.7], [32.6, s * 1.9], [33.2, s * 3.1], [36, s * 3], [36.6, s * 1.2]], 2, { paint: (_, j) => (j === 3 ? (i % 3 ? 'body' : 'patch') : j === 0 ? 'accent' : j === 4 ? 'patch' : 'dark'), ends: ['dark', 'dark'] }); // the two rims, each side of the groove
      arc(k, a, b, box4(32.4, big ? 38 : 37, 1.8), 2, { paint: (_, j) => (j === 1 ? (big ? 'metal' : 'patch') : 'iron'), ends: ['dark', 'dark'] });
    }
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; k.turned(([x, y, z]) => [Math.cos(a) * y - Math.sin(a) * x, Math.sin(a) * y + Math.cos(a) * x, z], () => {
      for (const s of [-1, 1]) { solid(k, [[31.5, 4.2, 1.1], [36, 3.7, 1.2], [41.5, 1.5, 0.7]].map(([y, w, d]) => [[-w, s * 3 - d], [w, s * 3 - d], [w, s * 3 + d], [-w, s * 3 + d]].map(([x, z]) => [x, y, z])), { paint: (b, j) => (j % 2 ? 'dark' : b ? 'body' : 'patch'), ends: ['dark', 'metal'] }); }
      for (const y of [35.6, 37.6, 39.6]) stack(k, [[y, ngon(8, 2.2)], [y + 1.1, ngon(8, 2.2)]], { paint: 'metal', ends: ['dark', 'dark'] });
      pipe(k, [0, 34, 0], [0, 42, 0], 1.3, { n: 8, paint: 'dark' });
    }); }
  }, light: (warm) => light(30, 0.6, six(43, 1.1), warm) },
  /** B. Six great claws, held apart, that close on the light like a setting on a stone. */
  B: { draw: (k) => {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU, half = TAU / 12 - 0.075;
      for (const [f, z] of [[1, 0]]) arc(k, a - half, a + half, [[31.6, -1.2], [32.6, -2.6], [35.4, -2], [35.4, 2], [32.6, 2.6], [31.6, 1.2]], 5, { paint: (b, j) => (j === 2 ? (b % 2 ? 'body' : 'patch') : j === 5 ? 'accent' : 'patch'), ends: ['metal', 'metal'] });
      for (const s of [-1, 1]) pipe(k, at(a + s * half, 33.4), at(a + s * (half + 0.055), 31), 1.3, { r1: 0.3, n: 5, paint: 'metal' }); // the tips, over the gaps
      k.turned(([x, y, z]) => [Math.cos(a) * y - Math.sin(a) * x, Math.sin(a) * y + Math.cos(a) * x, z], () => {
        solid(k, [[34.6, 5.6, 2.6], [38, 3.4, 3.2], [45, 1.6, 2.2], [52, 0.5, 0.5]].map(([y, w, d]) => [[-w, -d], [w, -d], [w, d], [-w, d]].map(([x, z]) => [x, y, z])), { paint: (b, j) => (j % 2 ? 'patch' : b === 1 ? 'dark' : 'body'), ends: ['dark', 'metal'] });
        for (const s of [-1, 1]) solid(k, [[36, 1.4], [40, 1.2], [46.5, 0.4]].map(([y, w]) => [[-w, s * 2.6 - 0.5], [w, s * 2.6 - 0.5], [w, s * 3.7], [-w, s * 3.7]].map(([x, z]) => [x, y, z * (y > 45 ? 0.72 : 1)])), { paint: 'metal', ends: ['dark', 'dark'] });
      });
    }
  }, light: (warm) => light(30.4, 0.5, six(41, 1.4).flatMap(([x, y, , s, t]) => [[x, y, 3.6, s, t], [x, y, -3.6, s, t]]), warm) },
  /** C. A lattice: an open truss ring standing off a bright one, hauled by six housings. */
  C: { draw: (k) => {
    const n = 48;
    for (const [r, z] of [[36, -3.6], [36, 3.6], [41, 0]]) for (let i = 0; i < n; i++) pipe(k, at((i / n) * TAU, r, z), at(((i + 1) / n) * TAU, r, z), 0.6, { n: 4, paint: 'metal', ends: [false, false] });
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU, b = ((i + 0.5) / n) * TAU, c = ((i + 1) / n) * TAU; for (const s of [-3.6, 3.6]) { pipe(k, at(a, 36, s), at(b, 41), 0.34, { n: 4, paint: 'patch', ends: [false, false] }); pipe(k, at(b, 41), at(c, 36, s), 0.34, { n: 4, paint: 'patch', ends: [false, false] }); } pipe(k, at(a, 36, -3.6), at(i % 2 ? a : c, 36, 3.6), 0.2, { n: 4, paint: 'iron', ends: [false, false] }); }
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; k.turned(([x, y, z]) => [Math.cos(a) * y - Math.sin(a) * x, Math.sin(a) * y + Math.cos(a) * x, z], () => {
      solid(k, [[31.6, 1.6, 1.4], [33.6, 3.2, 3.4], [40.4, 3.8, 4.4], [43, 2.6, 3.2]].map(([y, w, d]) => [[-w, -d], [w, -d], [w, d], [-w, d]].map(([x, z]) => [x, y, z])), { paint: (b, j) => (b === 1 ? (j % 2 ? 'patch' : 'body') : 'dark'), ends: ['accent', 'metal'] });
      for (const s of [-1, 1]) pipe(k, [0, 37, s * 4], [0, 37, s * 5], 1.6, { n: 8, paint: 'metal' });
    }); }
    for (let i = 0; i < 12; i++) { const a = ((i + 0.5) / 12) * TAU; pipe(k, at(a, 31), at(a, 36, i % 2 ? 3.4 : -3.4), 0.3, { n: 4, paint: 'iron' }); }
  }, light: (warm) => light(30.4, 0.5, six(44.4, 1.3), warm) },
};
const todayGate = (lit) => () => { const g = createGate(); g.show({ pos: new THREE.Vector3(), normal: new THREE.Vector3(0, 0, 1), radius: DISC, hole: false, lit }, 0); if (lit) for (let t = 0; t < 4; t += 0.1) g.update(t); return g.object; };
export const MODELS = [
  shown('mine today', todayMine),
  ...Object.entries(MINES).map(([id, draw]) => shown(`mine ${id}`, () => unlit(draw, BONE))),
  shown('gate today', todayGate(false)), shown('gate today warm', todayGate(true)),
  ...Object.entries(GATES).flatMap(([id, { draw, light: l }]) => [false, true].map((warm) => ({ name: `gate ${id}${warm ? ' warm' : ''}`, paints: GATE_PAINTS, pieces: { frame: { draw }, light: { object: l(warm) } }, pose() {} }))),
];
for (const [id, draw] of Object.entries({ ...MINES })) MODELS.push({ name: `count mine ${id}`, draw });
for (const [id, { draw }] of Object.entries(GATES)) MODELS.push({ name: `count gate ${id}`, draw });

const DARK = ['dark', 1.0], ROSE = ['rose', 0.9], Y = Math.PI;
const mine = (label, id, off, place, zoom = 1) => ({ label, things: [{ model: `mine ${id}`, at: [0, 0, 0], scale: id === 'today' ? 1 : Math.min(2.2, Math.max(1, off / 110)), pitch: 0.3, yaw: 0.4 }], eye: [off * 0.62, off * 0.3, off * 0.72], look: [0, 0, 0], fov: 60, place, zoom });
const mines = (id, title) => ({ ...(title && { title }), height: 230, font: 18, shots: [mine('Close by', id, 7, DARK), mine('60 off', id, 60, DARK, 4), mine('200 off, bright behind it', id, 200, DARK, 8), mine('200 off, dark behind it', id, 200, ROSE, 8)] });
const gate = (label, id, place, eye, more = {}) => ({ label, things: [{ model: `gate ${id}`, at: [0, 0, 0] }], eye, look: [0, 0, 0], fov: 60, place, ...more });
const NEAR = [52, 22, -70], FAR = [130, 60, -320];
const gates = (id, title) => ({ title, height: 330, font: 20, shots: [gate('Coming up to it', id, ['blue', 1.0], NEAR), gate('From 350 off', id, DARK, FAR), gate('First chapter done: its lamps warm', `${id} warm`, DARK, NEAR)] });
export const ROUND = {
  place: 'space', sky: ['blue', 1.0],
  rows: [
    mines('today', "MINES. Today's (each row: true size, then enlarged 4, 8 and 8 times)"),
    mines('A', 'Mine A. Two pale shells, a red seam burning all round between them (my pick); as B and C, larger from afar'),
    mines('B', 'Mine B. A burr of long blades round a red heart'),
    mines('C', 'Mine C. A finned drum with one red eye above and below'),
    gates('today', "WARP GATE. Today's"),
    gates('A', 'Gate A. An armoured ring, its light in its inner edge, six coils (my pick)'),
    gates('B', 'Gate B. Six great claws holding the light'),
    gates('C', 'Gate C. An open lattice ring round it, six housings'),
  ],
};
