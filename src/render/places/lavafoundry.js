// What is built in the lava country, drawn from its numbers (gen/places/foundry.js): the foundry hung over the caldera's lake, a furnace
// or two between its halls, its stacks, pylons and chains; the crane and the ladles that move, each where the sim has it; and what is
// left about the other regions. Made once, in steps; drawn the same from any distance.
import * as THREE from 'three';
import { CORNER, DECK, DIP, GANTRY, JIB, PYLON, STAGE, chainAt, working } from '../../gen/places/foundry.js';
import { builder, builtPaint } from './kit.js';

const V = (...a) => new THREE.Vector3(...a);
const IRON = 0x3a3c42, DARK = 0x1c1e24, RUST = 0x7a3a20, PALE = 0xb9b2a2, TEAL = 0x2f7a72, YELLOW = 0xc98a1e, WARM = 0xffb765, MELT = 0xff8a2a, RED = 0xff3b22, COLD = 0xbfe8ff, LINK = 0x4a4c52;
/** A heap as it was tipped: a cone of flat uneven faces, 1 high. */
const HEAP = (() => {
  const g = new THREE.CylinderGeometry(0.14, 1, 1, 17, 5), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(x, z), by = 1 + 0.11 * Math.sin(3 * a + 1) + 0.07 * Math.sin(7 * a + 11 * y); p.setXYZ(i, x * by, y + (y > 0.49 ? 0.03 * Math.sin(4 * a) : 0), z * by); }
  const flat = g.toNonIndexed(); flat.computeVertexNormals(); return flat;
})();
const TAU = Math.PI * 2, ROOM = -1; // `ROOM`: the glow of a window, which the paint below makes a lit room of
/** A window: panes in bars, each room behind them lit its own way, dark things standing in it, the light strongest under its ceiling. */
const ROOMS = /* glsl */ `if (vPaint.a < 0.0) {
    vec2 q = on / vec2(1.9, 2.7), e = abs(fract(q) - 0.5), w2 = fwidth(q); float bars = max(smoothstep(0.42 - w2.x, 0.45 + w2.x, e.x), smoothstep(0.43 - w2.y, 0.46 + w2.y, e.y));
    vec3 to = normalize(vAt - cameraPosition); vec2 in2 = on + vec2(dot(to, normalize(vec3(f.z, 0.0, -f.x) + 1e-4)), to.y) * 5.0;
    float room = n3(vec3(floor(on.x / 7.6), floor(on.y / 9.0), 5.0)), stood = smoothstep(0.5, 0.62, fbm(vec3(in2.x * 0.55, in2.y * 0.16, 2.0))), high = 0.55 + 0.45 * sin(in2.y * 0.5 + 1.0);
    lit = mix(vPaint.rgb * (0.35 + 1.5 * room) * (0.5 + 0.7 * high) * (1.0 - 0.7 * stood), lit * 0.4, bars * 0.9);
  }`;

const windows = (b, x, y, z, w, h, face, color = WARM) => { // in a frame that stands out of the wall, a hood over it and a sill under; `face`: 'x' or 'z' and its sign
  const [axis, e] = face, side = axis === 'x', size = (a, d) => (side ? [d, a[1], a[0]] : [a[0], a[1], d]), at = (along, up, out) => (side ? [x + e * out, y + up, z + along] : [x + along, y + up, z + e * out]);
  b.box(at(0, 0, 0.3), size([w, h], 0.8), color, ROOM).box(at(0, h / 2 + 0.9, 1.6), size([w + 4, 1.6], 4), IRON).box(at(0, -h / 2 - 0.7, 1.1), size([w + 3, 1.2], 2.6), PALE);
  for (const k of [-1, 1]) b.box(at(k * (w / 2 + 0.7), 0, 1), size([1.5, h + 1], 2.4), DARK);
};
function ladle(b, [x, y, z], r, hang) {
  b.drum([x, y, z], r, r * 1.5, DARK).drum([x, y - r * 0.9, z], r * 0.8, r * 0.5, IRON).rim([x, y + r * 0.72, z], r, PALE).rim([x, y, z], r * 1.02, RUST).drum([x, y + r * 0.76, z], r * 0.86, 0.6, MELT, 2.5).box([x, y + r * 2, z], [r * 2.3, r * 0.3, r * 0.35], YELLOW);
  for (const e of [-1, 1]) b.beam([x + e * r * 1.05, y, z], [x + e * r * 1.05, y + r * 2, z], r * 0.09, YELLOW, { square: true }).beam([x + e * r * 0.5, y + r * 2, z], [x + e * r * 0.5, hang, z], r * 0.05, DARK);
}

