// The duel with the Starwake, each attack a scene: what stands where at second `t`, in the world's units (you fly toward -z).
// The sign first, then the blow, then a way out that your ship flies.
import * as THREE from 'three';
import { chase, flown, pilot, way } from '../starwake-boss/attackscenes.js';
import { TAU, clamp, ease, hash, mix } from '../starwake-boss/blocks.js';
import { COLD, RUST, add, burst, lerp, put, sub, unit } from '../starwake-boss/fx.js';
import { heading, lit, mine, on } from '../starwake-boss/scenes.js';
import { BLUE, GHOSTLY, GOLD, PAIRS, ROAD } from './models.js';

const range = (n, f) => Array.from({ length: n }, (_, i) => f(i)), MINT = 0xb8ffb0, WHITE = 0xffffff, SUN = 0xffd9a0, up01 = (t, from, long) => clamp((t - from) / long);
const GUNS = [-1, 1].map((s) => [s * 4.35, 0.34, -5]);

// ---- What flies ----
/** Where a ship on `path` is at `t`, leaning into its turns as hard as `lean` says. */
const poseOf = (path, t, lean = 260) => { const p = path(t), a = sub(p, path(t - 0.08)), b = sub(path(t + 0.08), p), d = unit(add(a, b)), pull = sub(b, a).map((v) => v / 0.0064), l = Math.hypot(d[0], d[2]) || 1; return { at: p, ...heading(d, clamp(((pull[0] * d[2] - pull[2] * d[0]) / l) / lean, -1.3, 1.3)) }; };
/** Its wake: the two bands it has laid along the places it was, `was(age)`, over `life` seconds. `never`: they do not fade. */
function bands(fx, was, { life = 6, k = 1, hex = GOLD, never = false, n = 80, from = 0 } = {}) {
  for (const s of [-1, 1]) put(fx, 'curtain', { hex, k: 1.25 * k, rows: range(n, (i) => { const age = from + (i / (n - 1)) ** 1.25 * (life - from), o = was(age), wide = 0.35 + 1.15 * clamp(age * 2) + (never ? 0.25 : 0.5) * age, fade = never ? 0.62 + 0.38 * Math.exp(-age * 2) : (1 - age / life) ** 1.2; return [[-1, 0], [-0.45, 0.75], [0, 0.4], [0.45, 0.75], [1, 0]].map(([e, l]) => [...on(o, [s * 7.6 + e * wide, 0.2 + e * wide * 0.35, 2]), l * fade]); }) });
}
/** The Starwake at `o` with gun `gun` on: its engines burning at `burn`. */
function starwake(things, fx, o, { gun = 0, burn = 1, ...state } = {}) {
  things.push({ model: `starwake ${PAIRS[gun][0]}`, ...o, state: { speed: 0.6, burn: 26 * burn, ...state } });
  if (burn > 0) for (const s of [-1, 1]) put(fx, 'glow', [on(o, [s * 2.6, 0, 6.4]), 5.5, GOLD, 1.1 * burn]);
}
/** A ship of light on `o`. */
const ghost = (things, fx, o, model, k, hex) => { things.push({ model, ...o, state: { k } }); put(fx, 'glow', [on(o, [0, 0, 4]), 9, hex, 0.8 * k]); };
/** Shots from a moving ship: one every `gap` from `t0`, each from where its gun was, toward `at(second)` or straight ahead. */
function fire(fx, pose, t, { t0 = 0, n = 6, gap = 0.2, speed = 420, wide = 1.4, long = 22, hex = SUN, at = null, k = 1.6, reach = 900, guns = GUNS, spread = 0 }) {
  for (let i = 0; i < n; i++) { const q = t0 + i * gap, age = t - q; if (age < 0 || age * speed > reach) continue; const o = pose(q); guns.forEach((g, j) => { const p = on(o, g), d = at ? unit(sub(at(q), p)) : unit(sub(on(o, add(g, [spread * (hash(i, j) - 0.5), spread * (hash(i, j + 7) - 0.5), -10])), p)); put(fx, 'bolt', [add(p, d, age * speed), d, wide, long, hex, k]); if (age < 0.09) put(fx, 'glow', [on(pose(t), g), 6, hex, 2.2]); }); }
}
/** You, without the dust of open space: in the jump, where the walls run by. */
const me = (things, fx, path, t, k = 0.6) => { const o = flown(path, t); things.push(o); lit(fx, o, COLD, k); return o; };
/** New guns snap on: a flash on every mount `age` seconds ago. */
const snap = (fx, o, age) => { if (age < 0 || age > 0.35) return; const k = 1 - age / 0.35; for (const p of [...GUNS, [5.9, 0.7, 1], [-5.9, 0.7, 1]]) put(fx, 'glow', [on(o, p), 5 + 9 * age, WHITE, 2 * k]); };

