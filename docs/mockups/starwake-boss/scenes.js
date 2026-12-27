// The film's scenes and the sheet's pictures: what stands where at second `t`, in the world's units. One empty model, `SET`,
// is what the round shows; everything rides on it (its `load`), so each scene is a function of the second alone.
import * as THREE from 'three';
import { TAU, clamp, ease, hash, mix } from './blocks.js';
import { COLD, RUST, WARM, add, burst, lerp, put, shots, sub, unit } from './fx.js';
import { DRIVE, ENGINES, HOLDS, N, NEST, PETALS, R, bowPoint, mouthOf, on as ringPoint, shipGun, stands } from './gate.js';

const Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3();
/** Point `p` of the thing `o` ({ at, yaw, pitch, roll }) in the world, `p` in the world's units from its middle. */
export const on = (o, p) => V.fromArray(p).applyQuaternion(Q.setFromEuler(E.set(o.pitch ?? 0, o.yaw ?? 0, o.roll ?? 0, 'YXZ'))).toArray().map((v, i) => v + o.at[i]);
const facing = (o, p) => sub(on(o, p), o.at);
export const flicker = (t, i = 0) => 0.88 + 0.12 * Math.sin(t * 31 + i * 2.3) * Math.sin(t * 17 + i);
/** Turned to fly along `d`, leaning `roll`. */
export const heading = (d, roll = 0) => { const [x, y, z] = unit(d); return { yaw: Math.atan2(-x, -z), pitch: Math.asin(y), roll }; };
export const yours = (at, d, roll = 0) => ({ model: 'your ship', at, ...heading(d, roll) });
/** A fighter's engine light, so a speck of a ship is seen. */
export const lit = (fx, o, hex = COLD, k = 1) => { if (k < 0.5) return; const b = on(o, [0, 0, 5]); put(fx, 'glow', [b, 3.6 * k, hex, 0.55 * Math.min(1, k)]); put(fx, 'flame', [b, facing(o, [0, 0, 1]), 0.9 * Math.min(1.2, k), 15 * k, hex, 0.45]); };
/** The Starwake at `o`, its wake laid along the places it has been, `was(age)`. */
function starwake(things, fx, o, state, was = null, burn = 1) {
  things.push({ model: 'starwake no side', ...o, state: { speed: 0.6, burn: 30 * burn, ...state } });
  for (const s of [-1, 1]) if (burn) put(fx, 'glow', [on(o, [s * 2.6, 0, 6.4]), 5, WARM, 1.2 * burn]);
  if (was) for (const s of [-1, 1]) {
    const rows = Array.from({ length: 48 }, (_, i) => (i / 47) ** 1.4 * 2.6).map((age) => { const q = was(age), wide = 0.35 + 1.1 * clamp(age * 2) + age * 0.7, k = 1.1 * (1 - age / 2.6) ** 1.3; return [[-1, 0.15], [0, 1], [1, 0.15]].map(([e, l]) => [...on(q, [s * 7.6 + e * wide, 0.2 + e * 0.6, 2]), l * k]); });
    put(fx, 'curtain', { rows, hex: WARM, k: 1.3 });
  }
}
export const DEG = Math.PI / 180, RED = 0xff4a30, LIME = 0xb6f258, GREEN = 0x86e04a, MINE = 0xb8ffb0;
/** Point `p` of arc `i` (its own drawing's measures) in the world, the ring at `o` in state `s`. */
export const ofArc = (o, s, i, p) => { const { at, turn } = stands(i, s); return on(o, V.fromArray(p).applyQuaternion(turn).toArray().map((v, c) => (v + at[c]) * 10)); };
/** The point `(d, r, z)` of an arc, `d` in degrees round it. */
export const arcAt = ([d, r, z]) => ringPoint(d * DEG, r, z);
/** What a warship's guns throw, by whose it was; a horn's are the Bloom's. */
export const shotOf = (i) => (HOLDS[i] === 'bastion' ? RUST : HOLDS[i] ? COLD : LIME);
/** What burns on arc `i`: its veins, a slow beat that runs round the ring; its gun's mouth; its engine on the rim and, behind, its great drive. `at(p)`: a point of the arc in the world. */
export function arcLight(fx, at, t, i, { light = 1, wake = 1, burn = 1, long = 230 }) {
  for (const d of [-20, 14]) { const beat = 0.35 + 0.65 * Math.max(0, Math.sin(t * 2.6 - (i * 60 + d) * DEG * 2)) ** 3; put(fx, 'glow', [at(arcAt([d, R - 11, -9])), 95, RED, 0.3 * light * beat], [at(arcAt([d, R + 2, 13])), 80, RED, 0.2 * light * beat]); }
  put(fx, 'glow', [at(arcAt(mouthOf(i))), 26 * Math.max(0.01, wake), LIME, 0.4 * light * wake]);
  if (burn <= 0) return;
  const c = Math.cos(-34 * DEG), n = Math.sin(-34 * DEG);
  for (const [r, z, wide] of ENGINES) { const w = wide * 8, q = [c * r + n * 2.8, n * r - c * 2.8, z], p = at(q), d = sub(at([q[0] + n, q[1] - c, z]), p); put(fx, 'flame', [p, d, w, long * 0.7 * burn * flicker(t, i + r), GREEN, 0.45 * Math.min(1, burn)]); put(fx, 'glow', [p, w * 1.8, GREEN, 0.4 * Math.min(1, burn)]); }
  if (HOLDS[i]) { const [r, z, w] = DRIVE, p = at(arcAt([0, r, z])), way = sub(at(arcAt([0, r, z + 1])), p); put(fx, 'flame', [p, way, w * 8, w * 34 * burn * flicker(t, i), GREEN, 0.75 * Math.min(1, burn)]); put(fx, 'glow', [p, w * 11, GREEN, 0.22 * Math.min(1, burn)]); }
}
/** The Gate at `o` in state `s` (gate.js), with its light: `light` its seams, `burn` its engines, `heart` its gold. */
export function gate(things, fx, o, s, { t, light = 1, burn = 1, heart = 1, model = 'Gate' }) {
  things.push({ model, ...o, state: s });
  for (let i = 0; i < N; i++) if (!s.out?.includes(i)) arcLight(fx, (p) => ofArc(o, s, i, p), t, i, { light, wake: s.wake ?? 0, burn });
  if (s.husk) return o;
  const open = clamp(s.door ?? 0), roll = s.spin ?? 0, local = (r, a, z) => on(o, [Math.cos(a) * r, Math.sin(a) * r, z]);
  // The road through it: its own green light, a skin of light over the hole, inside the open door.
  if (open > 0.05) {
    const deep = [[190, 146, 0], [152, 154, 0.4], [104, 164, 0.32], [54, 172, 0.36], [5, 178, 0.26]];
    put(fx, 'curtain', { rows: deep.map(([r, z, lit]) => Array.from({ length: 37 }, (_, i) => { const a = (i / 36) * TAU; return [...local(r, a, z), lit * (0.62 + 0.38 * Math.sin(a * 6 + z * 0.012 - t * 2.4))]; })), hex: GREEN, k: 1.15 * open * light });
    put(fx, 'glow', [local(0, 0, 250), 260, GREEN, 0.8 * open * light], [local(0, 0, 230), 70, 0xe8ffd0, 1.1 * open * light]);
  }
  const h = V.fromArray(NEST).multiplyScalar(open).applyAxisAngle(new THREE.Vector3(0, 0, 1), roll).toArray().map((v) => v * 10), at = on(o, [h[0], h[1], mix(-30, h[2] - 40, open)]);
  put(fx, 'glow', [at, mix(120, 90, open), WARM, 0.7 * heart * flicker(t)], [at, 30, 0xffffff, 0.5 * heart]);
  // Threads from arc to arc of a wheel, once the ring is broken.
  const u = s.apart ?? 0;
  if (u > 0.2 && !s.torn) for (let i = 0; i < N; i++) { const j = (i + 2) % N; if (s.out?.includes(i) || s.out?.includes(j)) continue; const a = ofArc(o, s, i, ringPoint(33 * DEG, R - 2, 0)), b = ofArc(o, s, j, ringPoint(-34 * DEG, R - 2, 0)), m = add(o.at, sub(lerp(a, b, 0.5), o.at), 1.13); for (const q of [0, 1, 2, 3, 4, 5]) { const c = (v) => lerp(lerp(a, m, v), lerp(m, b, v), v); put(fx, 'line', [c(q / 6), c((q + 1) / 6), 6, RED, 1.2 * u]); } }
  return o;
}
/** The heart, bare, at `o`: `grown` its armour, and its gold. */
export function heart(things, fx, o, s, { t, burn = 1, light = 1 }) {
  things.push({ model: 'the heart', ...o, state: s });
  const back = facing(o, [0, 0, 1]), at = on(o, [0, 0, -20]);
  put(fx, 'glow', [at, 400 * light, WARM, 1.1 * light * flicker(t)], [at, 150, WARM, 1.2 * light], [at, 100, 0xffffff, 1.1 * light]);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + (s.spin ?? 0), p = on(o, [Math.cos(a) * 345, Math.sin(a) * 345, 90]); put(fx, 'glow', [on(o, [Math.cos(a) * 360, Math.sin(a) * 360, -90]), 90, RED, 0.4]); if (burn > 0) { put(fx, 'flame', [p, back, 34, 300 * burn * flicker(t, i), GREEN, 0.9]); put(fx, 'glow', [p, 80, GREEN, 0.5]); } }
}
/** A small gate at `p` facing `d`, `open` 0 to 1: a grown thing with a green light in it. */
export function smallGate(things, fx, p, d, open, t, i = 0) {
  if (open <= 0) return;
  things.push({ model: 'small gate', at: p, ...heading(d, t * 0.8 + i), scale: 0.85 * ease(open) });
  put(fx, 'glow', [p, 85 * open, GREEN, 0.55 * open], [p, 34 * open, LIME, 0.6 * open]);
  const o = { at: p, ...heading(d) }; put(fx, 'curtain', { rows: [0.05, 1].map((k, q) => Array.from({ length: 19 }, (_, j) => [...on(o, [Math.cos((j / 18) * TAU) * 42 * k * open, Math.sin((j / 18) * TAU) * 42 * k * open, 0]), q ? 0.7 : 0.2])), hex: GREEN, k: 0.55 });
}
/** Your own fire from `me` at `to`. */
export const mine = (fx, me, to, t, t0, n = 24) => shots(fx, add(me.at, facing(me, [0, 0, -12])), to, t, { t0, n, gap: 0.12, speed: 900, wide: 1.6, long: 26, hex: MINE, flash: 6 });
/** A shell that flies from `a` to `b` in `long` seconds from `t0`, and bursts there. */
function shell(fx, a, b, t, t0, long, size, salt = 0) { const u = (t - t0) / long; if (u > 0 && u < 1) put(fx, 'bolt', [lerp(a, b, u), sub(b, a), 7, 46, RUST, 1.5]); if (u > 0 && t - t0 < 0.1) put(fx, 'glow', [a, 70, RUST, 1.8]); burst(fx, b, t - t0 - long, size, salt, RUST, 0.8); }
/** The point of arc `i`'s bow, and the way it points. */
export const bowOf = (o, s, i) => { const p = ofArc(o, s, i, bowPoint(i, s)), q = ofArc(o, s, i, bowPoint(i, s, 6)); return [p, unit(sub(p, q))]; };

