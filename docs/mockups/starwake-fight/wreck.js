// The duel's first minute, drawn from your seat: the small ship tears out of the heart, comes at you, is hurt and closes its
// wound, and blinks aside from your guns; and its flares, laid over a scene there is (docs/superpowers/specs/2026-12-27-starwake-boss-design.md).
import { chase, pilot, way } from '../starwake-boss/attackscenes.js';
import { TAU, clamp, ease, hash, mix } from '../starwake-boss/blocks.js';
import { RUST, WARM, add, burst, lerp, put, sub, unit } from '../starwake-boss/fx.js';
import { heart, on } from '../starwake-boss/scenes.js';
import { toward } from '../starwake-duel/endscenes.js';
import { GOLD } from '../starwake-duel/models.js';
import { SUN, WHITE, fire, ghost, litter, piece, poseOf, starwake, up01 } from '../starwake-duel/scenes.js';

const HEART = [-60, 40, -900], BLINK = 11, RED = 0xff3a22;
const YOU = way([[0, [40, -6, 370]], [2, [26, -4, 235]], [3.6, [6, 0, 130]], [5, [-20, 4, 34]], [6, [-40, 8, -40]], [7.5, [-34, 14, -160]], [9, [24, 18, -262]], [10.5, [110, 14, -322]], [12, [196, 20, -362]], [13.5, [280, 30, -400]], [15, [350, 40, -470]]]);
const LINE = way([[1, HEART], [1.9, [-200, 120, -470]], [2.7, [-120, 60, -90]], [3.4, [6, 26, 20]], [4, [84, 24, -40]], [4.5, [84, 26, -120]], [5, [40, 20, -128]], [5.6, [-28, 18, -132]], [6.4, [-110, 34, -190]], [7.4, [-120, 50, -300]], [8.5, [-40, 54, -372]], [9.6, [84, 46, -410]], [10.6, [190, 38, -430]], [11.6, [290, 40, -450]]]);
const AFTER = way([[10.6, [230, 62, -250]], [11, [252, 56, -282]], [11.8, [288, 42, -330]], [12.6, [330, 40, -420]], [13.6, [340, 60, -540]], [15, [300, 90, -680]]]);
/** Your guns at the place it is about to be. */
const shot = (fx, t, t0, n) => fire(fx, (q) => poseOf(YOU, q), t, { t0, n, gap: 0.11, speed: 420, wide: 0.7, long: 13, hex: 0xb8ffb0, at: (q) => LINE(q + 0.32), guns: [[-1.6, 0, -4], [1.6, 0, -4]], reach: 330, flash: 0, k: 0.9 });

