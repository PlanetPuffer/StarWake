// The Bloom's cruiser, two shapes, drawn with the Hive-ark's own kit (src/render/hivekit.js, hivefittings.js): an old
// hauler it found and put back to work. The world's units; forward is -z, up +y. Each gives `{ old, grown, lights }`.
import * as THREE from 'three';
import { hull } from '../../../src/gen/hivehull.js';
import { beam, blend, box, cable, carapace, collar, drum, hash, mix, oldSkin, shade } from '../../../src/render/hivekit.js';
import { GROWN, PAINT, bridge, deadGun, kit, lit, nozzle, oldPaint } from '../../../src/render/hivefittings.js';

const RUST = 0x6b4a3a;
const sum = (a, b, k = 1) => a.map((v, i) => v + k * b[i]);
const lerp = (a, b, t) => a.map((v, i) => mix(v, b[i], t));

/** A lattice girder from `a` to `b`: `w0` across at its root to `w1` at its tip, four chords and their diagonals. */
function girder(k, a, b, w0, w1, bays, color = PAINT.frame, thick = 2.6) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A).normalize();
  const u = new THREE.Vector3().crossVectors(d, Math.abs(d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).normalize(), v = new THREE.Vector3().crossVectors(d, u);
  const at = (t, i) => { const w = mix(w0, w1, t) / 2, s = [[1, 1], [-1, 1], [-1, -1], [1, -1]][i % 4]; return A.clone().lerp(B, t).addScaledVector(u, s[0] * w).addScaledVector(v, s[1] * w).toArray(); };
  for (let i = 0; i < 4; i++) k.add('old', cable([at(0, i), at(0.5, i), at(1, i)], thick, thick * 0.7, color, 4, 1));
  for (let n = 0; n < bays; n++) for (let i = 0; i < 4; i++) {
    const t0 = n / bays, t1 = (n + 1) / bays;
    k.add('old', cable(n % 2 ? [at(t0, i), at(t1, i + 1)] : [at(t0, i + 1), at(t1, i)], thick * 0.55, thick * 0.5, shade(color, 0.8), 4, 1), cable([at(t1, i), at(t1, i + 1)], thick * 0.6, thick * 0.6, shade(color, 0.9), 4, 1));
  }
}

/** A winch on a deck at `at`, its drum `long` across the ship, `r` thick: cheeks, wound line, its brake lit. */
function winch(k, [x, y, z], long, r) {
  const across = [1, 0, 0], from = x - long / 2;
  k.add('old', drum([from, y + r, z], across, r * 0.8, r * 0.8, long, 0x3b352f, 16), box([long + 8, 5, r * 2.3], [x, y - 1, z], PAINT.hullDark));
  for (let i = 1; i < 7; i++) k.add('old', collar([from + (long * i) / 7, y + r, z], across, r * 0.7, r * 0.93, 2.2, i % 2 ? 0x5a5148 : 0x463f38, 16));
  for (const s of [-1, 1]) {
    k.add('old', drum([x + s * (long / 2) - (s < 0 ? 4 : 0), y + r, z], across, r * 1.28, r * 1.28, 4, PAINT.hull, 16), box([5, r * 1.5, r * 1.5], [x + s * (long / 2 + 3), y + r * 0.6, z], PAINT.gun));
    k.add('lights', collar([x + s * (long / 2 + 5), y + r, z], [s, 0, 0], r * 0.55, r * 0.72, 0.8, lit(0.8), 16, 0, lit(0.8)));
  }
}

/** A grapnel hanging at `at`, its arms spread `r` and hooked up, on a line from `from`. */
export function grapnel(k, from, to, r, sag = 0.1, way = [0, -1, 0]) {
  const mid0 = sum(lerp(from, to, 0.5), [0, -sag * Math.hypot(...sum(to, from, -1)), 0]);
  k.add('old', cable([from, mid0, to], 2, 2, 0x5d574c, 5, 6));
  // Drawn hanging at the middle, then turned to point `way` and put in its place.
  const own = { old: [], grown: [], lights: [] }, at = [0, 0, 0], turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), new THREE.Vector3(...way).normalize());
  hook({ add: (key, ...g) => own[key].push(...g.flat(3)) }, at, r);
  for (const key of Object.keys(own)) for (const g of own[key]) k.add(key, g.applyQuaternion(turn).translate(...to));
}
function hook(k, at, r) {
  k.add('old', drum(sum(at, [0, -r * 0.5, 0]), [0, 1, 0], r * 0.32, r * 0.2, r * 0.6, PAINT.gun, 8));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4, p = (d, h) => [at[0] + Math.cos(a) * d * r, at[1] + h * r, at[2] + Math.sin(a) * d * r];
    k.add('grown', beam([p(0.1, -0.35), p(0.55, -1.05), p(1.05, -0.8), p(1.12, 0.05)], (t) => r * 0.34 * (1 - 0.8 * t), r * 0.2, PAINT.boneDark, PAINT.bone, { side: [-Math.sin(a), 0, Math.cos(a)], n: 8 }));
  }
  k.add('lights', cable([sum(at, [0, r * 0.12, 0]), sum(at, [0, -r * 0.3, 0])], r * 0.5, r * 0.4, lit(0.7), 6, 1));
}

