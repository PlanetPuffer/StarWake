// The film's scenes and the sheet's pictures: what stands where at second `t`, in the world's units. One empty model, `SET`,
// is what the round shows; everything rides on it (its `load`), so each scene is a function of the second alone.
import * as THREE from 'three';
import { TAU, clamp, ease, mix } from './blocks.js';
import { COLD, RUST, WARM, add, burst, lerp, put, shots, sub, unit } from './fx.js';
import { DRIVE, ENGINES, HOLDS, N, NEST, R, bowPoint, mouthOf, on as ringPoint, shipGun, stands } from './gate.js';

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
  // ---- 2. Awake ----
  wakes(t, things, fx) { // its lids lift, the warships' decks come up, its door goes back; then both navies' guns
    const u = ease((t - 0.3) / 1.5), s = { spin: 0.2 + 0.24 * t, wake: u, door: ease((t - 0.7) / 1.2) }, o = { at: [10, 40, -700], yaw: Math.PI + 0.45 - 0.09 * t, pitch: 0.05 }, me = yours([-150 + 60 * t, -90, 700 - 30 * t], [0.3, 0.12, -1], -0.35);
    gate(things, fx, o, s, { t, light: 0.5 + 0.8 * u, burn: 0.4 + 0.6 * u, heart: u });
    things.push(me); lit(fx, me); mine(fx, me, on(o, [0, -300, 0]), t, 1.2, 28);
    for (let i = 0; i < N; i++) { if (!HOLDS[i]) continue; const gun = ofArc(o, s, i, shipGun(i, s)), at = 2.3 + i * 0.2; if (HOLDS[i] !== 'bastion') shots(fx, gun, add(me.at, [30, 10, 0]), t, { t0: at, n: 5, gap: 0.09, speed: 1100, hex: COLD, wide: 3, long: 60, flash: 60, reach: Math.hypot(...sub(gun, me.at)) - 60 }); else { const to = add(me.at, [(i - 3) * 110, 90 - i * 20, -260]); shell(fx, gun, to, t, at, 0.75, 120, i); } }
    return { eye: add(me.at, [16, 30, 112]), look: [-20, 20, -400] };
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
  // ---- 4. Broken ----
  breaks(t, things, fx) { // the ring breaks: two wheels of three arcs, one in the other, that turn against each other
    const u = ease((t - 0.7) / 1.5), roll = 0.62 * Math.max(0, t - 1.6), s = { spin: 0.3, wake: 1, door: 1 - ease(t / 0.8), unfold: (1 - ease(t / 0.9)), apart: u, roll }, o = { at: [0, 0, -480], yaw: Math.PI + 0.3, pitch: 0.12 };
    gate(things, fx, o, s, { t, light: 1.2, burn: 1 - 0.55 * u });
    for (let i = 0; i < N; i++) burst(fx, ofArc(o, s, i, ringPoint(-32 * DEG, R, -6)), t - 0.55 - i * 0.12, 260, i, i % 2 ? RUST : 0xff5030, 1.1);
    [[-330, 190, 330], [350, -150, 300]].forEach((p, i) => { const m = yours(add(p, [i ? -70 * t : 80 * t, 20 * t, -110 * t]), [i ? -0.5 : 0.5, 0.1, -1], i ? 0.6 : -0.6); things.push(m); lit(fx, m, COLD, 1.6); mine(fx, m, ofArc(o, s, i ? 0 : 3, ringPoint(0, R + 6, -8)), t, 1.8 + i * 0.3, 18); });
    return { eye: [260 - 50 * t, 230, 1420], look: [0, 0, -400] };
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
/** What the round shows: an empty model on which scene `scene` of `scenes` rides at second `at`. */
export const setOf = (scenes) => ({
  name: 'set', origin: true, unit: 1, pieces: { all: { object: () => new THREE.Group() } }, pose() {},
  load({ scene, at }) { const things = [], fx = { time: at }; scenes[scene](at, things, fx); return [...things, { model: 'fx', at: [0, 0, 0], state: { fx } }]; },
});
/** A scene of the film (round.mjs, `play`), `seconds` long from second `from` of its own. */
export const filmOf = (scenes, scene, { from = 0, fov, ...rest }) => ({ ...rest, play: (t) => pictureOf(scenes, scene, t + from, fov) });
/** The picture of it at second `at`. */
export const pictureOf = (scenes, scene, at, fov = 60) => ({ model: 'set', state: { scene, at }, fov, ...scenes[scene](at, [], {}) });