// ---- The wreck ----
/** A great piece of the Gate at `at`, as long as it lies along `T`, its outside turned to `N`. */
const lies = (at, T, N) => { const X = new THREE.Vector3(...unit(N)), Y = new THREE.Vector3(...unit(T)), e = new THREE.Euler().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, new THREE.Vector3().crossVectors(X, Y)), 'YXZ'); return { at, yaw: e.y, pitch: e.x, roll: e.z }; };
const piece = (things, fx, i, at, T, N, t, { scale = 1, glow = 1 } = {}) => { const o = { model: `piece ${i}`, ...lies(at, T, N), scale }; things.push(o); if (glow) for (let q = 0; q < 5; q++) { const p = on(o, [30 * hash(q, i) * scale, (q - 2) * 120 * scale, 0]); put(fx, 'glow', [p, 70 * scale, 0xff5030, 0.16 * glow * (0.6 + 0.4 * Math.sin(t * 2 + q * 2 + i))]); } return o; };
/** Bits of the wreck adrift and embers, about `c`. */
const litter = (fx, c, t, n = 120, wide = 900) => { for (let i = 0; i < n; i++) { const p = add(c, [hash(i, 1) - 0.5, hash(i, 2) - 0.5, hash(i, 3) - 0.5], wide); put(fx, 'ember', [add(p, [hash(i, 4) - 0.5, hash(i, 5) - 0.5, hash(i, 6) - 0.5], 22 * t), 0.7 + 1.6 * hash(i, 7), i % 4 ? RUST : GOLD, 0.35 + 0.8 * Math.max(0, Math.sin(t * 3 + i))]); } };
const farWreck = (things, fx, t) => { piece(things, fx, 1, [-560, 190, -1050], [0.7, 1, 0.2], [0.8, -0.4, 0.4], t); piece(things, fx, 0, [620, -260, -1250], [1, 0.35, 0.3], [0.2, 1, 0.2], t); };

/** A sheet of its light over a gap `w` by `h` at `at`, facing `d`: torn at the edges. */
function door(fx, at, d, w, h, k, t, salt) {
  const z = unit(d), x = unit([z[2], 0, -z[0]]), y = [0, 1, 0], edge = (a) => 1 + 0.1 * Math.sin(a * 5 + salt) + 0.07 * Math.sin(a * 11 + salt * 3);
  const spot = (a, r) => { const c = Math.cos(a), s = Math.sin(a), q = Math.max(Math.abs(c), Math.abs(s)) ** 0.75; return add(add(at, x, (c / q) * r * w * 0.5 * edge(a)), y, (s / q) * r * h * 0.5 * edge(a)); };
  put(fx, 'fire', { hex: GOLD, k: 0.85 * k, grain: 0.5, salt, cells: 14, rows: range(9, (i) => range(49, (j) => [...spot((j / 48) * TAU, (i / 8) ** 0.8), 0.55 + 0.5 * (i / 8) ** 3])) });
  put(fx, 'curtain', { hex: SUN, k: 1.5 * k, rows: [0.94, 0.985, 1.03].map((r, i) => range(65, (j) => [...spot((j / 64) * TAU, r), i === 1 ? 1 : 0])) });
}

// ---- The jump ----
const tunnel = (things, t, more = {}) => things.push({ model: 'tunnel', at: [0, 0, 0], state: { travel: 0.85 * t, ...more } });
const RUN = 620; // how fast the wall runs by, a second

// ---- The end of the road ----
const dark = (things) => things.push({ model: 'dark', at: [0, 0, 0], state: {} });

const DOORS = [-330, 0, 330].map((x) => [x, 10, -430]), SHUT = [0.75, 1.45, 2.15], BLOW = [2.75, 3.4, 4.05];
const STARS = [[-120, 40, -150], [-30, 95, -230], [70, 40, -170], [150, 90, -260], [110, -45, -200], [10, -35, -120], [-70, -80, -220], [-160, -30, -270]];

