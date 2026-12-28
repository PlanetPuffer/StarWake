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
function starwake(things, fx, o, { gun = 0, burn = 1, shine = 1, ...state } = {}) {
  things.push({ model: `starwake ${PAIRS[gun][0]}`, ...o, state: { speed: 0.6, burn: 26 * burn, ...state } });
  if (burn > 0) for (const s of [-1, 1]) put(fx, 'glow', [on(o, [s * 2.6, 0, 6.4]), 4.6, GOLD, 0.9 * burn * shine]);
}
/** A ship of light on `o`. */
const ghost = (things, fx, o, model, k, hex) => { things.push({ model, ...o, state: { k } }); put(fx, 'glow', [on(o, [0, 0, 7]), 2.6, hex, 0.35 * k]); };
/** Shots from a moving ship: one every `gap` from `t0`, each from where its gun was, toward `at(second)` or straight ahead. */
function fire(fx, pose, t, { t0 = 0, n = 6, gap = 0.2, speed = 420, wide = 1.4, long = 22, hex = SUN, at = null, k = 1.6, reach = 900, guns = GUNS, spread = 0, flash = 6 }) {
  for (let i = 0; i < n; i++) { const q = t0 + i * gap, age = t - q; if (age < 0 || age * speed > reach) continue; const o = pose(q); guns.forEach((g, j) => { const p = on(o, g), d = at ? unit(sub(at(q), p)) : unit(sub(on(o, add(g, [spread * (hash(i, j) - 0.5), spread * (hash(i, j + 7) - 0.5), -10])), p)); put(fx, 'bolt', [add(p, d, age * speed), d, wide, long, hex, k]); if (age < 0.09) put(fx, 'glow', [on(pose(t), g), flash, hex, 2.2]); }); }
}
/** You, without the dust of open space: in the jump, where the walls run by. */
const me = (things, fx, path, t, k = 0.6) => { const o = flown((q) => add(path(q), [0, 0, -150 * q]), t); o.at = path(t); things.push(o); lit(fx, o, COLD, k); return o; };
/** New guns snap on: a flash on every mount `age` seconds ago. */
const snap = (fx, o, age) => { if (age < 0 || age > 0.35) return; const k = 1 - age / 0.35; for (const p of [...GUNS, [5.9, 0.7, 1], [-5.9, 0.7, 1]]) put(fx, 'glow', [on(o, p), 1.7 + 3 * age, WHITE, 1.2 * k]); };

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
  put(fx, 'curtain', { hex: 0xff9a40, k: 0.3 * k, rows: range(5, (i) => range(49, (j) => [...spot((j / 48) * TAU, i / 4), 0.6 + 0.4 * (i / 4)])) });
  put(fx, 'fire', { hex: 0xffb050, k: 0.7 * k, grain: 1.1, salt, cells: 9, rows: range(9, (i) => range(49, (j) => [...spot((j / 48) * TAU, (i / 8) ** 0.8), 0.55 + 0.5 * (i / 8) ** 3])) });
  put(fx, 'curtain', { hex: SUN, k: 1.5 * k, rows: [0.94, 0.985, 1.03].map((r, i) => range(65, (j) => [...spot((j / 64) * TAU, r), i === 1 ? 1 : 0])) });
}

// ---- The jump ----
const tunnel = (things, t, more = {}) => things.push({ model: 'tunnel', at: [0, 0, 0], state: { travel: 0.7 * t, shine: 0.45, ...more } });
const RUN = 620; // how fast the wall runs by, a second

// ---- The end of the road ----
const dark = (things) => things.push({ model: 'dark', at: [0, 0, -60], state: { on: true } });

const DOORS = [-340, 0, 340].map((x) => [x, 10, -430]), SHUT = [0.85, 1.85, 2.85], BLOW = [3.65, 4.35, 5.05];
const STARS = [[-120, 40, -150], [-30, 95, -230], [70, 40, -170], [150, 90, -260], [110, -45, -200], [10, -35, -120], [-70, -80, -220], [-160, -30, -270]];