const plated = { long: 24, strips: 18, inside: PAINT.inside, frame: PAINT.frame };
const torn = (some, z0 = -999, len = 1) => (z, u, seed) => hash(seed, 6) < some || (z - z0 < len && hash(seed, 3) < 0.8 * (1 - (z - z0) / len));
/** Broken frames and plate ends in a hold or a stump. */
const scrap = (k, [x, y, z], spread, n, salt) => { for (let i = 0; i < n; i++) k.add('old', box([2 + 9 * hash(i, salt), 1.5 + 5 * hash(i, salt + 1), 6 + 24 * hash(i, salt + 2)], [x + spread[0] * (hash(i, salt + 3) - 0.5), y + spread[1] * (hash(i, salt + 4) - 0.3), z + spread[2] * (hash(i, salt + 5) - 0.5)], [PAINT.gun, PAINT.frame, RUST, PAINT.hull][i % 4], [hash(i, salt + 6) - 0.5, 2 * hash(i, salt + 7), hash(i, salt + 8) - 0.5])); };

/** A: a salvage hauler: a blunt armoured fore block, an open cage of ribs amidships with a wreck held in it, an engine block aft, and four long booms swung out from its shoulders with a grapnel on each. */
export function trawlerA() {
  const k = kit(), { add } = k;
  const F = hull([[-146, 13, 12, 14, 0, -4], [-136, 27, 22, 25, 0, -3], [-110, 36, 29, 33, 0, 0], [-60, 38, 31, 35, 0, 0], [-34, 34, 29, 32, 0, 0]], 'slab', { steps: 22 });
  const E = hull([[64, 26, 24, 26, 0, 0], [76, 35, 32, 34, 0, 0], [122, 35, 31, 33, 0, 0], [140, 27, 24, 26, 0, 0]], 'slab', { steps: 16 });
  const stripe = (z, u, s) => (Math.abs(Math.abs(u - 0.5) - 0.25) < 0.035 && z < -48 ? shade(PAINT.band, 0.5 + 0.35 * hash(s, 9)) : oldPaint()(z, u, s));
  add('old', ...oldSkin(F, { ...plated, long: 18, strips: 20, gone: (z, u, s) => hash(s, 6) < 0.05 || (z < -128 && hash(s, 3) < 0.35), paint: stripe }));
  add('old', ...oldSkin(E, { ...plated, long: 18, strips: 18, gone: torn(0.05), paint: (z, u, s) => blend(oldPaint()(z, u, s), 0x5c4c42, 0.35) }));
  // The backbone between them: two girders over, one under, and the cage's hoops.
  for (const [x, y] of [[17, 25], [-17, 25], [0, -27]]) girder(k, [x, y, -38], [x, y, 70], 12, 12, 9, PAINT.frame, 3.2);
  for (const z of [-30, 58]) add('old', box([54, 50, 7], [0, 0, z], PAINT.hullDark), box([44, 40, 9], [0, 0, z], PAINT.inside));
  // The wreck in the cage: another ship's forebody, half taken to pieces, lit from inside.
  const W = hull([[-22, 5, 6, 7, 2, -2], [0, 13, 10, 12, 1, -2], [30, 14, 11, 12, 0, -1], [50, 11, 9, 9, 0, 0]], 'slab', { steps: 10 });
  add('old', ...oldSkin(W, { long: 12, strips: 14, inside: 0x0c0b0d, frame: RUST, gone: (z, u, s) => hash(s, 6) < 0.34, paint: (z, u, s) => shade(hash(s, 2) < 0.25 ? 0x9a9fa4 : 0x5f656c, 0.7 + 0.4 * hash(s, 4)) }));
  scrap(k, [0, 0, 22], [34, 28, 56], 22, 31);
  for (const [z, a] of [[-6, 0.4], [18, 2.4], [40, 4.1]]) add('lights', cable([0, 1, 2, 3].map((i) => [Math.cos(a + i * 0.5) * 15, Math.sin(a + i * 0.5) * 13, z + 3 * i]), 1.8, 1, lit(0.5), 4, 4));
  // Ribs that grew round the cage and closed on what it holds, no two alike.
  for (let i = 0; i < 7; i++) for (const s of [1, -1]) {
    const z = -18 + i * 11.5 + (s > 0 ? 0 : 4), full = hash(i, s + 4) < 0.75 ? 1 : 0.62;
    const p = (a, r) => [s * Math.sin(a) * r, Math.cos(a) * r * 0.9, z + 7 * Math.sin(a)];
    add('grown', beam([p(0.35, 34), p(1.0, 37), p(1.0 + 0.7 * full, 36), p(1.0 + 1.45 * full, 30)], (t) => 9 - 5.5 * t, 6, PAINT.root, i % 3 ? PAINT.lip : PAINT.bone, { side: [0, 0, 1], n: 10 }));
  }
  // The bridge on the fore block, a dead gun, windows.
  bridge(k, [0, 27, -78], { k: 0.62 });
  deadGun(k, [0, 29, -122], 0.35);
  for (const s of [1, -1]) for (let i = 0; i < 6; i++) if (hash(i, s + 3) < 0.7) add('lights', box([0.8, 2.2, 3.4], F.point(-108 + i * 10, s > 0 ? 0.17 : 0.83, 1.4), lit(0.32, PAINT.warm)));
  // Four booms from its shoulders, out and forward, a winch at each heel, stays back to the block, a grapnel ahead of each tip.
  const tips = [], heels = [];
  for (const [sx, sy, reach] of [[1, 1, 1], [-1, 1, 0.9], [1, -1, 0.92], [-1, -1, 1]]) {
    const heel = [sx * 33, sy * 25, -48], elbow = [sx * 96 * reach, sy * 66 * reach, -52], tip = [sx * 118 * reach, sy * 80 * reach, -118 * reach];
    girder(k, heel, elbow, 18, 13, 7, PAINT.frame, 3.6);
    girder(k, elbow, tip, 13, 7, 6, PAINT.frame, 3.2);
    add('old', box([15, 13, 16], elbow, PAINT.hullDark, [0, 0, sx * sy * 0.6]), box([9, 8, 11], tip, PAINT.gun));
    add('old', box([20, 17, 26], heel, PAINT.hullDark, [0, 0, sx * sy * 0.62]));
    // The winch, seated in the heel, its lit brake turned out: what a line runs back to, and what to shoot.
    const w = [heel[0] + sx * 10, heel[1] + sy * 9, heel[2]], n = [sx * 0.75, sy * 0.66, 0];
    add('old', drum(sum(w, n, -6), n, 13, 13, 5, PAINT.hull, 16), drum(sum(w, n, -1), n, 9.5, 9.5, 11, 0x4a4138, 16), drum(sum(w, n, 10), n, 13, 12, 4, PAINT.hull, 16));
    for (let i = 0; i < 4; i++) add('old', collar(sum(w, n, 0.5 + i * 2.5), n, 8.5, 10.6, 1.4, i % 2 ? 0x6a5d4e : 0x52473c, 16));
    add('lights', collar(sum(w, n, 14.2), n, 6, 8.4, 0.9, lit(0.9), 16, 0, lit(0.9)));
    for (const t of [0.5, 1]) add('old', cable([[sx * 20, sy * 28, -116], lerp([sx * 20, sy * 28, -116], lerp(elbow, tip, t), 0.5), lerp(elbow, tip, t)], 1.5, 1.5, 0x4c463e, 4, 4));
    // What grew holds each elbow, and runs down the boom.
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; add('grown', beam([sum(lerp(heel, elbow, 0.5), [0, Math.cos(a) * 7, Math.sin(a) * 7]), sum(elbow, [sx * 5, sy * 4 + Math.cos(a) * 9, Math.sin(a) * 9]), sum(lerp(elbow, tip, 0.42), [Math.cos(a) * 6, Math.sin(a) * 6, 0])], (t) => 8 - 4.5 * t, 4, PAINT.root, PAINT.lip, { side: [0, 0, 1], n: 8 })); }
    tips.push(tip); heels.push(w);
    grapnel(k, tip, sum(tip, [-sx * 3, -sy * 2, -34]), 11, 0, [0, 0, -1]);
  }
  // Plates grown over its belly and up one side, clamps between the fore block and the cage.
  add('grown', carapace(F, { z0: -112, z1: -36, rows: 4, count: 7, arc: [0.3, 0.72], ...GROWN, lift: 5 }), carapace(E, { z0: 72, z1: 134, rows: 3, count: 8, arc: [0.12, 0.66], ...GROWN, lift: 5 }));
  for (const a of [0.12, 0.38, 0.62, 0.88]) add('grown', beam([F.point(-64, a, 3), F.point(-40, a, 6), [Math.sin(a * Math.PI * 2) * 33, Math.cos(a * Math.PI * 2) * 30, -10], [Math.sin(a * Math.PI * 2) * 30, Math.cos(a * Math.PI * 2) * 27, 14]], (t) => 17 - 11 * t, 8, PAINT.root, PAINT.lip, { side: [Math.cos(a * Math.PI * 2), -Math.sin(a * Math.PI * 2), 0], n: 9 }));
  for (const u of [0.27, 0.73]) for (const [a, b] of [[-104, -80], [-62, -42]]) add('lights', cable(F.line(a, b, u, 5, 10), 1.7, 1, lit(0.5), 4, 2));
  nozzle(k, [16, 0, 164], 14, 28);
  nozzle(k, [-16, 0, 164], 14, 28);
  return { ...k.by, tips, heels };
}

