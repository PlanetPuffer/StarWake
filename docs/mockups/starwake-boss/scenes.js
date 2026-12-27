// The film's scenes and the sheet's pictures: what stands where at second `t`, in the world's units. One empty model, `SET`,
// is what the round shows; everything rides on it (its `load`), so each scene is a function of the second alone.
import * as THREE from 'three';
import { TAU, clamp, ease, hash, mix } from './blocks.js';
import { COLD, RUST, TEAL, WARM, add, burst, lerp, put, shots, sub, unit } from './fx.js';
import { BLADES, NOSE, RIM, RIM_SHIPS, TOWERS } from './wrecks.js';

const Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3();
/** Point `p` of the thing `o` ({ at, yaw, pitch, roll }) in the world, `p` in the world's units from its middle. */
const on = (o, p) => V.fromArray(p).applyQuaternion(Q.setFromEuler(E.set(o.pitch ?? 0, o.yaw ?? 0, o.roll ?? 0, 'YXZ'))).toArray().map((v, i) => v + o.at[i]);
const facing = (o, p) => sub(on(o, p), o.at);
const flicker = (t, i = 0) => 0.88 + 0.12 * Math.sin(t * 31 + i * 2.3) * Math.sin(t * 17 + i);
/** Turned to fly along `d`, leaning `roll`. */
const heading = (d, roll = 0) => { const [x, y, z] = unit(d); return { yaw: Math.atan2(-x, -z), pitch: Math.asin(y), roll }; };
const yours = (at, d, roll = 0) => ({ model: 'your ship', at, ...heading(d, roll) });
/** A fighter's engine light, so a speck of a ship is seen. */
const lit = (fx, o, hex = COLD, k = 1) => { if (k < 0.5) return; const b = on(o, [0, 0, 5]); put(fx, 'glow', [b, 3.6 * k, hex, 0.9]); put(fx, 'flame', [b, facing(o, [0, 0, 1]), 1.1, 15 * k, hex, 1.1]); };

/** A point `l` aft of the middle of hull `i` of half `n` of the arrowhead, `e` across it, its halves `spread`. */
function blade(n, i, l, e = 0, spread = 0) {
  const s = n === 'L' ? -1 : 1, [, x, z, y, yaw] = BLADES[i], q = s * spread * 0.42, u = s * (x + Math.sin(yaw) * l) + Math.cos(yaw) * e, w = z - NOSE + Math.cos(yaw) * l - s * Math.sin(yaw) * e;
  return [(u * Math.cos(q) + w * Math.sin(q)) * 10, y * 10, (NOSE + w * Math.cos(q) - u * Math.sin(q)) * 10];
}
/** The arrowhead at `o`, its engines at `burn`, its heart lit `heart`. */
function wing(things, fx, o, { t, burn = 1, heart = 1, ...state } = {}) {
  things.push({ model: 'wing', ...o, state });
  const spread = state.spread ?? 0;
  for (const n of ['L', 'R']) for (let i = 0; i < 3; i++) {
    const size = BLADES[i][0], l = 45 * size + 5;
    if (state.out?.includes(`${n}${i}`)) continue;
    for (const e of i ? [-5, 5] : [-7, 7]) { const p = on(o, blade(n, i, l, e, spread)), d = sub(p, on(o, blade(n, i, l - 10, e, spread))), hex = n === 'L' ? COLD : RUST; put(fx, 'flame', [p, d, 50 * size, [560, 380, 240][i] * burn * flicker(t, i + e), hex, 0.85 * burn]); put(fx, 'glow', [p, 105 * size, hex, 0.6 * burn]); }
  }
  const h = on(o, [0, 80, 20]);
  put(fx, 'glow', [h, 120 + 110 * spread, WARM, (1 + 0.4 * spread) * heart * flicker(t, 5)], [h, 45 + 25 * spread, 0xffffff, 1.1 * heart]);
  for (const z of [-250, -130, 150, 260]) put(fx, 'glow', [on(o, [0, 60, z]), 60 + 60 * spread, WARM, 0.5 + 0.5 * spread]);
}

