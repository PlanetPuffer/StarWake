// Round 3's breath at the end of the road, drawn: a shell that breathes, in, out, in, and then goes.
import { chase, pilot, way } from '../starwake-boss/attackscenes.js';
import { clamp, ease, hash, mix } from '../starwake-boss/blocks.js';
import { add, burst, lerp, put, sub, unit } from '../starwake-boss/fx.js';
import { EMBER, dark, seams, toward } from '../starwake-duel/endscenes.js';
import { starwake, up01 } from '../starwake-duel/scenes.js';

const GO = 4.05, YOU = way([[0, [0, -2, 10]], [1.2, [5, 0, -8]], [2.4, [-4, 2, -22]], [3.5, [0, 0, -34]], [3.85, [6, 0, -44]], [4.25, [36, 10, -66]], [4.8, [74, 22, -110]], [6, [150, 40, -210]], [7, [220, 50, -290]]]), HEART = YOU(GO - 0.15);
/** How far off the shell hangs: in, out, in. */
const RADII = [[0, 88], [1.3, 88], [2.0, 44], [2.75, 88], [3.5, 38], [9, 38]], reach = (t) => { const i = Math.max(0, RADII.findLastIndex(([s], j) => s <= t && j < RADII.length - 1)), [a, p] = RADII[i], [b, q] = RADII[i + 1]; return mix(p, q, ease((t - a) / (b - a))); };
const FREE = Array.from({ length: 22 }, (_, i) => unit(sub(YOU(GO + 0.05 + i * 0.05), HEART)));

export const DARK = {
  breathes(t, things, fx) {
    dark(things); const lift = up01(t, GO - 0.8, 0.7), line = (q) => { const a = 0.75 - 0.42 * q; return [HEART[0] + Math.sin(a) * 74, HEART[1] + 30 + 8 * Math.sin(q * 1.7), HEART[2] - 96 - 14 * Math.cos(a)]; }, o = toward(line(t), YOU(t), 0.35, 0.35 * Math.sin(t * 2)); starwake(things, fx, o, { gun: 2, breath: lift, boost: lift }); seams(fx, o, lift);
    const heart = lerp(YOU(t), HEART, ease((t - 2.8) / 0.7)), view = { ...chase(YOU, t, { far: 32, up: 9, to: add(HEART, [0, 14, -100]), w: t < GO ? 0.9 : mix(0.9, 0.55, ease(t - GO)) }), fov: 66 }, inward = t > 1.3 && t < 2.0 || t > 2.75 && t < GO;
    for (let i = 0; i < 74; i++) {
      const v = 1 - (2 * (i + 0.5)) / 74, a = i * 2.39996 + 1, s = Math.sqrt(1 - v * v), d = unit([Math.cos(a) * s, v * 0.85, Math.sin(a) * s]), born = 0.05 + (0.9 * i) / 74, age = t - born; if (age < 0 || FREE.some((f) => f[0] * d[0] + f[1] * d[1] + f[2] * d[2] > 0.9)) continue; // (none on your way out)
      const R = reach(t) * (0.94 + 0.12 * hash(i, 3)), go = t - GO - 0.02 * hash(i, 1), far = go > 0 ? 80 * go + 460 * go * go : 0; if (far > R + 22) continue;
      const aim = d.map((x) => -x), p = add(add(heart, d, R + 14 * (1 - clamp(age / 0.4)) ** 2), aim, far), k = 0.9 + 0.7 * Math.max(lift, inward ? 0.5 : 0); if (Math.hypot(...sub(p, view.eye)) < 20) continue;
      put(fx, 'bolt', [p, aim, 1.2, go > 0 ? 17 : 8, EMBER, k]); put(fx, 'glow', [p, 2.4, EMBER, 0.32 * k]); if (go < 0 && (inward || lift > 0)) put(fx, 'line', [p, add(p, aim, 9 + 12 * lift), 0.15, EMBER, 0.9]);
    }
    burst(fx, HEART, t - GO - 0.27, 18, 5, EMBER, 0.5); pilot(things, fx, YOU, t, t > GO - 0.35 ? 1.1 : 0.4); return view;
  },
};