export const WRECK = {
  /** Fourteen seconds of it, unbroken. */
  free(t, things, fx) {
    const dead = ease((t - 1.6) / 3); heart(things, fx, { at: HEART, yaw: Math.PI + 0.35, pitch: 0.05 }, { grown: 1 - 0.6 * ease(t - 0.6), spin: 0.2 * Math.min(t, 4) }, { t, burn: 0, light: mix(1.4, 0.22, dead) });
    for (let i = 0; i < 11; i++) { const a = (i / 9) * TAU * 2.2; burst(fx, add(HEART, [Math.cos(a) * 330, Math.sin(a) * 330, 60]), t - 0.05 - i * 0.16, 250, i, i % 3 ? RUST : WARM, 1.3); }
    piece(things, fx, 1, [-620, 170, -640], [0.5, 1, 0.2], [0.8, -0.4, 0.4], t); piece(things, fx, 0, [470, -330, -900], [1, 0.35, 0.3], [0.2, 1, 0.2], t); piece(things, fx, 2, [640, 330, -760], [0.6, 0.8, 0.1], [0.5, -1, 0.2], t); litter(fx, [60, 20, -300], t, 170, 1000);
    const blinked = t >= BLINK, line = blinked ? AFTER : LINE, aims = ease((t - 4.2) / 0.3) * (1 - ease((t - 5.3) / 0.35)) + (blinked ? 1 - ease((t - 12.2) / 0.4) : 0), free = poseOf(line, Math.max(t, 1.02)), to = toward(free.at, YOU(t), 0.1), o = { ...free, yaw: free.yaw + Math.atan2(Math.sin(to.yaw - free.yaw), Math.cos(to.yaw - free.yaw)) * aims, pitch: mix(free.pitch, to.pitch, aims), roll: free.roll * (1 - 0.6 * aims) };
    const torn = 3.4 * ease((t - 6.3) / 0.35) * (1 - ease((t - 7.8) / 1.9)); // hurt; and, left alone, shut again
    if (t > 1) starwake(things, fx, o, { gun: 0, boost: t < 3 ? 1 : 0.35, breath: t < 3 ? 1 : 0.3, tornR: torn, tornL: torn * 0.7 });
    if (torn > 0.05) for (const s of [-1, 1]) for (const x of [2.6, 4.8]) put(fx, 'glow', [on(o, [s * x, 0.9, 1.4]), 3.4, RED, 0.5 * clamp(torn)]); const mends = up01(t, 7.8, 0.3) * (1 - ease((t - 9.6) / 0.3));
    if (mends) for (let i = 0; i < 34; i++) { const u = (hash(i, 3) + t * 0.9) % 1, a = hash(i, 5) * TAU; put(fx, 'ember', [on(o, [Math.cos(a) * 11 * (1 - u), 1 + 5 * (1 - u) * hash(i, 7), 1 + Math.sin(a) * 8 * (1 - u)]), 0.34, GOLD, 2.4 * mends * u]); }
    const aim = (q) => add(YOU(q + 0.25), [0, 0, 0]); fire(fx, (q) => toward(LINE(q), YOU(q)), t, { t0: 4.45, n: 3, gap: 0.36, speed: 620, wide: 1.1, long: 46, hex: SUN, at: aim, reach: 170 });
    if (t > 4.1 && t < 5.3) put(fx, 'line', [on(o, [0, 0, -6]), lerp(o.at, aim(t), 0.96), 0.14, SUN, 0.8]);
    shot(fx, t, 10.4, 7); fire(fx, (q) => toward(AFTER(q), YOU(q)), t, { t0: BLINK + 0.32, n: 4, gap: 0.3, speed: 520, wide: 1.1, long: 40, hex: SUN, at: (q) => add(YOU(q + 0.2), [6, 3, -8]), reach: 200 });
    // The blink: its light left where it was, and a flash where it now is.
    const age = t - BLINK; if (age > 0 && age < 0.7) { const k = 1 - age / 0.7, p = poseOf(LINE, BLINK); ghost(things, fx, p, 'starwake of light', 1.3 * k, WHITE); for (const [at, r] of [[p.at, 14], [AFTER(BLINK), 11]]) { put(fx, 'glow', [at, r * (0.6 + age), WHITE, 0.9 * k * k]); put(fx, 'curtain', { hex: 0xfff0d8, k: 1.2 * k, rows: [-1, 0, 1].map((e) => Array.from({ length: 41 }, (_, i) => { const a = (i / 40) * TAU, q = 6 + 44 * age + e * 0.8; return [at[0] + Math.cos(a) * q, at[1] + Math.sin(a) * q * 0.5, at[2] + Math.sin(a) * q, e ? 0 : 1]; })) }); } }
    pilot(things, fx, YOU, t, 0.8); const target = t < 1.4 ? HEART : lerp(HEART, o.at, ease((t - 1.4) / 0.9)); return chase(YOU, t, { far: 27, up: 7.5, to: blinked ? lerp(LINE(t), o.at, ease((t - BLINK) / 0.5)) : target, w: 0.82, lean: 0.25, shake: 2 * Math.exp(-((t - 1.1) ** 2) * 3) });
  },
};
/** Two of your seekers at the ship `it(q)` from `me(q)`, let go at `t0`; at `drops` it lets flares fall, and they go for those. */
export function flares(fx, t, me, it, t0, drops) {
  const ends = drops + 0.75, down = drops + 0.35, lamp = (i, q) => { const o = it(drops + 0.035 * i), age = q - drops - 0.035 * i; return add(o.at, [16 * (hash(i, 1) - 0.5) * age, -9 * age - 7 * age * age + 6 * (hash(i, 2) - 0.3) * age, 16 * (hash(i, 3) - 0.5) * age]); };
  for (let i = 0; i < 9; i++) { const age = t - drops - 0.035 * i; if (age < 0 || age > 1.7) continue; const k = 1 - age / 1.7, p = lamp(i, t); put(fx, 'glow', [p, 3.4, 0xfff0c8, 1.5 * k], [p, 9, RUST, 0.35 * k]); for (let j = 1; j < 6; j++) put(fx, 'smoke', [lamp(i, Math.max(drops + 0.035 * i, t - 0.07 * j)), 0.7 + 0.35 * j, 0xb8a898, 0.26 * k * (1 - j / 6), i + j]); }
  for (const s of [-1, 1]) {
    const from = on(me(t0), [s * 2, -0.4, -2]), way_ = (q) => { const u = clamp((q - t0) / (ends - t0)), aim = lerp(it(Math.min(q, down)).at, lamp(4 + s, Math.max(q, drops + 0.2)), ease((q - down + 0.15) / 0.3)); return add(lerp(from, aim, u ** 1.35), [s * 13 * Math.sin(Math.PI * u), 7 * Math.sin(Math.PI * u), 0]); };
    if (t > t0 && t < ends) { const p = way_(t), d = unit(sub(way_(t + 0.02), way_(t - 0.02))); put(fx, 'bolt', [p, d, 0.5, 3.4, 0xe8f4e0, 1.3]); put(fx, 'flame', [add(p, d, -1.6), d.map((v) => -v), 0.45, 6, 0xb8ffb0, 1.1]); for (let j = 1; j < 26; j++) { const q = t - 0.022 * j; if (q > t0) put(fx, 'smoke', [way_(q), 0.35 + 0.035 * j, 0xc8ccd0, 0.34 * (1 - j / 26), j]); } }
    burst(fx, way_(ends), t - ends, 13, 4 + s, RUST, 0.7);
  }
}