/** The five stages, still. */
export const STAGES = [{ spin: 1.9 }, { spin: 1.9, wake: 1, door: 1 }, { spin: 1.9, wake: 1, door: 1, unfold: 1 }, { spin: 1.9, wake: 1, apart: 1, roll: 0.12 }, { heart: true, grown: 1, spin: 0.2 }];
/** Every scene: `(t) => { eye, look }`, what stands in it put in `things`, what burns in `fx`. */
export const SCENES = {
  // ---- 1. Asleep ----
  sleeps(t, things, fx) { // one shut ring of armour, hardly lit; you come up on it, and it opens its eyes: six guns, one closing ring of bolts
    const s = { spin: 0.16 * t, guns: ease((t - 1.2) / 0.8) }, o = { at: [-30, 60, -1050 + 60 * t], yaw: Math.PI + 0.42 - 0.07 * t, pitch: 0.08 }, me = yours([150 - 60 * t, -70 - 10 * t, 520 - 60 * t], [-0.25, 0.04, -1], 0.4 * Math.cos(t * 1.3)), g = clamp((t - 1.5) / 0.8) * (t < 3.6 ? 1 : 0);
    gate(things, fx, o, s, { t, light: 0.45 + 0.5 * g, burn: 0.35, heart: 0.25 });
    for (let i = 0; i < N; i++) { const p = ofArc(o, s, i, arcAt(mouthOf(i))); if (g) put(fx, 'glow', [p, 60 * g, LIME, 1.5 * g]); for (const at of [2.35, 3.0]) shots(fx, p, [20, -70, 170], t, { t0: at, n: 1, speed: 620, hex: LIME, wide: 7, long: 80, flash: 70, reach: Math.hypot(...sub(p, [20, -70, 170])) }); }
    things.push(me); lit(fx, me); mine(fx, me, on(o, [0, 300, 0]), t, 1.4);
    return { eye: add(me.at, [14, 28, 104]), look: [-30, 50, -500] };
  },
  pinwheel(t, things, fx) { // its engines swing out: a flat sheet of fire round the whole rim
    const s = { spin: 0.5 * t + 0.5 * Math.max(0, t - 1.4) ** 2 }, o = { at: [40, 0, -420], yaw: Math.PI + 0.55, pitch: -0.62 }, u = ease((t - 1.5) / 0.7) * (1 - ease((t - 3.7) / 0.6)), g = clamp((t - 0.2) / 1.2);
    gate(things, fx, o, s, { t, light: 0.6, burn: 0.4 + 0.9 * g, heart: 0.25 });
    if (u > 0) for (const z of [-14, 22]) put(fx, 'curtain', { rows: [0, 0.3, 0.7, 1].map((r, q) => Array.from({ length: 73 }, (_, i) => { const a = (i / 72) * TAU + r * 0.55, w = 545 + r * 270 * u * (0.86 + 0.14 * Math.sin(i * 1.7 + t * 9)); return [...on(o, [Math.cos(a) * w, Math.sin(a) * w, z]), [1, 0.75, 0.34, 0][q] * (0.7 + 0.3 * Math.sin(i * 2.6 - t * 14))]; })), hex: GREEN, k: 1.1 * u });
    [[-560, 220, 380], [420, 300, 330], [700, -60, 200]].forEach((p, i) => { const m = yours(add(p, [90 * t * (i % 2 ? 1 : -1), 90 * t, 30 * t]), [i % 2 ? 1 : -1, 1, 0.3], 0.5); things.push(m); lit(fx, m, COLD, 1.6); });
    return { eye: [-60 + 30 * t, 330, 1150], look: [20, 0, -380] };
  },
  // ---- 2. Awake ----
  wakes(t, things, fx) { // its lids lift, the warships' decks come up, its door goes back; then both navies' guns
    const u = ease((t - 0.3) / 1.5), s = { spin: 0.2 + 0.24 * t, wake: u, door: ease((t - 0.7) / 1.2) }, o = { at: [10, 40, -700], yaw: Math.PI + 0.45 - 0.09 * t, pitch: 0.05 }, me = yours([-150 + 60 * t, -90, 700 - 30 * t], [0.3, 0.12, -1], -0.35);
    gate(things, fx, o, s, { t, light: 0.5 + 0.8 * u, burn: 0.4 + 0.6 * u, heart: u });
    things.push(me); lit(fx, me); mine(fx, me, on(o, [0, -300, 0]), t, 1.2, 28);
    for (let i = 0; i < N; i++) { if (!HOLDS[i]) continue; const gun = ofArc(o, s, i, shipGun(i, s)), at = 2.3 + i * 0.2; if (HOLDS[i] !== 'bastion') shots(fx, gun, add(me.at, [30, 10, 0]), t, { t0: at, n: 5, gap: 0.09, speed: 1100, hex: COLD, wide: 3, long: 60, flash: 60, reach: Math.hypot(...sub(gun, me.at)) - 60 }); else { const to = add(me.at, [(i - 3) * 110, 90 - i * 20, -260]); shell(fx, gun, to, t, at, 0.75, 120, i); } }
    return { eye: add(me.at, [16, 30, 112]), look: [-20, 20, -400] };
  },
  road(t, things, fx) { // small gates grow open round you, and its shells come out of them
    const o = { at: [170, 130, -1250], yaw: Math.PI - 0.25, pitch: 0.05 }, s = { spin: 0.4 + 0.25 * t, wake: 1, door: 1 }, me = yours([30 * t, -10 + 26 * t, 110 - 30 * t], [0.3, 0.25, -1], -0.7 * Math.sin(t * 1.5));
    gate(things, fx, o, s, { t });
    [[-190, 95, -230], [165, -95, -190], [60, 165, -320], [-120, -95, 0], [250, 55, -80]].forEach((p, i) => {
      const from = 0.4 + i * 0.55, u = clamp((t - from) / 0.5) * (1 - clamp((t - from - 2.6) / 0.4)), aim = sub(add(me.at, [12, 6, -14]), p), hex = i % 2 ? RUST : COLD;
      smallGate(things, fx, p, aim, u, t, i);
      if (u > 0 && t < from + 1.3) put(fx, 'line', [p, add(p, unit(aim), 300 * u), 0.35, LIME, 0.9]);
      shots(fx, p, add(p, aim), t, { t0: from + 1.3, n: 4, gap: 0.13, speed: 620, hex, wide: 3, long: 40, flash: 45, reach: Math.hypot(...aim) + 20 });
    });
    things.push(me); lit(fx, me); mine(fx, me, [165, -95, -190], t, 1.6, 9);
    return { eye: add(me.at, [16, 30, 110]), look: add(me.at, [10, 12, -220]) };
  },
  doorShuts(t, things, fx) { // it comes over you, and you are through before its petals shut
    const s = { spin: 0.3 + 0.35 * t, wake: 1, door: 1 - ease((t - 1.75) / 0.9) }, o = { at: [0, 0, mix(-820, 260, clamp(t / 3.4))], yaw: Math.PI + 0.12, pitch: -0.03 }, me = yours([14 * t, 6, mix(260, -560, clamp(t / 3.4))], [0.05, 0, -1], 0.5);
    gate(things, fx, o, s, { t }); things.push(me); lit(fx, me, COLD, 3);
    const k = clamp((t - 0.9) / 0.6) * clamp((3 - t) / 0.3); if (k > 0) for (let i = 0; i < PETALS; i++) { const a = (i / PETALS) * TAU + s.spin, p = on(o, [Math.cos(a) * 262, Math.sin(a) * 262, -20]); put(fx, 'glow', [p, 85 * k, LIME, 1.1 * k]); }
    return { eye: [330 + 190 * t, 130 + 50 * t, 800 - 40 * t], look: [20, 0, mix(-420, 60, ease(t / 3.4))] };
  },
  // ---- 3. Unfolded ----
  unfolds(t, things, fx) { // six bows swing out of the ring; each fires down its own length
    const u = ease((t - 0.3) / 1.4), s = { spin: 0.3 + 0.2 * Math.min(t, 2.6), wake: 1, door: 1, unfold: u }, o = { at: [0, -10, -260], yaw: Math.PI + 0.3, pitch: -0.26 };
    gate(things, fx, o, s, { t, light: 1.1 });
    for (let i = 0; i < N; i++) {
      const [p, d] = bowOf(o, s, i), at = 3 + i * 0.12, g = clamp((t - 1.7) / 1.1) * (t < at ? 1 : 0), hex = shotOf(i);
      if (g) { put(fx, 'glow', [p, 95 * g, hex, 1.7 * g]); put(fx, 'line', [p, add(p, d, 560 * g), 1.4, hex, 0.8 * g]); }
      shots(fx, p, add(p, d), t, { t0: at, n: 3, gap: 0.22, speed: 900, hex, wide: 15, long: 170, flash: 170, reach: 1300 });
    }
    [[-720, 210, 60], [690, 330, -40], [560, -330, 120], [-420, -420, 160]].forEach((p, i) => { const m = yours(add(p, [50 * t * (p[0] > 0 ? 1 : -1), 40 * t, 0]), [p[0] > 0 ? 1 : -1, 0.6, -0.3], 0.5); things.push(m); lit(fx, m, COLD, 1.6); });
    return { eye: [-190 + 45 * t, 210, 1480], look: [0, 0, -180] };
  },
  cartwheel(t, things, fx) { // on its edge, its bows for spokes, it rolls straight through where you are
    const z = mix(-1700, 340, clamp(t / 4.8) ** 1.05), o = { at: [-420, 80, z], yaw: Math.PI / 2 + 0.72, pitch: 0, roll: 0 }, s = { spin: -t * 1.5, wake: 0.6, door: 1, unfold: 1 }, me = yours([mix(-150, 230, ease((t - 1.1) / 1.9)), -40, 420 - 30 * t], [0.75, 0.05, -1], -0.9 * ease((t - 1) / 0.8) * (1 - ease((t - 3) / 1)));
    gate(things, fx, o, s, { t, light: 1.1, burn: 0.7 }); things.push(me); lit(fx, me);
    for (let i = 0; i < N; i++) { const [p] = bowOf(o, s, i); put(fx, 'glow', [p, 60, shotOf(i), 1]); }
    return { eye: add(me.at, [10, 30, 118]), look: add(lerp(me.at, [-160, 60, -500], 0.55), [0, 20, -260]) };
  },
  wall(t, things, fx) { // a wall of bursts between you and it, with one round door in it
    const o = { at: [-80, 60, -1000], yaw: Math.PI + 0.3, pitch: 0.05 }, s = { spin: 0.4 + 0.2 * t, wake: 1, door: 1, unfold: 1 }, me = yours([-40 + 20 * t, 0, 330 - 90 * t], [0.35, 0.1, -1], -0.5), c = [130, 70, -330];
    gate(things, fx, o, s, { t }); things.push(me); lit(fx, me);
    for (let q = 0; q < 46; q++) { const a = hash(q, 1) * TAU, r = 130 + 330 * Math.sqrt(hash(q, 2)), p = [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r * 0.7, c[2] + 40 * hash(q, 4)]; burst(fx, p, (t + hash(q, 7) * 0.8) % 0.8, 78, q, RUST, 0.8); }
    for (let i = 0; i < 28; i++) { const p = (j) => [c[0] + Math.cos((j / 28) * TAU) * 108, c[1] + Math.sin((j / 28) * TAU) * 108, c[2]]; put(fx, 'line', [p(i), p(i + 1), 2, LIME, 1.1]); }
    return { eye: add(me.at, [10, 26, 96]), look: [70, 60, -400] };
  },
  // ---- 4. Broken ----
  breaks(t, things, fx) { // the ring breaks: two wheels of three arcs, one in the other, that turn against each other
    const u = ease((t - 0.7) / 1.5), roll = 0.62 * Math.max(0, t - 1.6), s = { spin: 0.3, wake: 1, door: 1 - ease(t / 0.8), unfold: (1 - ease(t / 0.9)), apart: u, roll }, o = { at: [0, 0, -480], yaw: Math.PI + 0.3, pitch: 0.12 };
    gate(things, fx, o, s, { t, light: 1.2, burn: 1 - 0.55 * u });
    for (let i = 0; i < N; i++) burst(fx, ofArc(o, s, i, ringPoint(-32 * DEG, R, -6)), t - 0.55 - i * 0.12, 260, i, i % 2 ? RUST : 0xff5030, 1.1);
    [[-330, 190, 330], [350, -150, 300]].forEach((p, i) => { const m = yours(add(p, [i ? -70 * t : 80 * t, 20 * t, -110 * t]), [i ? -0.5 : 0.5, 0.1, -1], i ? 0.6 : -0.6); things.push(m); lit(fx, m, COLD, 1.6); mine(fx, m, ofArc(o, s, i ? 0 : 3, ringPoint(0, R + 6, -8)), t, 1.8 + i * 0.3, 18); });
    return { eye: [260 - 50 * t, 230, 1420], look: [0, 0, -400] };
  },
  letGo(t, things, fx) { // an arc lets go of its wheel and comes at you as a ship; then home
    const o = { at: [220, 130, -1350], yaw: Math.PI - 0.2, pitch: 0.05 }, s = { spin: 0.9, wake: 1, door: 0, apart: 1, roll: 0.35 * t, out: t > 0.7 ? [2] : [] }, me = yours([40 * t, -40, 380 - 30 * t], [0.45, 0, -1], -0.5 * Math.sin(t * 1.2)), age = t - 0.7;
    gate(things, fx, o, s, { t, burn: 0.45 });
    if (age > 0) {
      const from = [20, 330, -1300], along = (v) => lerp(lerp(from, [-320, 260, -640], v), lerp([-320, 260, -640], [-620, 110, 520], v), v), u = clamp(age / 4) ** 1.25, d = unit(sub(along(u + 0.02), along(u - 0.02))), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...d)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 4 + 0.1 * age)), e = new THREE.Euler().setFromQuaternion(q, 'YXZ'), a = { at: along(u), yaw: e.y, pitch: e.x, roll: e.z };
      things.push({ model: 'loose arc', ...a });
      arcLight(fx, (p) => on(a, [(p[0] - R) * 10, p[1] * 10, p[2] * 10]), t, 2, { light: 1.1, wake: 1, burn: 0.9, long: 260 });
      const [gx, gy, gz] = shipGun(2, { wake: 1, unfold: 0.45 }); for (const y of [-60, 40, 120]) shots(fx, on(a, [(gx - R) * 10, gy * 10 + y - 60, gz * 10]), add(me.at, [10, 5, 0]), t, { t0: 1.7 + (y + 60) / 400, n: 5, gap: 0.26, speed: 900, hex: COLD, wide: 5, long: 60, flash: 60, reach: 1100 });
      mine(fx, me, add(a.at, [0, 0, 60]), t, 1.4, 22);
    }
    things.push(me); lit(fx, me);
    return { eye: add(me.at, [12, 28, 108]), look: [20, 60, -300] };
  },
  // ---- 5. The heart ----
  bare(t, things, fx) { // the arcs drift off dark; the heart throws its door wide behind it, grows armour, and lunges
    const u = ease((t - 0.4) / 1.4), z = -620 + 1080 * clamp((t - 2.9) / 1.3) ** 2, o = { at: [0, 0, -620], yaw: Math.PI + 0.25, pitch: 0.05 }, h = { at: [mix(0, 160, clamp((t - 2.9) / 1.3) ** 2), 10, z], yaw: Math.PI + 0.25 - 0.1 * u, pitch: 0.05 }, s = { spin: 0.3, wake: 1, apart: 1, roll: 0.4 + 0.1 * t, lost: clamp(t / 4), husk: true };
    gate(things, fx, o, s, { t, light: 0.5 * clamp(1 - t * 0.6), burn: 0 });
    heart(things, fx, h, { grown: u, spin: 0.6 * t }, { t, burn: 0.3 + 1.3 * clamp((t - 2.3) / 0.6), light: 0.5 + 0.6 * u });
    for (let i = 0; i < 7; i++) burst(fx, ofArc(o, s, i % N, ringPoint(0, R, 0)), t - 0.1 - i * 0.16, 260, i + 4, i % 3 ? RUST : WARM, 1.2);
    const me = yours([-150 + 30 * t, -50, 640], [0.2, 0.1, -1], 0.9 * ease((t - 2.8) / 0.6)); things.push(me); lit(fx, me, COLD, 1.4);
    return { eye: [-230 + 20 * t, 90, 1000], look: [0, 0, mix(-500, -200, ease((t - 2.6) / 1.4))] };
  },
  petals(t, things, fx) { // its six petals fly off it in a flat star, and come home
    const out = Math.sin(clamp((t - 0.8) / 3) * Math.PI), o = { at: [40, 130, -1150 + 60 * t], yaw: Math.PI + 0.3, pitch: -0.5 }, s = { grown: 1, spin: 0.7 * t, thrown: out * 0.5, whirl: 7 * t };
    heart(things, fx, o, s, { t, burn: 0.8, light: 1.05 });
    for (let i = 0; i < PETALS; i++) { const a = (i / PETALS) * TAU + s.spin, r = 420 + out * 450; for (let q = 0; q < 5 * out; q++) { const b = a - q * 0.05, w = r - q * 14; put(fx, 'glow', [on(o, [Math.cos(b) * w, Math.sin(b) * w, 0]), 60 - q * 8, RED, 0.7 - q * 0.12]); } }
    const me = yours([-90 + 30 * t, -30 + 30 * t, 330 - 20 * t], [0.3, 0.3, -1], -0.6 * Math.sin(t)); things.push(me); lit(fx, me); mine(fx, me, on(o, [0, 0, 0]), t, 0.4, 30);
    return { eye: add(me.at, [12, 40, 118]), look: [30, 40, -420] };
  },
  // ---- the Starwake ----
  duelFree(t, things, fx) { // the heart breaks open, and the small ship in it tears out
    const o = { at: [0, 0, -500], yaw: Math.PI + 0.35, pitch: 0.05 };
    heart(things, fx, o, { grown: 1 - 0.6 * ease(t - 0.8), spin: 0.2 * t }, { t, burn: 0, light: clamp(1.5 - 0.35 * t) });
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU * 2.2; burst(fx, on(o, [Math.cos(a) * 330, Math.sin(a) * 330, 20]), t - 0.2 - i * 0.17, 240, i, i % 3 ? RUST : WARM, 1.2); }
    const path = (s) => { const u = Math.max(0, (s - 1) / 2.9), e = 1 - (1 - Math.min(1, u)) ** 1.7; return lerp(lerp([0, 0, -500], [-130, 90, 60], e), lerp([-130, 90, 60], [52, 6, 606], e), e); }, pose = (s) => { const p = path(s), d = sub(path(s + 0.03), path(s - 0.03)); return { at: p, ...heading(d[2] || d[0] ? d : [0, 0, 1], mix(-0.6, 0.75, ease((s - 1.4) / 1.8))) }; };
    if (t > 1) starwake(things, fx, pose(Math.min(t, 3.86)), { boost: 1, breath: 1 }, (age) => pose(Math.max(1, Math.min(t, 3.86) - age)), 1.3);
    return { eye: [70, 22, 640], look: t < 1 ? [0, 0, -300] : lerp([0, 0, -300], path(Math.min(t, 3.86)), 0.97 * ease((t - 1.1) / 1.3)) };
  },
  duelWake(t, things, fx) { // it turns inside you and lays its wake across your way; plates open and shut
    const pose = (s) => { const a = -1.9 + s * 1.15, p = [Math.sin(a) * 50, 9 * Math.sin(s * 1.3), -30 - Math.cos(a) * 46 + 14]; return { at: p, ...heading([Math.cos(a), 0.15 * Math.cos(s * 1.3), Math.sin(a)], -0.75) }; };
    starwake(things, fx, pose(t), { roll: 1, yaw: 0.8, boost: 0.6, breath: 1, kick: t % 0.4 < 0.1 ? 1 : 0, tornR: mix(5, 2, clamp((t - 0.8) / 2.8)), tornL: 1 }, (age) => pose(t - age), 1.2);
    const me = yours([-6, -7, 46 - 4 * t], [0.1 * Math.sin(t), 0.02, -1], 0.5 * Math.sin(t * 1.6)); things.push(me); lit(fx, me, COLD, 0.35);
    const s = pose(t); for (const q of [-1, 1]) shots(fx, on(s, [q * 4.3, 0.3, -8]), add(me.at, [q * 3, 2, 0]), t, { t0: 0.5, n: 9, gap: 0.4, speed: 260, wide: 0.9, long: 12, hex: WARM, flash: 4, reach: 220 });
    shots(fx, add(me.at, [0, 0, -4]), add(s.at, [0, 0, 0]), t, { t0: 0.2, n: 26, gap: 0.14, speed: 300, wide: 0.6, long: 9, hex: 0xb8ffb0, flash: 1.2, reach: 200 });
    return { eye: add(me.at, [3, 7, 23]), look: lerp([0, 2, -40], pose(t).at, 0.35) };
  },
  duelEnd(t, things, fx) { // it stops, and its plates shut one by one
    const o = { at: [0, 0, 0], yaw: 2.65 - 0.1 * t, pitch: 0.03 * Math.sin(t) };
    starwake(things, fx, o, { speed: 0, burn: 0, tornR: mix(6, 0, clamp((t - 0.6) / 2.8)), tornL: mix(4, 0, clamp((t - 0.6) / 2.8)) }, null, 0);
    const me = yours([14 - 1.2 * t, 1, 3], [-0.75, 0.06, -0.66]); things.push(me); lit(fx, me, COLD, 0.18);
    for (let i = 0; i < 7; i++) { const lit = clamp((t - 1 - i * 0.35) / 0.25), p = [-34 - i * 34 - i * i * 5, 16 + i * 6, -90 - i * 85]; if (lit) put(fx, 'glow', [p, 8 + i * 1.5, WARM, 1.1 * lit], [p, 3 + i * 0.6, 0xffffff, 1.3 * lit]); }
    return { eye: [13 - 1.2 * t, 9, 21], look: [0.5, 1.4, -2] };
  },
  duelStill(t, things, fx) { // near: the built ship as it fights, one side torn open
    const pose = (s) => ({ at: [-26 * s + 4 * s * s, 5 * s, -30 * s], yaw: Math.PI - 0.75 + 0.25 * s, pitch: 0.12, roll: 0.55 }), o = pose(0);
    starwake(things, fx, o, { roll: 0.8, boost: 0.7, breath: 1, kick: 1, tornL: 3 }, (age) => pose(age * 1.2), 1.4);
    return { eye: [-9, 7, 19], look: [0, 0.4, 0] };
  },
  // ---- pictures for the sheet ----
  /** Awake, turned `at` round. */
  whole(t, things, fx) { gate(things, fx, { at: [0, 0, 0], yaw: Math.PI }, { spin: t, wake: 1, door: 1 }, { t: 1, burn: 0.7 }); return {}; },
  back(t, things, fx) { gate(things, fx, { at: [0, 0, 0], yaw: 0 }, { spin: t, wake: 1, door: 1 }, { t: 1, burn: 0.5 }); return {}; },
  /** Stage `t`, 1 to 5, as in `STAGES`. */
  stage(t, things, fx) { const { heart: bare, ...s } = STAGES[t - 1], o = { at: [0, 0, 0], yaw: Math.PI }; if (bare) heart(things, fx, o, s, { t: 1, burn: 0.7 }); else gate(things, fx, o, s, { t: 1, light: s.wake ? 1.1 : 0.5, burn: s.wake ? 0.6 : 0.3, heart: s.wake ? 1 : 0.25 }); return {}; },
};
/** What the round shows: an empty model on which scene `scene` of `scenes` rides at second `time`. */
export const setOf = (scenes) => ({
  name: 'set', origin: true, unit: 1, pieces: { all: { object: () => new THREE.Group() } }, pose() {},
  load({ scene, time = 0, at }) { const things = [], fx = { time: at ?? time }; scenes[scene](at ?? time, things, fx); return [...things, { model: 'fx', at: [0, 0, 0], state: { fx } }]; },
});
/** The eye of a scene, second by second. */
export const cameraOf = (scene) => ({ eye: (t) => scene(t, [], {}).eye, look: (t) => scene(t, [], {}).look, up: (t) => scene(t, [], {}).up ?? [0, 1, 0] });