export const SCENES = {
  // ---- All through ----
  swap(t, things, fx) { // its guns change: old ones gone, new ones on with a snap, and then they fire
    const path = (q) => [26 * Math.sin(q * 0.9), 6 * Math.sin(q * 1.3), -70 * q], pose = (q) => poseOf(path, q, 120), o = pose(t), at = [0.5, 1.6, 2.7], n = at.filter((a) => t >= a).length;
    piece(things, fx, 0, [330, -170, 250], [0.2, 0.3, 1], [1, 0.4, 0], t); piece(things, fx, 1, [-60, 260, 480], [1, 0.3, 0.2], [0, 1, 0.3], t); litter(fx, [0, 0, -100], t);
    starwake(things, fx, o, { gun: n, breath: 0.2, shine: 0.6, kick: n && t - at[n - 1] > 0.5 && (t * 5) % 1 < 0.4 ? 1 : 0 }); bands(fx, (age) => pose(t - age), { life: 3 });
    for (const a of at) snap(fx, o, t - a);
    fire(fx, pose, t, { t0: 1.05, n: 3, gap: 0.17, guns: range(8, (i) => [i % 2 ? 4.35 : -4.35, 0.34, -5]), spread: 2.6, speed: 230, wide: 0.5, long: 4, hex: GOLD });
    fire(fx, pose, t, { t0: 2.15, n: 5, gap: 0.1, speed: 300, wide: 1.1, long: 9, hex: RUST });
    if (t > 3.15) for (const g of GUNS) put(fx, 'beam', [on(o, g), on(o, add(g, [0, 0, -500])), 0.32, 0xffe0a0, 1.2]);
    return { eye: add(o.at, [mix(-13.5, -11, t / 4), 6.5, mix(-13, -15, t / 4)]), look: add(o.at, [-0.8, -0.8, -1.5]) };
  },
  /** The ghost, from behind you (`from` 'seat'), from beside the ship as its light leaves it ('near'), or from beyond it, you in the distance ('aside'). It goes by and fires (to `off`); as its guns change a ship of light slides off it, runs back down the wake (to `back`), and flies the pass again. */
  ghost(t, things, fx, from = 'seat') {
    const aside = from !== 'seat';
    const line = way([[-1.2, [-160, 36, -120]], [0, [-84, 22, -68]], [1, [-29, 12, -38]], [2, [28, 12, -34]], [3, [84, 22, -62]], [4, [112, 52, -150]], [5.2, [30, 84, -270]], [6.6, [-90, 70, -230]], [8, [-150, 50, -120]], [9, [-120, 40, -20]]]), pose = (q) => poseOf(line, q);
    const off = 3, back = 4.1, path = way([[0, [2, -6, 34]], [1.2, [-3, -6, 20]], [2.4, [6, -7, 8]], [4.2, [2, -6, -2]], [5.1, [-2, -5, -8]], [5.8, [-12, 24, -18]], [6.6, [-30, 52, -44]], [8.4, [-60, 80, -120]]]);
    piece(things, fx, 1, [-360, 190, -850], [0.7, 1, 0.2], [0.8, -0.4, 0.4], 0); piece(things, fx, 0, [480, -230, -950], [1, 0.35, 0.3], [0.2, 1, 0.2], 0); if (aside) piece(things, fx, 2, [-260, -210, 620], [1, 0.2, 0.3], [0, -1, 0.2], 0); litter(fx, [0, 0, -250], t);
    starwake(things, fx, pose(t), { gun: t > off ? 1 : 0, boost: 0.5, breath: 0.4 }); snap(fx, pose(t), t - off); bands(fx, (age) => pose(t - age), { life: 6, k: aside ? 0.35 : t > off ? 0.45 : 0.75 });
    const shot = { n: 7, gap: 0.34, speed: 230, wide: 0.42, long: 15, reach: 74, k: 0.9, flash: 2.6, at: (q) => add(path(q), [-7, -1, -11]) }; fire(fx, pose, t, { ...shot, t0: 0.45 });
    fire(fx, pose, t, { t0: off + 1.1, n: 3, gap: 0.5, guns: range(8, (i) => [i % 2 ? 4.35 : -4.35, 0.34, -5]), spread: 2.6, speed: 260, wide: 0.5, long: 5, hex: GOLD });
    const g = t < off ? null : t < back ? mix(off, 0.1, ease((t - off) / (back - off - 0.1)) ** 1.7) : t - back + 0.1; // where on the pass it is
    if (g !== null && g < 3.6) {
      const dim = aside ? 0.8 : 1.15, k = 1.5 * dim * clamp((t - off) / 0.25) * (1 - ease((g - 3) / 0.5) * (t > back ? 1 : 0)); ghost(things, fx, pose(g), 'starwake of light', k, GOLD); put(fx, 'glow', [pose(g).at, t < back ? 6 : 14, WHITE, (t < back ? 0.2 : from === 'seat' ? 0.3 : 0.08) * k]);
      if (t < back) { for (let i = 1; i < 5; i++) things.push({ model: 'starwake of light', ...pose(Math.min(off, g + i * 0.07)), state: { k: 0.35 * k * (1 - i / 5) } }); } else bands(fx, (age) => pose(Math.max(0, g - age)), { life: 1, k: 0.6 * dim, n: 30, hex: SUN });
    }
    fire(fx, (q) => pose(q - back + 0.1), t, { ...shot, t0: 0.45 + back - 0.1, hex: 0xffc878, at: (q) => shot.at(q - back + 0.1) });
    const you = pilot(things, fx, path, t, t > 5 ? 0.8 : 0.35);
    if (from === 'near') { const o = { ...pose(Math.min(t, off + 0.12)), roll: 0, pitch: 0 }; return { eye: on(o, [-17, 9, 1]), look: on(o, [2, -1, mix(1, 9, ease((t - off + 0.1) / 0.5))]) }; }
    if (aside) { const o = pose(clamp(g ?? 0, 0, 3)).at; return { eye: add(o, [mix(-18, 13, ease((t - 4.2) / 3)), 10, -27]), look: lerp(o, you.at, 0.35) }; }
    return chase(path, t, { far: 25, up: 6.5, to: lerp([0, 0, -70], pose(t < off ? t : clamp(g, 0, 3)).at, 0.7), w: t < 5 ? 0.6 : 0.75 });
  },
  /** Slowed to a third as the light leaves it. */
  ghostNear(t, things, fx) { return SCENES.ghost(t < 2.92 ? t : 2.92 + (t - 2.92) * 0.3, things, fx, 'near'); },
  ghostAside(t, things, fx) { return SCENES.ghost(t, things, fx, 'aside'); },
  dash(t, things, fx) { // its plates lift from the spine outward; then it is through you, and its two bands stand either side of you
    const go = 1.5, z = (q) => -56 - 4 * Math.min(q, go) + 330 * Math.max(0, q - go) ** 1.3, pose = (q) => ({ at: [mix(14, 0, ease(q / go)), 6 - 4 * ease((q - go) / 0.3), z(q)], yaw: Math.PI, pitch: -0.62 * (1 - ease((q - go) / 0.25)), roll: 0.12 * Math.sin(q * 3) });
    const path = way([[0, [0, -3, 14]], [1.5, [0, -3, 0]], [1.85, [-15, 0, -8]], [2.2, [-32, 14, -18]], [3, [-44, 36, -46]], [4.6, [-30, 60, -120]]]), warn = up01(t, 0.35, 0.95);
    farWreck(things, fx, 0); litter(fx, [0, 0, -200], t);
    if (t < 3) starwake(things, fx, pose(t), { gun: 1, boost: warn, breath: warn, burn: 0.4 + warn }); for (let i = 0; i < 9; i++) { const s = i - 4, k = up01(warn, Math.abs(s) * 0.2, 0.2); if (k && t < 2) put(fx, 'glow', [on(pose(t), [s * 1.55, 1.1, 1.2 + Math.abs(s) * 0.3]), 2.4 + 1.2 * k, SUN, 1.1 * k]); }
    if (t > go) bands(fx, (age) => pose(Math.max(go - 0.1, t - age)), { life: 6, k: 1.7, n: 60 });
    pilot(things, fx, path, t, t > 1.45 ? 1 : 0.4); return chase(path, t, { far: 25, up: 8.5, side: 2, to: [0, 0, -120], w: 0.8, shake: 2.5 * Math.exp(-((t - 1.95) ** 2) * 30) });
  },
  // ---- 1. The breaking wreck ----
  needle(t, things, fx) { // it sews two great pieces together through you, then pulls the thread tight
    const start = 0.1, sews = 3.1, pulls = 3.5, shut = 6, u = ease((t - pulls) / (shut - pulls)) ** 1.1, gap = mix(300, 118, u), stitch = (v) => { const n = v * 4.5; return [Math.cos(n * Math.PI) * 215, 12 + 20 * Math.sin(n * Math.PI), mix(20, -430, v)]; };
    const line = (q) => { const v = (q - start) / sews; return v < 1 ? stitch(v) : add(stitch(1), [-60 * (v - 1), 160 * (v - 1), -760 * (v - 1)]); }, pose = (q) => poseOf(line, q, 900);
    const path = way([[0, [0, -12, 70]], [3.3, [0, -14, -30]], [4, [0, 6, -62]], [5, [0, 130, -100]], [6, [-6, 250, -120]], [8, [-20, 330, -150]]]);
    piece(things, fx, 0, [-gap, 0, -230], [0, 0, 1], [-1, 0, 0], t); piece(things, fx, 2, [gap, 0, -230], [0, 0, 1], [1, 0.1, 0], t); piece(things, fx, 1, [-420, 60, -1150], [0.4, 1, 0.2], [0.8, -0.4, 0.4], t); litter(fx, [0, 0, -250], t);
    if (t < 4.4) starwake(things, fx, pose(t), { gun: 2, boost: 1, breath: 1 });
    const sewn = clamp((t - start) / sews), tight = ease((t - sews) / 0.5), n = Math.ceil(170 * sewn), k = (1 + 0.35 * tight) * (1 - ease((t - shut) / 0.5));
    if (n > 2 && k > 0) for (const s of [-1, 1]) put(fx, 'curtain', { hex: tight > 0.5 ? SUN : GOLD, k: 0.75 * k, rows: range(n, (i) => { const v = (i / 169), a = stitch(v), f = v * 4.5, j = Math.floor(f), A = [j % 2 ? -215 : 215, 12, mix(20, -430, j / 4.5)], B = [j % 2 ? 215 : -215, 12, mix(20, -430, (j + 1) / 4.5)], p = lerp(a, lerp(A, B, f - j), tight), c = [p[0] * (gap / 300), p[1], p[2]]; return [-1, 0, 1].map((e) => [c[0], c[1] + e * mix(3, 1.8, tight) + s * mix(7, 2.5, tight), c[2] + s * mix(5, 1, tight), e ? 0.08 : 1]); }) });
    if (t > shut - 0.15) for (let i = 0; i < 12; i++) burst(fx, [18 * (hash(i, 2) - 0.5), 60 * (hash(i, 4) - 0.2), 40 - i * 50], t - shut + 0.1 - 0.02 * i, 70, i, i % 3 ? RUST : SUN, 1);
    pilot(things, fx, path, t, t > 3.6 ? 1.1 : 0.4); if (t > 4.3) { const p = path(t), u = ease((t - 5.4) / 1); return { eye: add(p, [6, 26 + 40 * u, 46 + 60 * u]), look: add(p, [0, -22 - 30 * u, -40]) }; } // from over it, as the pieces meet
    return chase(path, t, { far: 26, up: 7, to: [0, -10, -330], w: 0.62 });
  },
  doors(t, things, fx, aside = false) { // it shuts three gaps behind it, one, two, three; then the doors come in, one, two, three
    const line = way([[-0.6, [-440, 40, -120]], [0.15, [-380, 20, -290]], [0.85, [-340, 10, -430]], [1.35, [-160, 40, -540]], [1.85, [0, 10, -430]], [2.35, [170, -10, -300]], [2.85, [340, 10, -430]], [3.5, [430, 60, -620]], [4.6, [420, 120, -900]]]), pose = (q) => poseOf(line, q, 700);
    const path = way([[0, [20, -20, 40]], [3.5, [0, -5, -75]], [4.25, [98, 0, -100]], [4.6, [104, 0, -118]], [5.1, [14, 14, -140]], [5.45, [0, 16, -165]], [5.95, [-88, 8, -205]], [6.5, [-60, 6, -290]], [7.4, [0, 10, -430]]]), feet = [path(3.5), path(4.1), path(4.75)];
    [[-515, 2], [-170, 0], [170, 2], [515, 0]].forEach(([x, i], q) => piece(things, fx, i, [x, q % 2 ? 20 : -20, -430], [0.05 * (q - 1.5), 1, 0.06], [0.1, 0, -1], t, { scale: 0.44 })); litter(fx, [0, 0, -250], t);
    if (t < 4) { starwake(things, fx, pose(t), { gun: 3, boost: 1, breath: 1 }); bands(fx, (age) => pose(t - age), { life: 4, k: 0.8 }); }
    DOORS.forEach((c, i) => {
      const age = t - SHUT[i], out = t - BLOW[i]; if (age < 0) return; const d = unit(sub(feet[i], c)), home = [0, 0, 1], turn = ease(out / 0.3), far = out > 0 ? 230 * out + 230 * out * out : 0; if (far > 760) return;
      const swell = up01(t, BLOW[i] - 0.55, 0.55) * (out < 0 ? 1 : 1); door(fx, add(add(c, d, far), [0, 0, 7]), lerp(home, d, turn), mix(190, 105, turn), 330 * mix(1, 0.62, turn), clamp(age / 0.25) * (0.5 + 0.55 * swell + 0.4 * Math.exp(-age * 5)) * (1 - ease((far - 560) / 200)), t, i + 1);
    });
    pilot(things, fx, path, t, t > 3.8 ? 0.9 : 0.4);
    if (aside) return { eye: [150, 150, 110], look: [-70, -20, -200] };
    return chase(path, t, { far: 30, up: 7, to: [0, 0, -430], w: 0.94, shake: 2 * [...BLOW].reduce((s, b) => s + Math.exp(-((t - b - 0.75) ** 2) * 40), 0) });
  },
  /** From aside: the doors leave their frames and cross the room to where you were. */
  doorsAside(t, things, fx) { return SCENES.doors(t, things, fx, true); },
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
    tunnel(things, t); const lanes = [[-26, 20], [24, 24], [30, -12], [-34, -14], [4, -30], [-2, 3]], when = (i) => 0.4 + i * 0.22, back = 2.8;
    const path = way([[0, [-4, 2, 0]], [2.4, [-2, 3, -4]], [3.1, [-17, 2, -4]], [4, [-17, 1, -4]], [5.6, [-8, 0, -10]]]), pose = (q) => { const i = clamp((q - 0.4) / 0.22, 0, 5), a = Math.floor(i), p = lerp(lanes[a], lanes[Math.min(5, a + 1)], ease(i - a)); return { at: [p[0] * 0.9, p[1] * 0.9 + 3, -50 - 9 * Math.max(0, q - 1.8)], yaw: 0, pitch: 0, roll: 0.3 * Math.sin(q * 4) }; };
    starwake(things, fx, pose(t), { gun: 0, shine: 0.7, kick: t > 0.4 && t < 1.8 && (t * 5) % 1 < 0.4 ? 1 : 0 });
    lanes.forEach(([x, y], i) => { const age = t - when(i), r = age - back; if (age < 0) return; const head = Math.max(-2200, -72 - 1100 * age), k = clamp(age * 3) * (1 - ease((r - 0.45) / 0.4)), hot = clamp(1 - Math.abs(r + 0.2) / 0.6), hex = r > -0.8 ? 0xff5a20 : GOLD;
      if (k > 0) put(fx, 'beam', [[x, y, 14], [x, y, head], 0.42 + 0.3 * hot, hex, (0.55 + 0.6 * hot) * k]);
      if (head > -2200) put(fx, 'bolt', [[x, y, head], [0, 0, -1], 1.3, 40, SUN, 1.8]); else { const h = age - 1.93; if (h < 0.5) put(fx, 'glow', [[x, y, -2150], 90 * (1 - h), SUN, 1.6 * (1 - 2 * h)]); }
      if (r > 0 && r < 2.2) { const z = 30 - 520 * r; put(fx, 'bolt', [[x, y, z], [0, 0, -1], 1.3, 34, 0xff8a40, 2]); put(fx, 'glow', [[x, y, z - 14], 6, 0xffa050, 1.2]); } });
    me(things, fx, path, t, 0.5); const p = path(t); return { eye: [p[0] * 0.8 + 2, p[1] * 0.8 + 7, 21], look: [p[0] * 0.5, p[1] * 0.5 + 4, -120] };
  },
  remembers(t, things, fx) { // the wall tears; through the rent a boss you beat fires one shaft across the road. You go by it
    const pace = 450, bars = [{ a: 0.35, at: 1.6, who: 'dreadnought of light', hex: 0xff7a38, off: -34, size: 0.62 }, { a: 2.5, at: 3.05, who: 'devilfish of light', hex: 0xb45cff, off: 40, size: 0.5 }], z = (b) => -540 + pace * (t - b.at);
    tunnel(things, t, { holes: bars.map((b) => [b.a, z(b), 250, ease((t - b.at + 1.35) / 0.7) * (1 - ease((z(b) - 60) / 120))]) });
    const path = way([[0, [0, 0, 0]], [1.5, [0, 0, 0]], [2.4, [-22, 34, -2]], [3, [-20, 36, -2]], [4, [-18, -30, -2]], [5.4, [-10, -34, -2]]]);
    bars.forEach((b, i) => { const c = Math.cos(b.a), s = Math.sin(b.a), out = [c, s, 0], side = [-s, c, 0], q = z(b), open = ease((t - b.at + 1.35) / 0.7), P = (r) => add([out[0] * r + side[0] * b.off, out[1] * r + side[1] * b.off, q], [0, 0, 0]); if (q > 260 || open <= 0) return;
      const aim = unit([-c, -s, 0]); things.push({ model: b.who, at: add(P(ROAD.radius + 120), [0, 0, 0]), yaw: Math.atan2(-aim[0], -aim[2]), pitch: Math.asin(aim[1]), roll: 0, scale: b.size, state: { k: 0.9 * open } });
      put(fx, 'glow', [P(ROAD.radius), 44, b.hex, 0.3 * open]); const warn = up01(t, b.at - 0.75, 0.3), hot = t - b.at; if (hot < 0 && warn) put(fx, 'line', [P(ROAD.radius + 20), P(-ROAD.radius), 0.9, b.hex, 1.5 * warn]);
      if (hot > 0) { const k = clamp(hot * 8) * (1 - ease((q + 150) / 80)); if (k > 0) { put(fx, 'beam', [P(ROAD.radius + 60), P(-ROAD.radius), 8, b.hex, 1.25 * k]); put(fx, 'glow', [P(-ROAD.radius), 60, b.hex, 1.2 * k]); } } });
    const o = { at: [26 * Math.sin(t), -14 + 8 * Math.sin(t * 1.7), -70], yaw: 0, pitch: 0, roll: 0.3 * Math.cos(t) }; starwake(things, fx, o, { gun: 2 });
    me(things, fx, path, t, 0.6); const p = path(t); return { eye: add(p, [-p[0] * 0.25 + 3, 7 - p[1] * 0.12, 23]), look: [p[0] * 0.35, p[1] * 0.35, -190] };
  },
  stair(t, things, fx) { // it winds round the wall ahead, its guns turned in: a winding stair of light, and you turn with it
    tunnel(things, 0.6 * t); const pace = 260, turn = 1.25, wind = (z, q) => -0.4 + ((pace * q - z) / pace) * turn, near = (q) => wind(0, q), from = 0.4, lead = -130; // the angle of the stair at `z`, at second `q`
    const o = (q) => { const a = wind(lead, q), r = ROAD.radius - 88; return { at: [Math.cos(a) * r, Math.sin(a) * r, lead], yaw: 0, pitch: 0, roll: a - Math.PI / 2 + Math.PI }; };
    starwake(things, fx, o(t), { gun: 3, kick: 1, boost: 1, breath: 1 }); const a = wind(lead, t), g = o(t).at; put(fx, 'glow', [on(o(t), [0, 0, -4]), 7, SUN, 0.9]); put(fx, 'beam', [on(o(t), [0, 0, -4]), [0, 0, lead - 4], 0.6, SUN, 1.1 * clamp(t / 0.3)]);
    const first = Math.min(200, lead + pace * Math.max(0, t - 0.1)), rows = range(46, (i) => { const z = mix(lead, first, i / 45), b = wind(z, t), k = z > -40 ? 1 - 0.75 * clamp((z + 40) / 90) : 1; return [6, 14, 36, 62, 90, 118, 142, 150].map((r, j) => [Math.cos(b) * r, Math.sin(b) * r, z, [0.8, 0.7, 0.62, 0.6, 0.6, 0.66, 0.85, 1.2][j] * k]); });
    if (first > lead + 5) { put(fx, 'fire', { hex: GOLD, k: 0.95, grain: 0.7, rows }); put(fx, 'curtain', { hex: SUN, k: 0.8, rows: rows.map((r) => r.map(([x, y, z, k], j) => [x, y, z, j ? (j === 7 ? 0.9 : 0.2) * k : 0.8 * k])) }); }
    const spin = (q) => near(q) + Math.PI, r = (q) => mix(10, 30, ease(q / 1.6)), path = (q) => [Math.cos(spin(q)) * r(q), Math.sin(spin(q)) * r(q), 0], p = path(t);
    const y = { model: 'your ship', at: p, yaw: -0.16 * -Math.sin(spin(t)), pitch: 0.16 * Math.cos(spin(t)), roll: 0.55 + 0.2 * Math.sin(spin(t)) }; things.push(y); lit(fx, y, COLD, 0.6);
    return { eye: [p[0] * 0.72, p[1] * 0.72 + 6, 25], look: [p[0] * 0.2, p[1] * 0.2, -180] };
  },
  // ---- 3. The end of the road ----
  breath(t, things, fx) { // its shots stop about you and hang; its plates lift; then all of them fly at where you are
    dark(things); const out = 3.55, path = way([[0, [-14, 0, 60]], [2.6, [0, 0, -20]], [3.45, [4, 4, -44]], [3.9, [40, 26, -84]], [4.6, [104, 70, -140]], [6, [180, 100, -230]]]), heart = path(out - 0.02);
    const line = (q) => { const a = -2.3 + q * 1.45; return [Math.cos(a) * 112 + heart[0], 16 + 24 * Math.sin(q * 2.1), Math.sin(a) * 112 - 40]; }, pose = (q) => poseOf(line, q, 260), lift = up01(t, 2.75, 0.7);
    starwake(things, fx, pose(t), { gun: 2, breath: lift, boost: lift, kick: t < 2.7 && (t * 7) % 1 < 0.4 ? 1 : 0 }); bands(fx, (age) => pose(t - age), { life: t + 2, never: true, n: 110, k: 0.75 }); if (lift && t < 4) put(fx, 'glow', [pose(t).at, 30, SUN, 1.6 * lift]);
    for (let i = 0; i < 74; i++) { const q = 0.1 + i * 0.036, age = t - q; if (age < 0) continue; const from = on(pose(q), GUNS[i % 2]), a = hash(i, 3) * TAU, v = hash(i, 5) * 1.7 - 0.85, s = Math.sqrt(1 - v * v), R = 46 + 34 * hash(i, 9), rest = add(add(heart, [Math.cos(a) * s * R, v * R * 0.8, Math.sin(a) * s * R]), [0, 0, 6]), u = 1 - (1 - clamp(age / 0.55)) ** 2.2, go = t - out - 0.02 * hash(i, 1), aim = unit(sub(heart, rest)), far = go > 0 ? 60 * go + 900 * go * go : 0, reach = R + 90 * hash(i, 12); if (far > reach) continue;
      const p = go > 0 ? add(rest, aim, far) : lerp(from, rest, u), was = unit(sub(rest, from)), turned = ease((t - 2.75 - 0.4 * hash(i, 2)) / 0.4), dir = go > 0 ? aim : unit(lerp(was, aim, turned)), hum = 0.8 + 0.2 * Math.sin(t * 9 + i); put(fx, 'bolt', [p, dir, 1.5, (go > 0 ? 18 : mix(20, 6 + 5 * turned, u)), turned > 0.5 ? 0xff8030 : GOLD, 1.7]); put(fx, 'glow', [p, 4.2 * hum, turned > 0.5 ? RUST : GOLD, 0.9]); if (turned > 0.5 && go < 0) put(fx, 'line', [p, add(p, aim, 9), 0.12, RUST, 0.9]); }
    burst(fx, heart, t - out - 0.27, 46, 3, GOLD, 0.8);
    pilot(things, fx, path, t, t > out - 0.1 ? 1.1 : 0.3); const e = ease((t - out) / 0.8); return { ...chase(path, t, { far: mix(44, 50, e), up: mix(15, 17, e), to: lerp(add(heart, [0, 0, -60]), heart, e), w: mix(0.5, 0.85, e) }), fov: 62 };
  },
  stars(t, things, fx) { // bright points where it has been; thin lines from each to the next; then the light runs along them
    dark(things); const laid = 1.7, line = way([[-0.4, [-260, 60, -120]], ...STARS.map((p, i) => [0.1 + i * 0.22, p]), [2.3, [-260, 60, -330]], [3.4, [-60, 150, -420]], [5, [260, 120, -420]]]), pose = (q) => poseOf(line, q, 900), first = 2.35, step = 0.26;
    const path = way([[0, [0, 4, 60]], [2, [4, 6, -30]], [3, [10, 14, -78]], [3.8, [24, 22, -140]], [4.6, [40, 28, -230]], [6, [50, 30, -360]]]);
    starwake(things, fx, pose(t), { gun: 4, boost: 1, breath: 1 }); bands(fx, (age) => pose(t - age), { life: t + 0.4, never: true, n: 120, k: 0.28 });
    const loop = [...STARS, STARS[1]]; STARS.forEach((p, i) => { const age = t - 0.1 - i * 0.22; if (age < 0) return; put(fx, 'glow', [p, 9 + 16 * Math.exp(-age * 5), SUN, 1.5], [p, 3.4, WHITE, 1.8]); for (const d of [[1, 0, 0], [0, 1, 0]]) put(fx, 'beam', [add(p, d, -13), add(p, d, 13), 0.5, SUN, 0.8]); });
    for (let i = 0; i < loop.length - 1; i++) { const a = loop[i], b = loop[i + 1], drawn = up01(t, laid - 0.3 + i * 0.05, 0.25), u = up01(t, first + i * step, step), dying = 1 - ease((t - 4.75) / 0.5); if (drawn && u < 1) put(fx, 'line', [a, lerp(a, b, drawn), 0.35, SUN, 0.9 * dying]); if (u > 0) { const k = dying * (0.85 + 0.9 * Math.exp(-Math.max(0, t - first - (i + 1) * step) * 5)); put(fx, 'beam', [a, lerp(a, b, u), 1.5, GOLD, 1.3 * k]); if (u < 1) put(fx, 'glow', [lerp(a, b, u), 20, WHITE, 1.5]); else put(fx, 'glow', [b, 17, SUN, 1.2 * k]); } }
    pilot(things, fx, path, t, 0.6); return chase(path, t, { far: 40, up: 9, to: [0, 10, -260], w: 0.75 });
  },
  you(t, things, fx) { // a ship of blue light flies what you flew ten seconds ago, and fires where you fired
    dark(things); const ring = (a, r = 66) => [Math.cos(a) * r, 12 * Math.sin(a * 1.5), Math.sin(a) * r - 60], w = 0.62, off = 2.35, past = (q) => ring(0.9 - w * (q + 3.4) + 1.35), pastPose = (q) => ({ model: 'your ship', ...poseOf(past, q, 160) });
    const target = (q) => ring(0.9 - w * (q + 3.4) + 0.05, 84), line = (q) => ring(0.9 - w * (q + 0) - 1.25, 76 + 5 * Math.sin(q)), pose = (q) => poseOf(line, q);
    const circle = (q) => ring(0.9 - w * q + 0.3, 66), path = (q) => { const u = clamp(q - off, 0, 9), a = circle(Math.min(q, off)), d = unit(sub(circle(off + 0.05), circle(off - 0.05))); return u ? add(add(a, d, 70 * u), [0.35, 0.85, 0.1], 46 * u * u) : a; };
    starwake(things, fx, pose(t), { gun: 4, tornL: 6, tornR: 6 }); bands(fx, (age) => pose(t - age), { life: 7, never: true, n: 110, k: 0.5 });
    put(fx, 'curtain', { hex: BLUE, k: 1.1, rows: range(70, (i) => { const q = -1.4 + (i / 69) * 6.6, p = past(q), k = 0.55; return [-1, 0, 1].map((e) => [p[0], p[1] + e * 1.1, p[2], e ? 0 : k]); }) });
    const g = up01(t, 0.35, 0.5); ghost(things, fx, pastPose(t), 'you of light', 2.4 * g, BLUE); for (const age of [0.12, 0.24, 0.36]) if (g > 0.5) things.push({ model: 'you of light', ...pastPose(t - age), model2: 0, state: { k: 0.7 - age } });
    const aim = (q) => { const o = pastPose(q); return add(o.at, unit(sub(target(q), o.at)), 400); }; const o = pastPose(t); if (g) put(fx, 'line', [o.at, add(o.at, unit(sub(target(t), o.at)), 260), 0.3, BLUE, 0.9 * g]);
    fire(fx, pastPose, t, { t0: 1, n: 20, gap: 0.15, speed: 420, wide: 1.1, long: 16, hex: 0x8fd0ff, at: aim, guns: [[-1.6, 0, -4], [1.6, 0, -4]], reach: 420 });
    const mineAt = pilot(things, fx, path, t, t > off ? 1 : 0.5); if (t < off) mine(fx, mineAt, pose(t).at, t, 0.3, 14);
    const p = path(t); return { eye: add(p, [14, 40, 50]), look: lerp(p, [0, 0, -60], 0.5) };
  },
  pass(t, things, fx) { // all its plates open for good: head on, three times, faster each time; and then it stops
    dark(things); const goes = [[0.8, 1.0, [-14, 9], 0.2], [2.2, 0.75, [16, 4], -0.3], [3.3, 0.55, [0, 8], 0]], path = way([[0, [0, 0, 60]], [1.3, [0, 0, 20]], [1.75, [34, 12, 6]], [2.4, [30, 6, -12]], [2.8, [-10, -14, -26]], [3.25, [-16, -8, -40]], [3.6, [-8, 30, -52]], [4.4, [0, 20, -80]], [6, [0, 14, -112]]]);
    let shake = 0; goes.forEach(([from, long, [x, y], bend], i) => { const you = path(from + long * 0.85), at = (q) => { const u = (q - from) / long, d = u < 0 ? 170 + 40 * u : 170 * (1 - u / 0.85); return add([you[0] + (x + bend * 200) * clamp(d / 170, 0, 1), you[1] + y * clamp(d / 170, 0, 1), you[2]], [0, 0, -1], d); }, pose = (q) => ({ at: at(q), yaw: Math.PI, pitch: -0.45 * clamp(1 - (q - from) / long), roll: 1.5 * bend }), age = t - from; if (age < -0.55 || age > long * 1.5) { if (age > 0) bands(fx, (a) => pose(from + long * 1.4 * (1 - a / 6)), { never: true, k: 0.6, n: 20 }); return; }
      const g = up01(age, -0.55, 0.5); starwake(things, fx, pose(t), { gun: 1, tornL: 6, tornR: 6, boost: 1, breath: 1, burn: 1 + g }); put(fx, 'glow', [on(pose(t), [0, 0, 6]), 12 + 5 * g, SUN, 0.8 * g]); if (age > 0) bands(fx, (a) => pose(Math.max(from, t - a)), { life: 6, never: true, k: 1.5, n: 40 }); shake += Math.exp(-((age - long * 0.85) ** 2) * 60) * (1.5 + i); });
    if (t > 4.2) { const u = 1 - (1 - clamp((t - 4.2) / 1.3)) ** 2, o = { at: [mix(40, 9, u), mix(40, 21, u), mix(-190, -126, u)], yaw: Math.PI + 0.5 - 0.3 * u, pitch: 0.04, roll: 0.25 * (1 - u) }, left = 6 * (1 - clamp((t - 4.6) / 1)); starwake(things, fx, o, { gun: 1, tornL: left, tornR: left, burn: 0.9 * (1 - clamp((t - 4.3) / 0.7)) * (Math.sin(t * 40) > -0.2 ? 1 : 0.2), speed: 0.1 }); }
    pilot(things, fx, path, t, 0.7); return chase(path, t, { far: 24, up: 8, to: [0, 0, -700], w: 1, shake: shake });
  },
};