/** B: a salvage catamaran: two old hulls of different wars bridged over, the slip between them roofed with grown ribs, two jaws at its mouth. */
export function trawlerB() {
  const k = kit(), { add } = k;
  const P = hull([[-128, 5, 9, 12, -52, 2], [-104, 18, 18, 24, -52, 0], [-40, 25, 24, 28, -50, 0], [70, 25, 24, 28, -50, 0], [132, 19, 18, 22, -50, 2]], 'slab', { steps: 36 });
  const S = hull([[-146, 4, 8, 10, 56, 6], [-116, 17, 20, 20, 55, 3], [-30, 23, 26, 26, 52, 0], [60, 23, 26, 26, 52, 0], [118, 17, 20, 20, 52, 0]], 'slab', { steps: 36 });
  add('old', ...oldSkin(P, { ...plated, strips: 16, gone: torn(0.05), paint: (z, u, s) => blend(oldPaint()(z, u, s), 0x62666a, 0.4) }));
  add('old', ...oldSkin(S, { ...plated, strips: 16, gone: torn(0.05, -146, 20), paint: oldPaint((u, z) => Math.abs(u - 0.27) < 0.035 && z < 40) }));
  // Bridging decks, a house on them, the slip open between.
  for (const [z, l] of [[-18, 26], [44, 34], [100, 22]]) add('old', box([92, 9, l], [0, 21, z], PAINT.hullDark), box([84, 5, l - 6], [0, 27, z], PAINT.hull));
  bridge(k, [22, 28, 44], { k: 0.7 });
  girder(k, [-26, 28, 44], [-30, 96, 30], 14, 8, 6);
  girder(k, [-30, 96, 30], [-10, 84, -84], 9, 5, 9);
  add('old', cable([[-30, 98, 30], [-24, 98, -20], [-10, 86, -84]], 1.8, 1.8, 0x4c463e, 4, 4));
  grapnel(k, [-10, 84, -84], [-6, 22, -92], 14, 0);
  winch(k, [-30, 26, 72], 26, 9);
  for (let i = 0; i < 8; i++) { // ribs that roof the slip
    const z = -78 + i * 13, w = 1 - 0.05 * i;
    if (z > -36 && z < 0) continue;
    for (const s of [1, -1]) add('grown', beam([[s * 38, 14, z], [s * 32 * w, 34, z - 3], [s * 17, 44, z - 6], [s * 3, 40, z - 10]], (t) => 9 - 5 * t, 6, PAINT.root, PAINT.bone, { side: [0, 0, 1], n: 7 }));
  }
  for (const s of [1, -1]) { // its jaws
    const x0 = s > 0 ? 56 : -52;
    add('grown', beam([[x0 - s * 10, 0, -96], [x0 + s * 8, 0, -140], [x0 - s * 4, 0, -176], [x0 - s * 32, 0, -196]], (t) => 24 * (1 - 0.93 * t), 13, PAINT.root, PAINT.lip, { side: [0, 1, 0], n: 9 }));
    const h = s > 0 ? S : P;
    add('grown', carapace(h, { z0: -100, z1: 116, rows: 7, count: 5, arc: s > 0 ? [0.4, 0.68] : [0.32, 0.6], ...GROWN, lift: 5 }));
    for (const [a, b] of [[-70, -40], [20, 60]]) add('lights', cable(h.line(a, b, s > 0 ? 0.27 : 0.73, 5, 14), 1.8, 1, lit(0.5), 4, 2));
    for (let i = 0; i < 6; i++) if (hash(i, s + 8) < 0.6) add('lights', box([0.8, 2.4, 3.6], h.point(-80 + i * 12, s > 0 ? 0.2 : 0.8, 1.2), lit(0.34, PAINT.warm)));
  }
  // What is in the slip: a wreck half gone.
  add('lights', box([50, 0.6, 120], [0, -14, 20], lit(0.05)));
  scrap(k, [0, -2, 24], [46, 22, 110], 40, 57);
  nozzle(k, [-50, 2, 158], 15, 28);
  nozzle(k, [52, 0, 146], 13, 28);
  return k.by;
}
