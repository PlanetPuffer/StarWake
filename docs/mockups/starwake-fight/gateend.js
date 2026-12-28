// The Gate's end, drawn from your seat: the bare heart lunges once more, breaks, and hangs still, with one light left in it.
import { chase, pilot, way } from '../starwake-boss/attackscenes.js';
import { TAU, clamp, ease, hash } from '../starwake-boss/blocks.js';
import { RUST, WARM, add, burst, lerp, put } from '../starwake-boss/fx.js';
import { heading, heart, mine } from '../starwake-boss/scenes.js';
import { litter, piece } from '../starwake-duel/scenes.js';

const LINE = way([[0, [420, 160, -1500]], [1.2, [210, 60, -1240]], [2.2, [-120, 30, -900]], [3, [-190, 40, -860]], [4.5, [-215, 44, -850]], [9, [-230, 48, -845]]]), YOU = way([[0, [80, -60, 420]], [1.6, [70, -20, 250]], [2.8, [30, 6, 120]], [4.4, [-10, 14, 20]], [8.5, [-60, 18, -110]]]), BROKEN = 2.5;
export const GATE_END = {
  last(t, things, fx) {
    const at = LINE(t), age = t - BROKEN, dead = ease(age / 2.2), calm = ease((t - 6) / 1.4); piece(things, fx, 1, [-820, 260, -1500], [0.5, 1, 0.2], [0.8, -0.4, 0.4], t); piece(things, fx, 0, [900, -380, -1500], [1, 0.35, 0.3], [0.2, 1, 0.2], t); piece(things, fx, 2, [760, 520, -1700], [0.6, 0.8, 0.1], [0.5, -1, 0.2], t); litter(fx, [0, 20, -500], t, 170, 1200);
    heart(things, fx, { at, ...heading([-0.15, -0.02, 1]), roll: 0.25 * dead }, { grown: 1 - 0.6 * dead, spin: 2.2 * Math.min(t, BROKEN) + 0.5 * (1 - Math.exp(-Math.max(0, age))) }, { t, burn: age < 0 ? 1.2 : 1.2 * clamp(1 - age * 1.6), light: age < 0 ? 1.2 : 1.2 - 0.95 * dead + 0.75 * calm * (0.7 + 0.3 * Math.sin((t - 6) * 2.6)) });
    for (let i = 0; i < 16; i++) { const a = hash(i, 2) * TAU, r = 90 + 300 * hash(i, 3); burst(fx, add(at, [Math.cos(a) * r, Math.sin(a) * r, 160]), age - 0.17 * i + 0.1, i === 8 ? 620 : 210 + 160 * hash(i, 4), i, i % 3 ? RUST : WARM, i === 8 ? 1.6 : 1.1); }
    const me = pilot(things, fx, YOU, t, t < 3 ? 1 : 0.6); if (t < 3.2) mine(fx, me, at, t, 0.2, 18); if (t < 2.6) for (let i = 0; i < 9; i++) burst(fx, add(at, [260 * (hash(i, 7) - 0.5), 260 * (hash(i, 8) - 0.5), 190]), t - 1.1 - i * 0.16, 70, i, RUST, 0.6);
    put(fx, 'glow', [at, 60, 0xffffff, 0.8 * calm]); return chase(YOU, t, { far: 46, up: 12, to: lerp(at, [0, 0, -900], 0.15), w: 0.85, shake: 4 * Math.exp(-((t - BROKEN - 1.3) ** 2) * 5) });
  },
};