function* deck(b, { furnaces, halls, stacks }) {
  b.box([0, -6, 0], [290, 8, 176], IRON).box([0, -1.4, 0], [296, 2, 182], RUST).box([0, -17, 0], [250, 14, 140], DARK).box([0, -28, 0], [170, 10, 90], IRON);
  for (let k = -6; k <= 6; k++) for (const e of [-1, 1]) b.beam([k * 22, -10, e * 86], [k * 15, -32, e * 40], 2.2, DARK, { square: true });
  for (const e of [-1, 1]) { b.truss([-145, -9, e * 89], [145, -9, e * 89], 11, 24, RUST, 0.9).beam([-140, 5, e * 91], [140, 5, e * 91], 0.45, YELLOW); for (let k = 0; k < 24; k++) { b.box([-138 + k * 12, 2.5, e * 91], [1, 5, 1], YELLOW); if (k % 3 === 0) b.ball([-138 + k * 12, -3, e * 92], 1, WARM, 2.2); } }
  yield;
  for (const { x, z, size: s } of furnaces) { // a great bell, its throat open to the sky and its mouth to the front
    for (const [y, r, h, c] of [[17, 46, 34, DARK], [46, 41, 26, RUST], [70, 33, 24, IRON], [93, 25, 24, RUST], [112, 20, 16, DARK]]) b.drum([x, y * s, z], r * s, h * s, c);
    for (const [y, r] of [[2, 48], [34, 47], [59, 41], [82, 33], [104, 25], [119, 21]]) b.rim([x, y * s, z], r * s, y === 59 ? TEAL : PALE).rim([x, (y + 1.5) * s, z], r * s, DARK);
    b.drum([x, 120.5 * s, z], 17 * s, 1, MELT, 2.6);
    for (let k = 0; k < 16; k++) { const t = (k / 16) * TAU, at = (r, y) => [x + Math.sin(t) * r * s, y * s, z + Math.cos(t) * r * s]; b.beam(at(48, 0), at(34, 70), 1.6, IRON, { square: true }).beam(at(34, 70), at(21, 119), 1.3, IRON, { square: true }); if (k % 2) b.ball(at(42, 49), 3, MELT, 1.7).ball(at(35, 75), 1.5, WARM, 2.4); }
    const mouth = z + 48 * s; b.box([x, 15 * s, mouth + 2], [34 * s, 30 * s, 12], DARK).box([x, 13 * s, mouth + 8.4], [22 * s, 22 * s, 1], MELT, 2.2).box([x, 31 * s, mouth + 9], [38 * s, 6, 11], RUST);
    for (const e of [-1, 1]) b.box([x + e * 14.5 * s, 15 * s, mouth + 10], [7 * s, 34 * s, 8], PALE);
    b.box([x, 1.2, (mouth + 82) / 2], [12, 3.4, 82 - mouth], DARK).box([x, 2.8, (mouth + 82) / 2], [6, 1, 82 - mouth], MELT, 2.1);
  }
  b.box([0, 1.2, 74], [226, 3.4, 11], DARK).box([0, 2.7, 74], [221, 1, 5], MELT, 2.1);
  for (const x of [-60, 60]) b.box([x, -1, 92], [14, 6, 24], IRON).box([x, 2.4, 90], [6, 1, 26], MELT, 2.2).beam([x, 1, 102], [x, -25, 106], 2.3, MELT, { glow: 2.4 }).beam([x, -25, 106], [x, -DECK.over - 2, 107], 1.7, MELT, { glow: 2.1 });
  yield;
  for (const { e, tanks } of halls) {
    const x = e * 100;
    if (tanks) { for (const z of [-46, 12]) { b.drum([x, 30, z], 25, 60, z < 0 ? PALE : RUST).ball([x, 60, z], 25, IRON, 0, 0.35).drum([x, 3, z], 28, 7, DARK); for (const y of [16, 34, 52]) b.rim([x, y, z], 25.6, y === 34 ? TEAL : DARK); for (let k = 0; k < 9; k++) b.ball([x + Math.sin(k) * 25.5, 6 + k * 6.6, z + Math.cos(k) * 25.5], 0.9, WARM, 2); } b.beam([x, 50, -46], [x, 50, 12], 3, TEAL); continue; }
    b.box([x, 20, -14], [66, 40, 104], e < 0 ? RUST : IRON).box([x, 2, -14], [70, 6, 108], DARK);
    for (let k = 0; k < 5; k++) { const z = -56 + k * 21; b.box([x, 45, z], [68, 10, 12], TEAL).box([x, 51, z - 1], [71, 2.4, 15], PALE).box([x, 45.5, z + 6.2], [60, 5, 0.8], WARM, ROOM); }
    for (let k = 0; k < 5; k++) { const z = -53 + k * 19.5; windows(b, x + e * 33, k % 2 ? 25 : 18, z, 11, k % 2 ? 9 : 20, ['x', e], k === 2 ? COLD : WARM); b.box([x + e * 34.5, 20, z - 9.7], [2.5, 40, 2.5], DARK); }
    for (let k = 0; k < 3; k++) windows(b, x - 20 + k * 20, k === 1 ? 14 : 20, 38, 12, k === 1 ? 24 : 11, ['z', 1]);
  }
  stacks.forEach(({ x, z, r, h }, i) => {
    b.drum([x, h / 2, z], r, h, i % 2 ? RUST : PALE).drum([x, 6, z], r + 4, 14, DARK).drum([x, h - 14, z], r + 0.4, 9, RUST).drum([x, h - 32, z], r + 0.3, 6, RUST).rim([x, h, z], r + 1, DARK).drum([x, h + 0.3, z], r - 1.5, 0.6, MELT, 0.9).ball([x, h + 3, z + r], 1.6, RED, 2.6);
    for (let y = 30; y < h - 36; y += 32) b.rim([x, y, z], r + 1.6, YELLOW);
  });
  yield;
  b.truss([-GANTRY.half, GANTRY.high, GANTRY.z], [GANTRY.half, GANTRY.high, GANTRY.z], 9, 26, YELLOW, 0.9);
  for (const e of [-1, 1]) b.truss([e * GANTRY.half, 0, 52], [e * GANTRY.half, GANTRY.high, GANTRY.z], 8, 7, YELLOW, 0.8).box([e * GANTRY.half, 72, 62], [14, 8, 14], RUST).ball([e * GANTRY.half, 78, 62], 1.8, RED, 2.6).truss([e * 120, -6, DIP.z], [e * DIP.x, 12, DIP.z], 12, 7, RUST, 1.1).drum([e * DIP.x, 14, DIP.z], 5, 14, IRON);
  b.truss([0, -4, 88], [0, -4, 150], 14, 7, RUST, 1).drum([0, -2, STAGE.z], STAGE.r, 5, IRON).drum([0, 0.8, STAGE.z], 25, 0.6, PALE).drum([0, 1.2, STAGE.z], 20, 0.5, DARK).rim([0, 1, STAGE.z], STAGE.r, YELLOW).box([0, 1.9, STAGE.z], [12, 0.3, 3], YELLOW);
  for (const e of [-6, 6]) b.box([e, 1.9, STAGE.z], [3, 0.3, 20], YELLOW);
  for (let k = 0; k < 12; k++) b.ball([Math.sin(k / 12 * TAU) * 30, 2.4, STAGE.z + Math.cos(k / 12 * TAU) * 30], 1.2, k % 2 ? COLD : WARM, 2.2);
}
function pylon(b, x, z) {
  const low = -DECK.over - 14, high = PYLON.high, at = (a, c, q) => { const by = PYLON.splay + (1 - PYLON.splay) * q, w = 21 - 14 * q; return [x * by + a * w, low + (high - low) * q, z * by + c * w]; }, round = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (const [a, c] of round) { b.beam(at(a, c, 0), at(a, c, 1), 4.2, IRON, { square: true }); const p = at(a, c, 0.04); b.box(p, [13, 40, 13], DARK); }
  for (let k = 0; k < 10; k++) round.forEach((p, i) => { const q = round[(i + 1) % 4]; b.beam(at(...p, k / 10), at(...q, (k + 1) / 10), 1.7, RUST, { square: true }).beam(at(...p, k / 10), at(...q, k / 10), 1.9, IRON, { square: true }); if (k % 3 === 2 && i === 2) b.ball(at(...p, k / 10), 1.8, WARM, 2.3); });
  b.box([x, high + 5, z], [30, 14, 30], RUST).box([x, high + 14, z], [36, 4, 36], YELLOW).box([x, high + 20, z], [18, 9, 18], DARK).beam([x, high + 24, z], [x, high + 52, z], 1, IRON).ball([x, high + 53, z], 2.4, RED, 3);
  for (const e of [-1, 1]) windows(b, x + e * 15, high + 5, z, 18, 6, ['x', e]);
  b.box([Math.sign(x) * CORNER[0], 0, Math.sign(z) * CORNER[2]], [16, 18, 16], YELLOW);
}
const LINKS = new THREE.TorusGeometry(1, 0.27, 6, 14).scale(0.62, 1, 1).toNonIndexed();
function chain(b, { from, to, sag, hold }, size) {
  const n = Math.round(Math.hypot(...from.map((v, i) => v - to[i])) / (size * 1.5)); b.at(0, 0, 0);
  for (let k = 0; k < n; k++) { const p = V(...chainAt(from, to, sag, k / n)), q = V(...chainAt(from, to, sag, (k + 1) / n)), turn = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), q.clone().sub(p).normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), (k % 2) * Math.PI / 2)); b.part(LINKS, new THREE.Matrix4().compose(p.add(q).multiplyScalar(0.5), turn, V(size, size, size)), k % 7 === 3 ? RUST : LINK); }
  if (hold !== null) b.at(...to, hold).box([0, 0, 4], [34, 26, 30], IRON).box([0, 14, 4], [38, 4, 34], YELLOW).ball([0, 20, 4], 2, RED, 2.6);
}
const LEFT = {
  pipes(b) { for (let k = -4; k < 4; k++) b.beam([k * 15, 20, 0], [k * 15 + 14, 20, 0], 9, k % 3 ? RUST : IRON).beam([k * 15, 20, 0], [k * 15 + 2, 20, 0], 10, DARK); for (const x of [-50, -15, 20, 46]) for (const e of [-1, 1]) b.beam([x, -8, e * 14], [x, 20, e * 6], 2, DARK, { square: true }); b.beam([62, 9, 4], [84, -2, 14], 9, RUST); },
  ladle(b) { b.beam([0, 13, -14], [0, 13, 12], 17, DARK).beam([0, 13, 12], [0, 13, 15], 18, PALE).beam([0, 13, -20], [0, 13, -14], 13, IRON).beam([0, 13, 15], [0, 13, 15.5], 14, 0x120c0a).box([21, 8, 0], [3, 30, 4], YELLOW); },
  slag(b) { for (const [x, z, r] of [[0, 0, 30], [22, 8, 21], [-21, -6, 22], [4, -24, 20], [-4, 23, 19]]) b.part(HEAP, new THREE.Matrix4().compose(new THREE.Vector3(x, r * 0.4 - 3, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), x), new THREE.Vector3(r * 1.1, r * 0.8 + 6, r * 1.1)), 0x2b2624); },
  rails(b) { for (const e of [-4, 4]) b.beam([-60, 1, e], [60, 1, e], 0.7, RUST, { square: true }); for (let k = -10; k <= 10; k++) b.box([k * 6, 0, 0], [2, 1.2, 13], DARK); b.box([26, 8, 0], [22, 8, 12], RUST).box([26, 12.5, 0], [24, 1.4, 14], IRON); for (const x of [18, 34]) for (const e of [-5, 5]) b.ball([x, 3, e], 2.6, DARK); },
  lookout(b) { b.truss([0, -6, 0], [0, 54, 0], 13, 7, RUST, 1.1).box([0, 55, 0], [30, 2, 30], YELLOW).box([0, 64, 0], [20, 16, 20], IRON).box([0, 73, 0], [26, 2.5, 26], DARK).beam([0, 74, 0], [0, 96, 0], 0.7, IRON).ball([0, 97, 0], 1.7, RED, 3); for (const e of [-1, 1]) { windows(b, e * 10, 65, 0, 13, 6, ['x', e], COLD); windows(b, 0, 65, e * 10, 13, 6, ['z', e], COLD); } },
};