/** The citadel at `o`, tipped end over end `tip` inside it. */
function citadel(things, fx, o, { t, burn = 1, heart = 1, ...state } = {}) {
  things.push({ model: 'citadel', ...o, state });
  const whole = { at: o.at, yaw: o.yaw, pitch: (o.pitch ?? 0) + (state.tip ?? 0) }, down = facing(whole, [0, -1, 0]);
  for (let i = 0; i < 7; i++) { const a = (i / 6) * TAU + 0.3, [x, z] = i === 6 ? [0, 0] : [Math.cos(a) * 170, -Math.sin(a) * 170], p = on(whole, [x, -470, z]); put(fx, 'flame', [p, down, 62, 420 * burn * flicker(t, i), WARM, 0.75 * burn]); if (burn) put(fx, 'glow', [p, 130, WARM, 0.55 * burn]); }
  const open = state.open ?? 0;
  for (let i = 0; i < 6; i++) { const a = TOWERS[i][3] + 0.52, p = on(whole, [Math.sin(a) * 175, 40, -Math.cos(a) * 175]); put(fx, 'glow', [p, 95 + 130 * open, WARM, (0.55 + 0.7 * open) * heart * flicker(t, i)]); }
  if (open) put(fx, 'glow', [on(whole, [0, 170, 0]), 420 * open, WARM, 0.7 * open]);
  return whole;
}
/** The gate at `o`, rolled `spin`. */
function gate(things, fx, o, { t, burn = 1, heart = 1, spin = 0, shut = 0, road = 1, ...state } = {}) {
  things.push({ model: 'gate', ...o, state: { spin, shut, ...state } });
  const back = facing(o, [0, 0, 1]);
  for (let i = 0; i < RIM_SHIPS; i++) { const a = (i / RIM_SHIPS) * TAU + 0.02 + spin, p = on(o, [Math.cos(a) * RIM * 10, Math.sin(a) * RIM * 10, 200]); put(fx, 'flame', [p, back, 58, 380 * burn * flicker(t, i), WARM, 0.8 * burn]); put(fx, 'glow', [p, 120, WARM, 0.6 * burn]); }
  // Each ship's own engines still burn: that is what rolls it.
  for (let i = 0; i < RIM_SHIPS; i++) { const a = ((i + 0.5) / RIM_SHIPS) * TAU + spin, turn = ([x, y]) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)], hex = i % 2 ? RUST : COLD, [x, y] = turn([RIM - 5.5, -26]), [u, v] = turn([-0.333, -0.943]), p = on(o, [x * 10, y * 10, -40]); put(fx, 'flame', [p, facing(o, [u, v, -0.25]), 50, 230 * burn * flicker(t, i + 9), hex, 0.9 * burn]); put(fx, 'glow', [p, 95, hex, 0.8 * burn]); }
  // The road through it: a thin film of light, brighter at the rim, drawn in to the heart when the door shuts.
  const rows = [0.25, 0.6, 1].map((r, q) => Array.from({ length: 41 }, (_, i) => { const a = (i / 40) * TAU; return [...on(o, [Math.cos(a) * r * 290, Math.sin(a) * r * 290, 12]), [0.01, 0.05, 0.3][q] * (0.8 + 0.2 * Math.sin(a * 5 + t * 3))]; }));
  put(fx, 'curtain', { rows, hex: TEAL, k: 0.7 * road * (1 - shut) });
  // The road beyond it: rings one behind another, going away, and the beacons along it.
  if (road && shut < 0.9) for (let q = 1; q < 6; q++) { const r = 290 / (1 + q * 0.42), k = 0.75 * (1 - shut) / q, at = (a) => on(o, [Math.cos(a) * r, Math.sin(a) * r, 40 + q * 24]); for (let i = 0; i < 24; i++) put(fx, 'line', [at((i / 24) * TAU), at(((i + 1) / 24) * TAU), 2.4, TEAL, k]); for (const a of [0.9, 2.99, 5.08]) put(fx, 'glow', [at(a - spin * 0.2), 20 / Math.sqrt(q), WARM, 1.5 * (1 - shut)]); }
  const h = on(o, [0, 0, -20]);
  if (shut > 0.2) put(fx, 'glow', [h, 170 * shut, WARM, 1.6 * shut * heart * flicker(t)], [h, 60, 0xffffff, 1.1 * shut]);
  return o;
}
/** Where ship `i` of the ring is, rolled `spin`, and where its gun's mouths are. */
const rim = (o, i, spin, z = -260, r = RIM * 10 - 35) => { const a = ((i + 0.5) / RIM_SHIPS) * TAU + spin; return on(o, [Math.cos(a) * r, Math.sin(a) * r, z]); };
/** A small gate at `p` facing `d`, `open` 0 to 1: a ring of light with a lit film. */
function smallGate(fx, p, d, r, open, t) {
  const o = { at: p, ...heading(d) }, R = r * ease(open), at = (a, k, z = 0) => on(o, [Math.cos(a) * R * k, Math.sin(a) * R * k, z]);
  for (let i = 0; i < 18; i++) put(fx, 'line', [at((i / 18) * TAU, 1), at(((i + 1) / 18) * TAU, 1), 1.9, TEAL, 1.15]);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + t; put(fx, 'line', [at(a, 1), at(a, 1.22), 4, WARM, 1.4]); }
  put(fx, 'curtain', { rows: [0.05, 1].map((k, q) => Array.from({ length: 19 }, (_, i) => [...at((i / 18) * TAU, k), q ? 0.7 : 0.15])), hex: TEAL, k: 0.45 }); put(fx, 'glow', [p, R * 1.5, TEAL, 0.25 * open]);
}
/** The Starwake at `o`, its wake laid along the places it has been, `was(age)`. */
function starwake(things, fx, o, state, was = null, burn = 1) {
  things.push({ model: 'starwake no side', ...o, state: { speed: 0.6, burn: 30 * burn, ...state } });
  for (const s of [-1, 1]) if (burn) put(fx, 'glow', [on(o, [s * 2.6, 0, 6.4]), 5, WARM, 1.2 * burn]);
  if (was) for (const s of [-1, 1]) {
    const rows = Array.from({ length: 48 }, (_, i) => (i / 47) ** 1.4 * 2.6).map((age) => { const q = was(age), wide = 0.35 + 1.1 * clamp(age * 2) + age * 0.7, k = 1.1 * (1 - age / 2.6) ** 1.3; return [[-1, 0.15], [0, 1], [1, 0.15]].map(([e, l]) => [...on(q, [s * 7.6 + e * wide, 0.2 + e * 0.6, 2]), l * k]); });
    put(fx, 'curtain', { rows, hex: WARM, k: 1.3 });
  }
}