export const SCENES = {
  // ---- All through ----
  swap(t, things, fx) { // its guns change: old ones gone, new ones on with a snap, and then they fire
    const path = (q) => [40 * Math.sin(q * 0.9), 10 * Math.sin(q * 1.3), -70 * q], pose = (q) => poseOf(path, q, 90), o = pose(t), at = [0.55, 1.65, 2.75], n = at.filter((a) => t >= a).length;
    farWreck(things, fx, 0); piece(things, fx, 2, [190, -120, -640], [0.2, 0.3, 1], [1, 0.4, 0], t); litter(fx, [0, 0, -250], t);
    starwake(things, fx, o, { gun: n, breath: 0.2, kick: n && t - at[n - 1] > 0.5 && (t * 5) % 1 < 0.4 ? 1 : 0 }); bands(fx, (age) => pose(t - age), { life: 3 });
    for (const a of at) snap(fx, o, t - a);
    fire(fx, pose, t, { t0: 1.1, n: 3, gap: 0.16, guns: range(8, (i) => [i % 2 ? 4.35 : -4.35, 0.34, -5]), spread: 2.4, speed: 300, wide: 0.7, long: 6, hex: GOLD });
    fire(fx, pose, t, { t0: 2.2, n: 5, gap: 0.09, speed: 380, wide: 1.5, long: 12, hex: RUST });
    if (t > 3.2) for (const g of GUNS) put(fx, 'beam', [on(o, g), on(o, add(g, [0, 0, -500])), 0.8, 0xffe0a0, 1.5]);
    return { eye: add(o.at, [mix(9, -9, t / 4), 7, 17]), look: add(o.at, [0, -0.5, -8]) };
  },
  again(t, things, fx) { // it flies by, firing; its old guns off, a ship of light flies the same line again, firing the same shots
    const line = way([[-1, [-330, 60, -260]], [0, [-190, 34, -190]], [0.8, [-60, 6, -128]], [1.6, [80, 8, -120]], [2.4, [190, 40, -190]], [3.2, [200, 70, -330]], [4.2, [90, 60, -430]], [5.4, [-60, 40, -480]]]);
    const pose = (q) => poseOf(line, q), late = 2.5, path = way([[0, [6, -6, 40]], [1.8, [0, -6, -8]], [2.9, [0, -4, -36]], [3.7, [-14, 56, -70]], [4.6, [-40, 96, -128]], [6, [-70, 110, -200]]]), aimed = (q) => path(q);
    farWreck(things, fx, 0); litter(fx, [0, 0, -250], t);
    starwake(things, fx, pose(t), { gun: t > 2.1 ? 1 : 0, boost: 0.5, breath: 0.4 }); snap(fx, pose(t), t - 2.1);
    bands(fx, (age) => pose(t - age), { life: 6, k: 0.85 });
    const shot = { t0: 0.35, n: 5, gap: 0.3, speed: 620, wide: 1.3, long: 46, reach: 420 }; fire(fx, pose, t, { ...shot, at: (q) => add(aimed(q), [10, 5, -10]) });
    const g = t - late, lights = up01(t, 2.1, 0.5); if (lights) put(fx, 'glow', [pose(Math.max(-0.4, g)).at, 26 * lights, GHOSTLY, 1.3 * (g < 0 ? lights : 0.4)]);
    if (g > -0.4) { ghost(things, fx, pose(g), 'starwake of light', lights * 1.7, GOLD); bands(fx, (age) => pose(g - age), { life: 1.4, k: 1.6, n: 30, hex: SUN }); fire(fx, (q) => pose(q - late), t, { ...shot, t0: 0.35 + late, hex: GHOSTLY, at: (q) => add(aimed(q - late), [0, 0, 0]) }); }
    pilot(things, fx, path, t, 0.35);
    return chase(path, t, { far: 30, up: 9, to: pose(t < 2.1 ? t : Math.max(-0.3, g * 0.85)).at, w: 0.42 });
  },
  dash(t, things, fx) { // its plates lift from the spine outward; then it is through you, and its two bands stand either side of you
    const go = 1.35, z = (q) => -190 - 14 * Math.min(q, go) + 640 * Math.max(0, q - go) ** 1.25, line = (q) => [mix(26, 0, ease(q)) * (q < go ? 1 : 1), 3, z(q)], pose = (q) => ({ at: line(q), yaw: Math.PI, pitch: 0.02, roll: 0 });
    const path = way([[0, [0, -2, 30]], [1.4, [0, -2, 2]], [1.8, [-20, 4, -10]], [2.2, [-46, 22, -22]], [3, [-52, 52, -60]], [4.6, [-30, 80, -150]]]), warn = up01(t, 0.35, 0.8);
    farWreck(things, fx, 0); litter(fx, [0, 0, -200], t);
    if (t < 3) starwake(things, fx, pose(t), { gun: 1, boost: warn, breath: warn, burn: 0.4 + warn }); for (const s of [-1, 0, 1]) if (warn > Math.abs(s) * 0.6 && t < 2.2) put(fx, 'glow', [on(pose(t), [s * 4.4, 1.2, 1]), 9, SUN, 1.5 * warn]);
    if (t > go) bands(fx, (age) => pose(Math.max(go - 0.1, t - age)), { life: 6, k: 1.7, n: 60 });
    pilot(things, fx, path, t, t > 1.3 ? 1 : 0.4);
    return chase(path, t, { far: 27, up: 8, side: 3, to: t < 2.2 ? [0, 0, -190] : [0, 0, -160], w: 0.75, shake: 3 * Math.exp(-((t - 1.75) ** 2) * 30) });
  },
  // ---- 1. The breaking wreck ----
  needle(t, things, fx) { // it sews two great pieces together through you, then pulls the thread tight
    const start = 0.15, sews = 2.3, pulls = 2.75, shut = 5, u = ease((t - pulls) / (shut - pulls)) ** 1.1, gap = mix(300, 118, u), stitch = (v) => { const n = v * 6.5; return [Math.cos(n * Math.PI) * 330, 26 * Math.sin(n * Math.PI), mix(60, -560, v)]; };
    const line = (q) => { const v = (q - start) / sews; return v < 1 ? stitch(v) : add(stitch(1), [-60 * (v - 1), 160 * (v - 1), -760 * (v - 1)]); }, pose = (q) => poseOf(line, q, 900);
    const path = way([[0, [0, -10, 80]], [2.6, [0, -10, -60]], [3.3, [0, 16, -100]], [4.2, [0, 150, -140]], [5, [-10, 260, -165]], [7, [-30, 330, -260]]]);
    piece(things, fx, 0, [-gap, 0, -230], [0, 0, 1], [-1, 0, 0], t); piece(things, fx, 2, [gap, 0, -230], [0, 0, 1], [1, 0.1, 0], t); piece(things, fx, 1, [-420, 60, -1150], [0.4, 1, 0.2], [0.8, -0.4, 0.4], t); litter(fx, [0, 0, -250], t);
    if (t < 3.4) starwake(things, fx, pose(t), { gun: 2, boost: 1, breath: 1 });
    const sewn = clamp((t - start) / sews), tight = ease((t - sews) / 0.5), n = Math.ceil(170 * sewn), k = (1 + 2.2 * tight) * (1 - ease((t - shut) / 0.5));
    if (n > 2 && k > 0) for (const s of [-1, 1]) put(fx, 'curtain', { hex: tight > 0.5 ? SUN : GOLD, k: 1.3 * k, rows: range(n, (i) => { const v = (i / 169), a = stitch(v), f = v * 6.5, j = Math.floor(f), A = [j % 2 ? -330 : 330, 0, mix(60, -560, j / 6.5)], B = [j % 2 ? 330 : -330, 0, mix(60, -560, (j + 1) / 6.5)], p = lerp(a, lerp(A, B, f - j), tight), c = [p[0] * (gap / 300), p[1], p[2]]; return [-1, 0, 1].map((e) => [c[0], c[1] + e * mix(3, 1.8, tight) + s * mix(7, 2.5, tight), c[2] + s * mix(5, 1, tight), e ? 0.08 : 1]); }) });
    if (t > shut - 0.15) for (let i = 0; i < 12; i++) burst(fx, [18 * (hash(i, 2) - 0.5), 60 * (hash(i, 4) - 0.2), 40 - i * 50], t - shut + 0.1 - 0.02 * i, 70, i, i % 3 ? RUST : SUN, 1);
    pilot(things, fx, path, t, t > 2.9 ? 1.1 : 0.4);
    return chase(path, t, { far: mix(30, 74, ease((t - 3) / 1.6)), up: mix(9, 60, ease((t - 3) / 1.6)), to: [0, mix(-10, -60, ease((t - 3.2) / 1.5)), -330], w: mix(0.6, 1, ease((t - 3.2) / 1.2)), shake: 2.5 * Math.exp(-((t - shut) ** 2) * 14) });
  },
  doors(t, things, fx) { // it shuts three gaps behind it, one, two, three; then the doors come in, one, two, three
    const line = way([[-0.5, [-470, 40, -180]], [0.15, [-400, 20, -300]], [0.75, [-330, 10, -430]], [1.1, [-160, 40, -560]], [1.45, [0, 10, -430]], [1.8, [170, -10, -300]], [2.15, [330, 10, -430]], [2.6, [430, 60, -620]], [3.4, [420, 120, -900]]]), pose = (q) => poseOf(line, q, 700);
    const path = way([[0, [20, -20, 60]], [2.4, [6, -10, -70]], [3, [-10, 0, -100]], [3.35, [60, 10, -112]], [3.8, [100, 6, -140]], [4.25, [40, 0, -190]], [4.8, [4, 4, -290]], [5.4, [0, 10, -430]], [6.4, [0, 20, -640]]]), feet = [path(2.6), path(3.2), path(3.85)];
    [[-495, 1], [-165, 0], [165, 2], [495, 1]].forEach(([x, i], q) => piece(things, fx, i, [x, q % 2 ? 20 : -20, -430], [0.05 * (q - 1.5), 1, 0.06], [0.1, 0, -1], t, { scale: 0.62 })); litter(fx, [0, 0, -250], t);
    if (t < 3) { starwake(things, fx, pose(t), { gun: 3, boost: 1, breath: 1 }); bands(fx, (age) => pose(t - age), { life: 4, k: 0.8 }); }
    DOORS.forEach((c, i) => {
      const age = t - SHUT[i], out = t - BLOW[i]; if (age < 0) return; const d = unit(sub(feet[i], c)), home = [0, 0, 1], turn = ease(out / 0.3), far = out > 0 ? 330 * out + 340 * out * out : 0; if (far > 760) return;
      const swell = up01(t, BLOW[i] - 0.55, 0.55) * (out < 0 ? 1 : 1); door(fx, add(add(c, d, far), [0, 0, 7]), lerp(home, d, turn), 200, 400 * mix(1, 0.8, turn), clamp(age / 0.25) * (0.75 + 1.1 * swell + 0.7 * Math.exp(-age * 5)) * (1 - ease((far - 560) / 200)), t, i + 1);
    });
    pilot(things, fx, path, t, t > 2.9 ? 0.9 : 0.4);
    return chase(path, t, { far: 34, up: 9, to: [0, 0, -430], w: 0.94, shake: 2 * [...BLOW].reduce((s, b) => s + Math.exp(-((t - b - 0.55) ** 2) * 40), 0) });
  },
  breaks(t, things, fx) { // the wreck flies apart; it tears the jump open, and you both go in
    const u = ease((t - 0.2) / 2.4), open = ease((t - 0.35) / 0.9), c = [30, 10, -420], line = way([[0, [-120, 30, -170]], [0.7, [-10, 24, -260]], [1.4, [28, 12, -400]], [2, [32, 10, -640]]]), pose = (q) => poseOf(line, q), pull = clamp((t - 1.3) / 1.3) ** 2.2, path = (q) => lerp([-6, -6, 40 - 26 * q], [30, 8, -430], clamp((q - 1.2) / 1.5) ** 2.2);
    piece(things, fx, 0, [-300 - 190 * u, 60 + 60 * u, -380], [0.1, 1, 0.5 * u], [-1, 0.2 * u, 0], t); piece(things, fx, 2, [340 + 190 * u, -30 - 80 * u, -420], [-0.2 - 0.5 * u, 1, 0.1], [1, 0.1, 0], t); piece(things, fx, 1, [60, 330 + 170 * u, -620], [1, 0.2 * u, 0.1], [0, 1, 0.2], t);
    for (let i = 0; i < 9; i++) burst(fx, [(hash(i, 1) - 0.5) * 640, (hash(i, 2) - 0.5) * 420, -380 - 90 * hash(i, 3)], t - 0.1 - i * 0.16, 150, i, i % 3 ? RUST : GOLD, 1); litter(fx, [0, 0, -250], t, 200);
    if (t < 1.9) { starwake(things, fx, pose(t), { gun: 3, boost: 1, breath: 1 }); bands(fx, (age) => pose(t - age), { life: 2.5, k: 1.2 }); }
    if (open > 0) { const at = (a, r) => { const jag = 1 + 0.16 * Math.sin(a * 7 + 2) + 0.1 * Math.sin(a * 17), x = Math.cos(a) * 60 * jag * r, y = Math.sin(a) * 175 * jag * r, k = open * (1 + 2.4 * pull); return add(c, [(x * 0.9 - y * 0.35) * k, (y * 0.93 + x * 0.35) * k, 0]); };
      put(fx, 'curtain', { hex: 0x9fdcff, k: 1.3 * open, rows: [0.5, 0.9, 1, 1.1, 1.5].map((r, i) => range(97, (j) => [...at((j / 96) * TAU, r), [0, 0.35, 1.4, 0.3, 0][i]])) }); put(fx, 'curtain', { hex: 0x2a3cff, k: open, rows: [0, 0.6, 1].map((r, i) => range(97, (j) => [...at((j / 96) * TAU, r), [1.1, 0.7, 0.4][i]])) });
      for (let i = 0; i < 80; i++) { const a = hash(i, 1) * TAU, q = (hash(i, 2) + t * 1.4) % 1, k = open * (1 + 2.4 * pull); put(fx, 'line', [add(at(a, 0.08 + 0.9 * q * q), [0, 0, 2]), add(at(a, 0.1 + 1.0 * q * q + 0.1 * q), [0, 0, 2]), 0.5 * k, i % 3 ? 0xbfe6ff : 0x9060ff, 1.1 * q * open]); } }
    pilot(things, fx, path, t, 1); const p = path(t); return { eye: add(p, [2, 8, 30]), look: add(lerp(p, c, 0.7), [0, 4, 0]) };
  },
  // ---- 2. Inside the jump ----
  longway(t, things, fx) { // what it fires away down the tunnel comes back out behind you, down the same lanes
    tunnel(things, t); const lanes = [[-34, 22], [30, 30], [38, -20], [-6, 52], [-40, -26], [2, -46], [0, 6]], when = (i) => 0.45 + i * 0.2, back = 3;
    const path = way([[0, [-4, 2, 0]], [2.6, [0, 4, -4]], [3.3, [-18, 2, -4]], [4, [-19, -2, -4]], [5.6, [-8, 0, -10]]]), pose = (q) => { const i = clamp((q - 0.45) / 0.2, 0, 6), a = Math.floor(i), p = lerp(lanes[a], lanes[Math.min(6, a + 1)], ease(i - a)); return { at: [p[0] * 0.8, p[1] * 0.8 + 4, -120 - 10 * q], yaw: 0, pitch: 0, roll: 0.4 * Math.sin(q * 4) }; };
    starwake(things, fx, pose(t), { gun: 0, kick: t > 0.45 && t < 1.8 && (t * 5) % 1 < 0.4 ? 1 : 0 }); bands(fx, (age) => { const o = pose(t - age); return { ...o, at: add(o.at, [0, 0, RUN * 0.5 * age]) }; }, { life: 0.9, n: 24 });
    lanes.forEach(([x, y], i) => { const age = t - when(i), r = age - back; if (age < 0) return; const head = Math.max(-2300, -120 - 1500 * age), on01 = clamp(age * 3) * (1 - ease((r - 0.5) / 0.4)), hot = clamp(1 - Math.abs(r + 0.15) / 0.5);
      if (on01 > 0) put(fx, 'line', [[x, y, 60], [x, y, head], 0.22 + 0.3 * hot, r > -0.5 ? RUST : GOLD, (0.5 + 0.9 * hot) * on01]);
      if (age * 1500 < 2300) put(fx, 'bolt', [[x, y, head], [0, 0, -1], 1.7, 60, SUN, 1.8]); else if (age < 2) put(fx, 'glow', [[x, y, -2250], 60, SUN, 1.5 * (1 - (age - 1.5) * 2)]);
      if (r > 0 && r < 2) put(fx, 'bolt', [[x, y, 160 - 760 * r], [0, 0, -1], 2.2, 74, 0xffa050, 2], ); });
    me(things, fx, path, t, 0.5); const p = path(t); return { eye: [p[0] * 0.5 + 3, p[1] * 0.5 + 11, 34], look: [0, 0, -160] };
  },
  remembers(t, things, fx) { // the wall tears; through the rent a boss you beat fires one shaft across the road. You go by it
    const bars = [{ a: 0.35, z0: -1620, at: 1.55, who: 'dreadnought of light', hex: 0xff7a38, off: -34, size: 0.42 }, { a: 2.5, z0: -2450, at: 2.85, who: 'devilfish of light', hex: 0xb45cff, off: 40, size: 0.36 }], z = (b) => b.z0 + RUN * t;
    tunnel(things, t, { holes: bars.map((b) => [b.a, z(b), 230, ease((t - b.at + 1.35) / 0.7) * (1 - ease((z(b) - 60) / 120))]) });
    const path = way([[0, [0, 0, 0]], [1.4, [0, 0, 0]], [2.2, [-22, 34, -2]], [2.8, [-20, 36, -2]], [3.7, [-18, -30, -2]], [5, [-10, -34, -2]]]);
    bars.forEach((b, i) => { const c = Math.cos(b.a), s = Math.sin(b.a), out = [c, s, 0], side = [-s, c, 0], q = z(b), open = ease((t - b.at + 1.35) / 0.7), P = (r) => add([out[0] * r + side[0] * b.off, out[1] * r + side[1] * b.off, q], [0, 0, 0]); if (q > 260 || open <= 0) return;
      const l = lies([0, 0, 0], [0, 0, 1], out), aim = unit([-c, -s, 0]); things.push({ model: b.who, at: add(P(ROAD.radius + 150), [0, 0, -40]), yaw: Math.atan2(-aim[0], -aim[2]), pitch: Math.asin(aim[1]), roll: 0, scale: b.size, state: { k: 0.95 * open } });
      put(fx, 'glow', [P(ROAD.radius), 90, b.hex, 0.9 * open]); const warn = up01(t, b.at - 0.75, 0.3), hot = t - b.at; if (hot < 0 && warn) put(fx, 'line', [P(ROAD.radius + 20), P(-ROAD.radius), 0.9, b.hex, 1.5 * warn]);
      if (hot > 0) { const k = clamp(hot * 8) * (1 - ease((hot - 1.5) / 0.3)); if (k > 0) { put(fx, 'beam', [P(ROAD.radius + 60), P(-ROAD.radius), 20, b.hex, 1.5 * k], [P(ROAD.radius + 60), P(-ROAD.radius), 9, WHITE, 0.8 * k]); put(fx, 'glow', [P(-ROAD.radius), 90, b.hex, 1.6 * k]); } } });
    const o = { at: [26 * Math.sin(t), -26 + 10 * Math.sin(t * 1.7), -190], yaw: 0, pitch: 0, roll: 0.3 * Math.cos(t) }; starwake(things, fx, o, { gun: 2 });
    me(things, fx, path, t, 0.6); const p = path(t); return { eye: add(p, [-p[0] * 0.35 + 4, 9 - p[1] * 0.2, 32]), look: [p[0] * 0.2, p[1] * 0.2, -190] };
  },
  stair(t, things, fx) { // it winds round the wall ahead, its guns turned in: a winding stair of light, and you turn with it
    tunnel(things, t); const turn = 1.25, wind = (z, q) => -0.4 + ((RUN * q - z) / RUN) * turn, near = (q) => wind(0, q), from = 0.4, lead = -520; // the angle of the stair at `z`, at second `q`
    const o = (q) => { const a = wind(lead, q), r = ROAD.radius - 18; return { at: [Math.cos(a) * r, Math.sin(a) * r, lead], yaw: 0, pitch: 0, roll: a - Math.PI / 2 + Math.PI }; };
    starwake(things, fx, o(t), { gun: 3, kick: 1, boost: 1, breath: 1 }); const a = wind(lead, t), g = o(t).at; put(fx, 'glow', [g, 46, SUN, 1.4]); put(fx, 'beam', [g, [0, 0, lead], 3.2, SUN, 1.6 * clamp(t / 0.3)]);
    const first = Math.min(200, lead + RUN * Math.max(0, t - 0.1)), rows = range(46, (i) => { const z = mix(lead, first, i / 45), b = wind(z, t), k = z > -40 ? 1 - 0.75 * clamp((z + 40) / 90) : 1; return [6, 14, 36, 62, 90, 118, 142, 150].map((r, j) => [Math.cos(b) * r, Math.sin(b) * r, z, [1.5, 0.95, 0.62, 0.55, 0.55, 0.6, 0.8, 1.3][j] * k]); });
    if (first > lead + 5) { put(fx, 'fire', { hex: GOLD, k: 0.95, grain: 0.7, rows }); put(fx, 'curtain', { hex: SUN, k: 0.8, rows: rows.map((r) => r.map(([x, y, z, k], j) => [x, y, z, j ? (j === 1 ? 0.3 : 0.1) * k : 1.4 * k])) }); }
    const spin = (q) => near(q) + Math.PI, r = (q) => mix(10, 40, ease(q / 1.6)), path = (q) => [Math.cos(spin(q)) * r(q), Math.sin(spin(q)) * r(q), 0], p = path(t);
    const y = { model: 'your ship', at: p, yaw: -0.16 * -Math.sin(spin(t)), pitch: 0.16 * Math.cos(spin(t)), roll: 0.55 + 0.2 * Math.sin(spin(t)) }; things.push(y); lit(fx, y, COLD, 0.6);
    return { eye: [p[0] * 0.72, p[1] * 0.72 + 7, 34], look: [p[0] * 0.25, p[1] * 0.25, -180] };
  },
  // ---- 3. The end of the road ----
  breath(t, things, fx) { // its shots stop about you and hang; its plates lift; then all of them fly at where you are
    dark(things); const out = 3.55, path = way([[0, [-14, 0, 60]], [2.6, [0, 0, -20]], [3.45, [4, 4, -44]], [3.9, [40, 26, -84]], [4.6, [104, 70, -140]], [6, [180, 100, -230]]]), heart = path(out - 0.02);
    const line = (q) => { const a = -2.3 + q * 1.45; return [Math.cos(a) * 170 + heart[0], 34 * Math.sin(q * 2.1), Math.sin(a) * 170 - 40]; }, pose = (q) => poseOf(line, q, 260), lift = up01(t, 2.75, 0.7);
    starwake(things, fx, pose(t), { gun: 2, breath: lift, boost: lift, kick: t < 2.7 && (t * 7) % 1 < 0.4 ? 1 : 0 }); bands(fx, (age) => pose(t - age), { life: t + 2, never: true, n: 110, k: 0.75 }); if (lift && t < 4) put(fx, 'glow', [pose(t).at, 30, SUN, 1.6 * lift]);
    for (let i = 0; i < 74; i++) { const q = 0.1 + i * 0.036, age = t - q; if (age < 0) continue; const from = on(pose(q), GUNS[i % 2]), a = hash(i, 3) * TAU, v = hash(i, 5) * 1.7 - 0.85, s = Math.sqrt(1 - v * v), R = 46 + 34 * hash(i, 9), rest = add(add(heart, [Math.cos(a) * s * R, v * R * 0.8, Math.sin(a) * s * R]), [0, 0, 6]), u = 1 - (1 - clamp(age / 0.55)) ** 2.2, go = t - out - 0.02 * hash(i, 1), aim = unit(sub(heart, rest)), far = go > 0 ? 60 * go + 900 * go * go : 0, reach = R + 90 * hash(i, 12); if (far > reach) continue;
      const p = go > 0 ? add(rest, aim, far) : lerp(from, rest, u), was = unit(sub(rest, from)), turned = ease((t - 2.75 - 0.4 * hash(i, 2)) / 0.4), dir = go > 0 ? aim : unit(lerp(was, aim, turned)), hum = 0.8 + 0.2 * Math.sin(t * 9 + i); put(fx, 'bolt', [p, dir, 1.5, (go > 0 ? 18 : mix(20, 6 + 5 * turned, u)), turned > 0.5 ? 0xff8030 : GOLD, 1.7]); put(fx, 'glow', [p, 4.2 * hum, turned > 0.5 ? RUST : GOLD, 0.9]); if (turned > 0.5 && go < 0) put(fx, 'line', [p, add(p, aim, 9), 0.12, RUST, 0.9]); }
    burst(fx, heart, t - out - 0.27, 46, 3, GOLD, 0.8);
    pilot(things, fx, path, t, t > out - 0.1 ? 1.1 : 0.3); const e = ease((t - out) / 0.8); return { ...chase(path, t, { far: mix(54, 60, e), up: mix(17, 20, e), to: lerp(add(heart, [0, 0, -60]), heart, e), w: mix(0.5, 0.85, e) }), fov: 62 };
  },
  stars(t, things, fx) { // bright points where it has been; thin lines from each to the next; then the light runs along them
    dark(things); const laid = 1.7, line = way([[-0.4, [-260, 60, -120]], ...STARS.map((p, i) => [0.1 + i * 0.22, p]), [2.3, [-260, 60, -330]], [3.4, [-60, 150, -420]], [5, [260, 120, -420]]]), pose = (q) => poseOf(line, q, 900), first = 2.35, step = 0.26;
    const path = way([[0, [0, 4, 60]], [2, [4, 6, -30]], [3, [10, 14, -78]], [3.8, [24, 22, -140]], [4.6, [40, 28, -230]], [6, [50, 30, -360]]]);
    starwake(things, fx, pose(t), { gun: 4, boost: 1, breath: 1 }); bands(fx, (age) => pose(t - age), { life: t + 0.4, never: true, n: 120, k: 0.28 });
    const loop = [...STARS, STARS[1]]; STARS.forEach((p, i) => { const age = t - 0.1 - i * 0.22; if (age < 0) return; put(fx, 'glow', [p, 9 + 16 * Math.exp(-age * 5), SUN, 1.5], [p, 3.4, WHITE, 1.8]); for (const d of [[1, 0, 0], [0, 1, 0]]) put(fx, 'beam', [add(p, d, -13), add(p, d, 13), 0.5, SUN, 0.8]); });
    for (let i = 0; i < loop.length - 1; i++) { const a = loop[i], b = loop[i + 1], drawn = up01(t, laid - 0.3 + i * 0.05, 0.25), u = up01(t, first + i * step, step), dying = 1 - ease((t - 4.75) / 0.5); if (drawn && u < 1) put(fx, 'line', [a, lerp(a, b, drawn), 0.35, SUN, 0.9 * dying]); if (u > 0) { const k = dying * (0.85 + 0.9 * Math.exp(-Math.max(0, t - first - (i + 1) * step) * 5)); put(fx, 'beam', [a, lerp(a, b, u), 2.6, GOLD, 1.5 * k]); if (u < 1) put(fx, 'glow', [lerp(a, b, u), 34, WHITE, 1.7]); else put(fx, 'glow', [b, 17, SUN, 1.2 * k]); } }
    pilot(things, fx, path, t, 0.6); return chase(path, t, { far: 40, up: 9, to: [0, 10, -260], w: 0.75 });
  },
  you(t, things, fx) { // a ship of blue light flies what you flew ten seconds ago, and fires where you fired
    dark(things); const ring = (a, r = 112) => [Math.cos(a) * r, 20 * Math.sin(a * 1.5), Math.sin(a) * r - 60], w = 0.62, off = 2.35, past = (q) => ring(0.9 - w * (q + 3.4) + 1.35), pastPose = (q) => ({ model: 'your ship', ...poseOf(past, q, 160) });
    const target = (q) => ring(0.9 - w * (q + 3.4) + 0.05, 150), line = (q) => ring(0.9 - w * (q + 0) - 1.55, 128 + 10 * Math.sin(q)), pose = (q) => poseOf(line, q);
    const circle = (q) => ring(0.9 - w * q + 0.3, 112), path = (q) => { const u = clamp(q - off, 0, 9), a = circle(Math.min(q, off)), d = unit(sub(circle(off + 0.05), circle(off - 0.05))); return u ? add(add(a, d, 70 * u), [0.35, 0.85, 0.1], 46 * u * u) : a; };
    starwake(things, fx, pose(t), { gun: 4, tornL: 6, tornR: 6 }); bands(fx, (age) => pose(t - age), { life: 7, never: true, n: 110, k: 0.5 });
    put(fx, 'curtain', { hex: BLUE, k: 1.1, rows: range(70, (i) => { const q = -1.4 + (i / 69) * 6.6, p = past(q), k = 0.55; return [-1, 0, 1].map((e) => [p[0], p[1] + e * 1.1, p[2], e ? 0 : k]); }) });
    const g = up01(t, 0.35, 0.5); ghost(things, fx, pastPose(t), 'you of light', 2.4 * g, BLUE); for (const age of [0.12, 0.24, 0.36]) if (g > 0.5) things.push({ model: 'you of light', ...pastPose(t - age), model2: 0, state: { k: 0.7 - age } });
    const aim = (q) => { const o = pastPose(q); return add(o.at, unit(sub(target(q), o.at)), 400); }; const o = pastPose(t); if (g) put(fx, 'line', [o.at, add(o.at, unit(sub(target(t), o.at)), 260), 0.3, BLUE, 0.9 * g]);
    fire(fx, pastPose, t, { t0: 1, n: 20, gap: 0.15, speed: 420, wide: 1.1, long: 16, hex: 0x8fd0ff, at: aim, guns: [[-1.6, 0, -4], [1.6, 0, -4]], reach: 420 });
    const mineAt = pilot(things, fx, path, t, t > off ? 1 : 0.5); if (t < off) mine(fx, mineAt, pose(t).at, t, 0.3, 14);
    const p = path(t); return { eye: add(p, [20, 74, 92]), look: lerp(p, [0, 0, -60], 0.55) };
  },
  pass(t, things, fx) { // all its plates open for good: head on, three times, faster each time; and then it stops
    dark(things); const goes = [[0.75, 1.0, [-20, 10], 0.2], [2.15, 0.72, [26, -4], -0.3], [3.25, 0.5, [0, 6], 0]], path = way([[0, [0, 0, 60]], [1.3, [0, 0, 20]], [1.75, [34, 12, 6]], [2.4, [30, 6, -12]], [2.8, [-10, -14, -26]], [3.25, [-16, -8, -40]], [3.6, [-8, 30, -52]], [4.4, [0, 20, -80]], [6, [0, 14, -112]]]);
    let shake = 0; goes.forEach(([from, long, [x, y], bend], i) => { const you = path(from + long * 0.85), at = (q) => { const u = (q - from) / long, d = u < 0 ? 700 + 30 * u : 700 * (1 - u / 0.85) - 0; return add([you[0] + (x + bend * 200) * clamp(d / 700, 0, 1), you[1] + y * clamp(d / 700, 0, 1), you[2]], [0, 0, -1], u < 0 ? 700 : d); }, pose = (q) => ({ at: at(q), yaw: Math.PI, pitch: 0, roll: 0.5 * bend * 3 }), age = t - from; if (age < -0.55 || age > long * 1.5) { if (age > 0) bands(fx, (a) => pose(from + long * 1.4 * (1 - a / 6)), { never: true, k: 0.6, n: 20 }); return; }
      const g = up01(age, -0.55, 0.5); starwake(things, fx, pose(t), { gun: 1, tornL: 6, tornR: 6, boost: 1, breath: 1, burn: 1 + g }); put(fx, 'glow', [pose(t).at, 24 + 14 * g, SUN, 1.5 * g]); if (age > 0) bands(fx, (a) => pose(Math.max(from, t - a)), { life: 6, never: true, k: 1.5, n: 40 }); shake += Math.exp(-((age - long * 0.85) ** 2) * 60) * (1.5 + i); });
    if (t > 4.2) { const u = 1 - (1 - clamp((t - 4.2) / 1.3)) ** 2, o = { at: [mix(60, 16, u), mix(40, 18, u), mix(-250, -128, u)], yaw: Math.PI + 0.5 - 0.3 * u, pitch: 0.04, roll: 0.25 * (1 - u) }, left = 6 * (1 - clamp((t - 4.6) / 1)); starwake(things, fx, o, { gun: 1, tornL: left, tornR: left, burn: 0.9 * (1 - clamp((t - 4.3) / 0.7)) * (Math.sin(t * 40) > -0.2 ? 1 : 0.2), speed: 0.1 }); }
    pilot(things, fx, path, t, 0.7); return chase(path, t, { far: 28, up: 8, to: [0, 0, -700], w: 1, shake: 1.4 * shake });
  },
};