/** What is built (`built`, the sim's `countryWorks`), lit by `air` (GLSL) and `uniforms`: `{ still (what throws a shadow for good), meshes, material, update(time) }`. */
export function* buildWorks(built, air, uniforms) {
  const works = built.find((w) => w.moving)?.plan, still = builder(), yard = works && new THREE.Matrix4().compose(V(works.x, works.y, works.z), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), works.yaw), V(works.size, works.size, works.size));
  for (const { plan } of built) if (plan !== works) LEFT[plan.kind](still.at(plan.x, plan.y, plan.z, plan.yaw));
  let lamps = 'vec3 lampOn(vec3 at, vec3 f) { return fireOn(at, f) * 1.5; }';
  if (works) {
    yield* deck(still.on(yard), works);
    for (const e of [-1, 1]) for (const f of [-1, 1]) pylon(still.on(yard), e * PYLON.x, f * PYLON.z);
    yield;
    for (const c of works.chains) { chain(still, c, 8.5 * works.size); yield; }
    const lamp = (p, reach, c) => { const q = V(...p).applyMatrix4(yard); return `d = vec3(${q.toArray().map((v) => v.toFixed(1))}) - at; l = length(d); sum += vec3(${c.map((v) => v.toFixed(2))}) * max(0.25 + 0.75 * dot(f, d / l), 0.0) / (1.0 + l * l / ${(reach * works.size) ** 2 | 0}.0);`; };
    lamps = `vec3 lampOn(vec3 at, vec3 f) { vec3 d, sum = fireOn(at, f) * 1.5; float l; ${[...works.furnaces.flatMap(({ x, z, size }) => [lamp([x, 14, z + 74 * size], 28, [5, 1.7, 0.4]), lamp([x, 138 * size, z], 24, [3, 1, 0.25])]), lamp([-60, 16, 84], 24, [3, 1.1, 0.3]), lamp([60, 16, 84], 24, [3, 1.1, 0.3]), lamp([0, 60, 120], 60, [0.9, 0.65, 0.4]), lamp([-100, 74, 0], 34, [1.3, 0.9, 0.5]), lamp([100, 74, 0], 34, [1.3, 0.9, 0.5])].join(' ')} return sum; }`;
  }
  const material = builtPaint(air, uniforms, [0.1, 0.095, 0.1], { lamps, shadow: '', kinds: ROOMS }), meshes = [still.mesh(material)];
  if (!works) return { still: meshes[0], meshes, material, update() {} };
  const part = (draw) => { const b = builder(); draw(b); const mesh = b.mesh(material), stand = new THREE.Group(); mesh.matrixAutoUpdate = true; stand.matrixAutoUpdate = false; stand.matrix.copy(yard); stand.add(mesh); meshes.push(stand); return mesh; };
  const jib = part((b) => { b.truss([0, 0, -26], [0, 0, JIB.long], 8, 10, YELLOW, 0.8).box([0, -2, -26], [16, 12, 12], DARK).box([0, -7, 6], [10, 9, 10], RUST).beam([0, 22, 0], [0, 4, JIB.long], 0.7, DARK).beam([0, 22, 0], [0, 4, -26], 0.7, DARK).beam([0, 0, 0], [0, 23, 0], 2, IRON); ladle(b, [0, -40, JIB.long], 12, 0); });
  const pour = part((b) => b.beam([0, 0, 0], [0, -1, 0], 2, MELT, { glow: 2.4 })), fall = JIB.high - 40 + DECK.over;
  const trolleys = works.trolleys.map(() => part((b) => { b.box([0, 65, GANTRY.z], [18, 7, 13], RUST); ladle(b, [0, 24, GANTRY.z], 11, 64); })), dips = [-1, 1].map((e) => part((b) => ladle(b, [e * DIP.x, 0, DIP.z], 17, 64)));
  part((b) => b.truss([works.jib.side * JIB.x, 0, JIB.z], [works.jib.side * JIB.x, JIB.high - 8, JIB.z], 9, 8, YELLOW, 0.9));
  const now = working(works, 0), update = (time) => {
    working(works, time, now);
    const turn = works.jib.side * now.jib, x = works.jib.side * JIB.x; jib.position.set(x, JIB.high, JIB.z); jib.rotation.y = turn;
    pour.visible = now.tip > 0; pour.position.set(x + Math.sin(turn) * (JIB.long + 12), JIB.high - 42, JIB.z + Math.cos(turn) * (JIB.long + 12)); pour.scale.set(now.tip, fall, now.tip);
    for (let i = 0; i < trolleys.length; i++) trolleys[i].position.x = now.trolleys[i];
    for (let i = 0; i < dips.length; i++) dips[i].position.y = now.dips[i];
  };
  update(0);
  return { still: meshes[0], meshes, material, update };
}