/** Every scene: `(t) => { things, eye, look }`, `fx` drawn into. */
export const SCENES = {
  // ---- A ----
  wingPass(t, things, fx) { // it comes straight on and over you
    const me = yours([30, -20, 900 - 70 * t], [0.1, 0, -1], 0.35 * Math.sin(t * 1.4)), o = { at: [mix(-60, -420, ease(t / 4.4)), mix(40, 430, ease(t / 4)), mix(-2000, 420, (t / 4.8) ** 1.2)], yaw: Math.PI, pitch: -0.16, roll: 0.34 * Math.sin(t * 0.9 - 0.6) };
    wing(things, fx, o, { t, burn: 1.1 });
    things.push(me); lit(fx, me);
    for (let q = 0; q < 6; q++) shots(fx, on(o, [(q - 2.5) * 190, 90, Math.abs(q - 2.5) * 130 - 330]), add(me.at, [(q - 2.5) * 40, 10, -120]), t, { t0: 0.7 + (q % 3) * 0.35, n: 5, gap: 0.16, speed: 900, hex: q < 3 ? COLD : RUST, wide: 4, long: 70, flash: 60 });
    shots(fx, add(me.at, [0, 0, -12]), on(o, [0, 60, 0]), t, { t0: 0.4, n: 14, gap: 0.12, speed: 900, wide: 1.6, long: 26, hex: 0xb8ffb0, flash: 6 });
    return { eye: add(me.at, [12, 24, 84]), look: add(me.at, lerp([-20, 30, -600], [-230, 230, -420], ease((t - 1.6) / 2.4))) };
  },
  wingShips(t, things, fx) { // whole hulls leave its blade and come at you under their own engines
    const o = { at: [-60 - 40 * t, 130, -1500 + 90 * t], yaw: Math.PI - 0.3, pitch: -0.42, roll: 0.1 }, me = yours([60 + 22 * t, -40, 560 - 40 * t], [0.3, 0.05, -1], -0.5), out = [];
    [['R', 2, 0.5], ['L', 2, 1.1]].forEach(([n, i, from], q) => {
      const age = t - from, home = on(o, blade(n, i, 0));
      if (age > -0.4) put(fx, 'glow', [home, 170, WARM, 1.1 * clamp(1 - Math.abs(age) * 0.9)]);
      if (age < 0) return;
      out.push(`${n}${i}`);
      const to = [q ? 330 : -260, q ? 60 : 40, q ? 180 : 330], mid = [q ? 620 : -760, 260, -700], u = clamp(age / 3.4) ** 1.35, along = (v) => lerp(lerp(home, mid, v), lerp(mid, to, v), v), d = sub(along(u + 0.02), along(u - 0.02));
      const f = { model: `loose ${n === 'L' ? 'talon' : 'bastion'}`, scale: BLADES[i][0], at: along(u), ...heading(d, q ? -0.5 : 0.5) }, hex = n === 'L' ? COLD : RUST;
      things.push(f);
      for (const x of [-45, 45]) { const b = on(f, [x, 0, 300]); put(fx, 'flame', [b, facing(f, [0, 0, 1]), 34, 420, hex, 1]); put(fx, 'glow', [b, 90, hex, 0.8]); }
      for (const x of [-20, 20]) shots(fx, on(f, [x, 60, -240]), add(me.at, [x, 0, 0]), t, { t0: from + 1.5, n: 6, gap: 0.2, speed: 900, hex, wide: 4, long: 50, flash: 36, reach: 900 });
    });
    wing(things, fx, o, { t, out });
    things.push(me); lit(fx, me);
    shots(fx, add(me.at, [0, 0, -12]), [230, 60, -500], t, { t0: 1.4, n: 24, gap: 0.1, speed: 900, wide: 1.6, long: 26, hex: 0xb8ffb0, flash: 6 });
    return { eye: add(me.at, [10, 28, 100]), look: [20, 70, -500] };
  },
  wingSplit(t, things, fx) { // its halves swing apart about the nose, and clap shut
    const u = ease((t - 0.6) / 1.1) * (1 - ease((t - 2.9) / 0.25)), o = { at: [0, -40, -60 + 30 * t], yaw: Math.PI + 0.35 - 0.05 * t, pitch: -0.5 };
    wing(things, fx, o, { t, spread: u, burn: 0.7 });
    if (t > 3.1) for (let i = 0; i < 5; i++) burst(fx, on(o, [0, 60, -200 + i * 130]), t - 3.12, 170, i, WARM, 0.8);
    const me = yours(on(o, [120 - 60 * t, 170, 760 - 190 * t]), facing(o, [-0.2, -0.05, -1]), 0.4); things.push(me); lit(fx, me, COLD, 1.6);
    shots(fx, me.at, on(o, [0, 80, 20]), t, { t0: 1.3, n: 14, gap: 0.12, speed: 900, wide: 3, long: 36, hex: 0xb8ffb0, flash: 8, reach: 420 });
    return { eye: [-300 + 40 * t, 760, 1150], look: [0, -30, 0] };
  },
  // ---- B ----
  keepTopple(t, things, fx) { // it comes on end over end: its bows come down where you were
    const me = yours([-120 + 60 * t, -60, 760], [0.7, 0, -0.7], -0.6), z = mix(-1200, -130, ease(t / 4.2)), tip = mix(0, TAU * 1.25, ease((t - 0.1) / 4.2));
    citadel(things, fx, { at: [40, 60, z], yaw: Math.PI, pitch: 0 }, { t, tip: -tip, burn: 0.3, open: 0.25 });
    things.push(me); lit(fx, me);
    for (let q = 0; q < 4; q++) shots(fx, [40 + (q - 1.5) * 170, -60, z + 260], add(me.at, [(q - 1.5) * 90, 20, 0]), t, { t0: 0.5 + q * 0.3, n: 3, gap: 0.2, speed: 800, hex: q % 2 ? COLD : RUST, wide: 8, long: 60 });
    return { eye: add(me.at, [20, 60, 260]), look: lerp([0, 80, -600], [30, 100, -100], ease(t / 4)) };
  },
  keepOpen(t, things, fx) { // its crown opens, and each bow fires at one of you
    const open = ease((t - 0.4) / 1.3), o = { at: [0, -60, 0], yaw: 0.5 + 0.12 * t, pitch: 0.16 }, whole = citadel(things, fx, o, { t, open, burn: 0.6 });
    const all = [[520, 330, 560], [-560, 420, 420], [640, 150, 120], [-420, 120, 760], [160, 560, 640]].map((p, i) => yours(add(p, [30 * t * (i % 2 ? 1 : -1), 12 * t, 0]), [i % 2 ? 1 : -1, 0.1, -0.3], i % 2 ? -0.5 : 0.5));
    for (const m of all) { things.push(m); lit(fx, m, COLD, 1.4); }
    TOWERS.forEach(([, side, , a, r, up, lean], i) => {
      const b = lean * 1.5 * open + 0.07, h = up * 10 + 300, tip = on(whole, [Math.sin(a) * (r * 10 + Math.sin(b) * h), -180 + Math.cos(b) * h, -Math.cos(a) * (r * 10 + Math.sin(b) * h)]), hex = side === 'compact' ? COLD : RUST;
      const gather = clamp((t - 1.2) / 0.9) * (t < 2.2 + i * 0.1 ? 1 : 0); if (gather) put(fx, 'glow', [tip, 75 * gather, hex, 1.6 * gather]);
      shots(fx, tip, add(all[i % 5].at, [40, 20, 0]), t, { t0: 2.2 + i * 0.1, n: 4, gap: 0.16, speed: 700, hex, wide: 9, long: 90, flash: 100 });
    });
    return { eye: [850 - 60 * t, 620, 1330], look: [0, 60, 0] };
  },
  keepTakes(t, things, fx) { // it takes a wreck into the gap in its crown, and the wound closes from both ends
    const o = { at: [-160, 20, -60], yaw: -0.3 + 0.03 * t }, u = ease(t / 2.1), [, , size, a, r, up] = TOWERS[2], foot = on(o, [Math.sin(a) * r * 10, (up - 38) * 10, -Math.cos(a) * r * 10]);
    citadel(things, fx, o, { t, burn: 0.5, open: 0.1, out: [2] });
    for (const y of [-160, 0, 160]) put(fx, 'glow', [add(foot, [0, y, -60]), 150, WARM, 1.1 * (1 - u)]);
    const from = [820, -300, 640], at = lerp(from, foot, u), wreck = { model: 'loose dreadnought', at, scale: size, yaw: o.yaw, pitch: mix(0.2, Math.PI / 2, u), roll: mix(Math.PI - a + 1.2, Math.PI - a, u) };
    things.push(wreck);
    for (let i = 0; i < 4; i++) put(fx, 'smoke', [add(at, [40 * i * (1 - u), 30 + i * 26, i * 20]), 60 + i * 14, 0x34302e, 0.5 * (1 - u), i]);
    for (let i = 0; i < 18; i++) { const w = hash(i, 3) * TAU, d = 90 + 60 * hash(i, 5), p = add(at, [Math.cos(w + t * 2) * d, (hash(i, 9) - 0.5) * 480 * mix(0.3, 1, u), Math.sin(w + t * 2) * d]); put(fx, 'glow', [p, 13, TEAL, 1.6 * (1 - clamp((t - 3.4) / 0.4))]); }
    const shut = ease((t - 2) / 1.7); // two lips of light a side, running from both ends to the middle
    if (shut > 0) for (const e of [-1, 1]) for (const s of [-1, 1]) for (let q = 0; q < 8; q++) { const y0 = e * mix(300, 0, (shut * q) / 8), y1 = e * mix(300, 0, (shut * (q + 1)) / 8), x = (y) => s * (95 + 14 * Math.sin(y * 0.05)); put(fx, 'line', [add(foot, [x(y0), y0, 90]), add(foot, [x(y1), y1, 90]), 3.6, TEAL, 1.05]); if (q === 7) put(fx, 'glow', [add(foot, [x(y1), y1, 95]), 55, TEAL, 0.9]); }
    const me = yours([420 - 60 * t, 180, 800], [-0.8, -0.2, -0.6], 0.5); things.push(me); lit(fx, me, COLD, 1.6);
    shots(fx, me.at, foot, t, { t0: 1.4, n: 22, gap: 0.1, speed: 900, wide: 2.4, long: 30, hex: 0xb8ffb0, flash: 6, reach: 560 });
    return { eye: [430, 170, 1180], look: lerp([60, -40, 0], [-70, 10, 0], ease(t / 2.4)) };
  },
  // ---- C ----
  gateGuns(t, things, fx) { // it rolls round you, and each ship fires as it comes to the top
    const spin = t * 0.62, o = { at: [-300 + 130 * t, 40, -760], yaw: Math.PI + 0.45 - 0.16 * t, pitch: 0.06 }, me = yours([40, -60, 480 - 40 * t], [-0.1, 0.02, -1], 0.35 * Math.cos(t));
    gate(things, fx, o, { t, spin });
    for (let shot = 0; shot < 4; shot++) { const at = 0.4 + shot * 1.0, i = ((1 - shot) % 6 + 6) % 6, tip = rim(o, i, Math.min(t, at + 0.4) * 0.62), hex = i % 2 ? RUST : COLD, g = clamp((t - at + 0.55) / 0.5) * (t < at ? 1 : 0); if (g) put(fx, 'glow', [tip, 95 * g, hex, 1.8 * g]); shots(fx, tip, add(me.at, [20, 6, 0]), t, { t0: at, n: 5, gap: 0.09, speed: 1000, hex, wide: 5, long: 60, flash: 80 }); }
    things.push(me); lit(fx, me);
    shots(fx, add(me.at, [0, 0, -12]), on(o, [0, 330, 0]), t, { t0: 0.8, n: 26, gap: 0.12, speed: 900, wide: 1.6, long: 26, hex: 0xb8ffb0, flash: 6 });
    return { eye: add(me.at, [14, 26, 96]), look: [-40, 60, -400] };
  },
  gateDoor(t, things, fx) { // it goes over you, and its door shuts behind you from the rim
    const shut = ease((t - 1.9) / 1.4), o = { at: [0, 0, mix(-800, 480, clamp(t / 3.4))], yaw: Math.PI + 0.1, pitch: -0.03 }, me = yours([10 + 14 * t, 10, mix(260, -330, clamp(t / 3.6))], [0.06, 0, -1], 0.4);
    gate(things, fx, o, { t, spin: 0.3 + t * 0.35, shut });
    things.push(me); lit(fx, me, COLD, 3);
    return { eye: [-760, 420, 1420], look: [0, 0, -60] };
  },
  gateRoad(t, things, fx) { // small gates open round you, and its shells come out of them
    const o = { at: [-120, 130, -1250], yaw: Math.PI + 0.12, pitch: 0.05 }, spin = 1 + t * 0.6, me = yours([30 + 25 * t, -30 - 14 * t, 420 - 45 * t], [0.2, -0.1, -1], -0.7);
    gate(things, fx, o, { t, spin, road: 1.8 });
    for (let i = 0; i < 6; i++) shots(fx, rim(o, i, spin), on(o, [0, 0, 60]), t, { t0: 0.7 + i * 0.12, n: 2, gap: 0.12, speed: 900, reach: 330, hex: i % 2 ? RUST : COLD, wide: 9, long: 70, flash: 70 });
    if (t > 0.9 && t < 2.2) put(fx, 'glow', [o.at, 260, TEAL, 0.9]);
    [[-330, 130, -150], [340, 60, -60], [-120, 270, -330], [190, -190, -330], [-280, -140, 40]].forEach((p, i) => {
      const from = 0.8 + i * 0.22, open = clamp((t - from) / 0.5) * (1 - clamp((t - from - 2.6) / 0.4)), at = add([60, -40, 200], p), to = add(me.at, [0, 0, -30]);
      if (!open) return;
      smallGate(fx, at, sub(to, at), 44, open, t);
      if (t < from + 1.2) put(fx, 'line', [at, lerp(at, to, 0.8), 0.9, WARM, 0.55 * open]); // where its shells will go
      shots(fx, at, to, t, { t0: from + 1.2, n: 5, gap: 0.12, speed: 620, hex: i % 2 ? RUST : COLD, wide: 2.6, long: 34, flash: 34, reach: 900 });
    });
    things.push(me); lit(fx, me);
    return { eye: add(me.at, [14, 28, 104]), look: [0, 40, -300] };
  },
  // ---- the Starwake ----
  duelFree(t, things, fx) { // the wreck comes apart, and the small ship tears out of it
    const o = { at: [0, 0, -500], yaw: Math.PI + 0.35, pitch: 0.05 }, out = t > 1 ? [1, 4] : [];
    gate(things, fx, o, { t, spin: 0.4 + 0.1 * t, shut: 1 - ease((t - 0.9) / 0.5), burn: 0.5 * (1 - clamp(t - 0.8)), road: 0, out, heart: 1.6 });
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU * 2.2; burst(fx, on(o, [Math.cos(a) * 340, Math.sin(a) * 340, 20]), t - 0.3 - i * 0.2, 240, i, i % 3 ? RUST : WARM, 1.2); }
    if (t > 1) for (const i of [1, 4]) { const a = ((i + 0.5) / 6) * TAU + 0.5, r = 380 + 130 * (t - 1); things.push({ model: i % 2 ? 'loose bastion' : 'loose talon', scale: 0.7, at: on(o, [Math.cos(a) * r, Math.sin(a) * r, 30 * (t - 1)]), yaw: a + 0.2 * t, pitch: 0.6, roll: 0.3 * t }); }
    const path = (s) => { const u = Math.max(0, (s - 1) / 2.9), e = 1 - (1 - Math.min(1, u)) ** 1.7; return lerp(lerp([0, 0, -500], [-130, 90, 60], e), lerp([-130, 90, 60], [52, 6, 606], e), e); }, pose = (s) => { const p = path(s), d = sub(path(s + 0.03), path(s - 0.03)); return { at: p, ...heading(d[2] || d[0] ? d : [0, 0, 1], mix(-0.6, 0.75, ease((s - 1.4) / 1.8))) }; };
    if (t > 1) starwake(things, fx, pose(Math.min(t, 3.86)), { boost: 1, breath: 1 }, (age) => pose(Math.max(1, Math.min(t, 3.86) - age)), 1.3);
    if (t > 0.9) put(fx, 'glow', [[0, 0, -500], 420 * clamp(1.6 - t * 0.35), WARM, 1.6 * clamp(2 - t * 0.5)]);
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
  // ---- stills for the sheet ----
  duelStill(t, things, fx) { // near: the built ship as it fights, one side torn open
    const pose = (s) => ({ at: [-26 * s + 4 * s * s, 5 * s, -30 * s], yaw: Math.PI - 0.75 + 0.25 * s, pitch: 0.12, roll: 0.55 }), o = pose(0);
    starwake(things, fx, o, { roll: 0.8, boost: 0.7, breath: 1, kick: 1, tornL: 3 }, (age) => pose(age * 1.2), 1.4);
    return { eye: [-9, 7, 19], look: [0, 0.4, 0] };
  },
  wingAbove(t, things, fx) { wing(things, fx, { at: [0, 0, 0], yaw: Math.PI, pitch: -1.15 }, { t: 1, burn: 0.8 }); return {}; },
  keepWide(t, things, fx) { citadel(things, fx, { at: [0, -80, 0], yaw: Math.PI + 0.4, pitch: 0.3 }, { t: 1, burn: 0.7, open: 1 }); return {}; },
  gateShut(t, things, fx) { gate(things, fx, { at: [0, 0, 0], yaw: Math.PI }, { t: 1, spin: 0.7, burn: 0.7, shut: 0.8 }); return {}; },
  wingStill(t, things, fx) { wing(things, fx, { at: [0, 0, 0], yaw: Math.PI, roll: -0.1 }, { t: 1, burn: 0.7 }); return {}; },
  keepStill(t, things, fx) { citadel(things, fx, { at: [0, -60, 0], yaw: Math.PI + 0.4, pitch: 0 }, { t: 1, burn: 0.55, open: 0.3 }); return {}; },
  gateStill(t, things, fx) { gate(things, fx, { at: [0, 0, 0], yaw: Math.PI }, { t: 1, spin: 0.35, burn: 0.7 }); return {}; },
  beside(t, things, fx) {
    wing(things, fx, { at: [-1200, 0, 0], yaw: Math.PI + 0.3, pitch: -0.7 }, { t: 1, burn: 0.35 });
    citadel(things, fx, { at: [40, -40, 0], yaw: Math.PI + 0.4 }, { t: 1, burn: 0.35, open: 0.25 });
    gate(things, fx, { at: [940, 0, 0], yaw: Math.PI + 0.42 }, { t: 1, spin: 0.35, burn: 0.35 });
    things.push({ model: 'dreadnought', at: [1690, 60, 0], yaw: Math.PI + 0.9, pitch: -0.25 });
    const me = { model: 'your ship', at: [1690, -210, 0], yaw: 1.25 }; things.push(me); put(fx, 'glow', [me.at, 26, COLD, 1.2]);
    const n = 28; for (let i = 0; i < n; i++) put(fx, 'line', [[1690 + Math.cos((i / n) * TAU) * 62, -210 + Math.sin((i / n) * TAU) * 62, 0], [1690 + Math.cos(((i + 1) / n) * TAU) * 62, -210 + Math.sin(((i + 1) / n) * TAU) * 62, 0], 3, 0xffffff, 0.9]);
    return {};
  },
};
/** What rides on the set: scene `scene` at second `time`. */
export const SET = {
  name: 'set', origin: true, unit: 1, pieces: { all: { object: () => new THREE.Group() } }, pose() {},
  load({ scene, time = 0, at }) { const things = [], fx = {}; SCENES[scene](at ?? time, things, fx); return [...things, { model: 'fx', at: [0, 0, 0], state: { fx } }]; },
};
export const camera = (scene) => ({ eye: (t) => SCENES[scene](t, [], {}).eye, look: (t) => SCENES[scene](t, [], {}).look });
