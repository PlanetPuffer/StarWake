// What is new in the rounds of the end of the road, each attack a scene (as endscenes.js: what stands where at second `t`;
// you fly toward -z). Its trail is gold, its hung shots red, its stars pale until they do their work, you again violet.
import { chase, flown, pilot, way } from '../starwake-boss/attackscenes.js';
import { TAU, clamp, ease, hash, mix } from '../starwake-boss/blocks.js';
import { COLD, add, burst, lerp, put, sub, unit } from '../starwake-boss/fx.js';
import { lit, mine, on } from '../starwake-boss/scenes.js';
import { EMBER, END, dark, seams, toward, trail } from './endscenes.js';
import { GOLD, STOLEN } from './models.js';
import { SUN, WHITE, fire, ghost, poseOf, range, starwake, up01 } from './scenes.js';

const PALE = 0xfff0d8, HOT = 0xff8a30, dist = (a, b) => Math.hypot(...sub(a, b));
/** A ring of light in the plane across z at `p`, `r` wide. */
const hoop = (fx, p, r, hex, k, wide = 0.7) => put(fx, 'curtain', { hex, k, rows: [-1, 0, 1].map((e) => range(41, (i) => { const a = (i / 40) * TAU, q = r + e * wide; return [p[0] + Math.cos(a) * q, p[1] + Math.sin(a) * q, p[2], e ? 0 : 1]; })) });
/** `to` thrown off from `from`, seen as a line of dashes `drawn` of the way. */
const dashes = (fx, a, b, drawn, k = 1.2, hex = PALE) => { const n = Math.max(2, Math.round(dist(a, b) / 9)); for (let j = 0; j < n; j++) if ((j + 0.55) / n <= drawn) put(fx, 'line', [lerp(a, b, j / n), lerp(a, b, (j + 0.55) / n), 0.32, hex, k]); };

// ---- Held breath ----
/** One shell of its darts about `heart`, laid from `from` over `over` seconds, that flies at `at` at second `out`; none hang on `free`, your way. */
function shell(fx, t, { heart, at, R, n, from, over, out, salt, free, eye }) {
  for (let i = 0; i < n; i++) {
    const v = 1 - (2 * (i + 0.5)) / n, a = i * 2.39996 + salt, s = Math.sqrt(1 - v * v), rest = add(heart, [Math.cos(a) * s, v * 0.8, Math.sin(a) * s], R * (0.94 + 0.12 * hash(i, salt))), age = t - from - (over * i) / n; if (age < 0 || free.some((p) => dist(p, rest) < 24)) continue;
    const aim = unit(sub(at, rest)), go = t - out - 0.02 * hash(i, 1), far = go > 0 ? 70 * go + 420 * go * go : 0; if (far > dist(at, rest) + 25) continue;
    const turned = ease((t - out + 0.8 + 0.2 * hash(i, 2)) / 0.35), away = unit(sub(rest, heart)), p = add(rest, aim, far - 10 * (1 - clamp(age / 0.4)) ** 2); if (dist(p, eye) < 26) continue; // (none in the lens)
    const nose = unit(lerp(away, aim, go > 0 ? 1 : turned));
    put(fx, 'bolt', [p, nose, 1.15, go > 0 ? 16 : 7.5, EMBER, 1 + 0.5 * turned], ...(age < 0.25 ? [[p, away, 0.9, 26 * (1 - age * 4) + 4, EMBER, 1]] : [])); put(fx, 'glow', [p, 2.2 + turned, EMBER, 0.3 + 0.35 * turned]);
    if (turned > 0.4 && go < 0) put(fx, 'line', [p, add(p, aim, 22), 0.16, EMBER, 1.2 * turned]);
  }
}
const FLED = way([[0, [0, -2, 6]], [2.2, [0, 0, -14]], [2.65, [3, 1, -20]], [3.1, [28, 12, -34]], [3.7, [56, 24, -56]], [4.25, [70, 26, -80]], [4.6, [58, 50, -96]], [5.2, [22, 92, -112]], [6.2, [-10, 140, -150]]]), BLOWS = [2.75, 4.35], HEARTS = BLOWS.map((b) => FLED(b - 0.12)), FREE = range(26, (i) => FLED(1.4 + i * 0.18));

// ---- The constellation ----
const FIGURE = [[-125, 40, -170], [-45, 92, -230], [60, 52, -180], [140, 88, -250], [118, -38, -200], [28, -62, -150], [-62, -70, -210], [-150, -34, -250]], SIDES = FIGURE.length, laidAt = (i) => 0.1 + i * 0.16;
const layer = way([[-0.4, [-260, 60, -120]], ...FIGURE.map((p, i) => [laidAt(i), p]), [1.8, [-250, 70, -330]], [2.8, [-60, 170, -420]], [4.4, [260, 130, -420]], [6, [420, 60, -300]]]);
/** It lays the figure, and flies on. */
const lays = (things, fx, t) => { const pose = (q) => poseOf(layer, q, 900); starwake(things, fx, pose(t), { gun: 4, boost: 1, breath: 1 }); trail(fx, pose, t, -0.4, { k: 0.22, n: 120 }); };
const lines = (fx, t, from, gone = () => false) => FIGURE.forEach((p, i) => { if (!gone(i)) dashes(fx, p, FIGURE[(i + 1) % SIDES], up01(t, from + i * 0.04, 0.2)); });
const flashIn = (fx, p, age) => { if (age < 0.6) put(fx, 'glow', [p, 9 + 26 * Math.exp(-age * 5), PALE, 1.2]); };

// ---- The window ----
const EYE = [0, 14, -250], WIDE = 94, ROUND = 10, spin = (t) => 0.5 * t;
/** Its stars laid as a wheel that turns, each with its arc behind it; the lines close, and the wheel is a window on `hex`. Returns how far open. */
function wheel(things, fx, t, hex) {
  const rim = (a, r = WIDE) => [EYE[0] + Math.cos(a) * r, EYE[1] + Math.sin(a) * r, EYE[2]], at = (i) => (i / ROUND) * TAU + spin(t), open = ease((t - 1.75) / 0.5);
  for (let i = 0; i < ROUND; i++) { const age = t - 0.05 - i * 0.12; if (age < 0) continue; const p = rim(at(i)); flashIn(fx, p, age); put(fx, 'glow', [p, 10, PALE, 1.2], [p, 4, WHITE, 1.9]); put(fx, 'curtain', { hex: PALE, k: 1.3, rows: [-1, 0, 1].map((e) => range(14, (j) => [...rim(at(i) - (j / 13) * 0.42, WIDE + e * 3 * (1 - j / 13)), e ? 0 : 1 - j / 13])) }); if (t > 1.25) dashes(fx, p, rim(at(i + 1)), up01(t, 1.25, 0.35)); }
  const o = (q) => { const a = 0.6 + q * 5.2; return { at: rim(a, WIDE + 60 * ease((q - 1.25) / 0.8)), yaw: 0, pitch: 0, roll: a + Math.PI }; }; if (t < 2.4) { const p = o(t); p.at[2] -= 200 * ease((t - 1.4) / 1); starwake(things, fx, p, { gun: 4, boost: 1, breath: 1 }); }
  if (open > 0) { things.push({ model: 'window', at: [0, 0, 0], state: { c: EYE, r: WIDE * open, hex } }); hoop(fx, EYE, WIDE * open, PALE, 1.1, 1.6); hoop(fx, EYE, WIDE * open + 3, hex, 0.5, 9); }
  return open;
}

// ---- You, again ----
const CIRCUIT = way([[-2, [0, 0, 330]], [-1, [-10, 0, 220]], [0, [0, 0, 110]], [1, [22, 4, 0]], [1.7, [20, 6, -74]], [2, [-8, 14, -98]], [2.5, [-70, 22, -120]], [3.2, [-150, 20, -170]], [3.6, [-196, 16, -210]], [3.85, [-206, -4, -242]], [4.3, [-180, -44, -300]], [5, [-120, -56, -390]], [5.7, [-60, -40, -470]], [6.5, [0, -20, -560]]]);
/** Its three goes at you: from when, until you break, and how far behind it starts. */
const GOES = [[0.15, 1.72, 1.3], [2.0, 3.62, 1.0], [4.1, 5.9, 0.8]];
/** The violet you on your own way behind you, closing; as you break it is too quick to follow, and flies wide. */
function chased(things, fx, t) {
  const [since, lag] = [0, 1, 2].map((i) => [t - GOES[i][0], t < GOES[i][1] ? mix(GOES[i][2], 0.2, ease((t - GOES[i][0]) / (GOES[i][1] - GOES[i][0]))) : 9]).findLast(([q], i) => q >= 0 && t < GOES[i][1] + 0.1) ?? [0, 9];
  for (const [hex, from, to] of [[COLD, 0.06, Math.min(lag, 1.9)], [STOLEN, Math.min(lag, 1.9), 1.9]]) if (to - from > 0.02 && since >= 0) put(fx, 'curtain', { hex, k: 0.9, rows: range(50, (i) => { const p = CIRCUIT(t - mix(from, to, i / 49)); return [-1, 0, 1].map((e) => [p[0], p[1] + e * 1.3, p[2], e ? 0 : 1 - mix(from, to, i / 49) / 2.1]); }) }); // your trail, still yours as far as it has come
  GOES.forEach(([from, until, behind], i) => {
    if (t < from || t > until + 0.75) return; const at = (q) => (q < until ? CIRCUIT(q - mix(behind, 0.2, ease((q - from) / (until - from)))) : add(CIRCUIT(until - 0.2), sub(CIRCUIT(until - 0.2), CIRCUIT(until - 0.3)), (q - until) * 12)), k = 1.9 * ease((t - from) / 0.25) * (1 - ease((t - until - 0.35) / 0.4)), o = poseOf(at, t, 200);
    ghost(things, fx, o, 'you of light', k, STOLEN); put(fx, 'glow', [o.at, 9 + 2 * i, STOLEN, 0.3 * k]); put(fx, 'flame', [on(o, [0, 0, 5]), unit(sub(at(t - 0.05), at(t))), 1.2, 20 + 8 * i, STOLEN, 0.5 * k]);
  });
}
/** You made real, on `o`: solid, violet from nose to tail, and so is its fire. */
const twin = (things, fx, o, k = 1) => { things.push({ model: 'you made real', ...o }); lit(fx, o, STOLEN, k); put(fx, 'glow', [o.at, 7, STOLEN, 0.14]); };
const PAIR = { violet: way([[-1, [-70, 26, -130]], [0, [-36, 15, -72]], [1, [-22, 7, -60]], [2, [-13, 8, -62]], [3, [4, 14, -70]], [4, [20, 20, -90]]]), gold: way([[-1, [96, 24, -160]], [0, [52, 20, -98]], [1, [31, 13, -80]], [2, [24, 9, -76]], [2.6, [17, 7, -76]], [4, [8, 4, -78]], [6, [2, 3, -82]]]), you: way([[0, [0, -6, 0]], [1, [6, -5, -8]], [2, [-4, -6, -18]], [3, [2, -5, -30]], [6, [0, -4, -44]]]) };

export const ROUNDS = {
  breath(t, things, fx, aside = false) { // two shells about you: the near one flies at where you were; you are hardly out when the far one comes
    dark(things); const lift = Math.max(up01(t, BLOWS[0] - 0.8, 0.7) * (t < BLOWS[0] + 0.2), up01(t, BLOWS[1] - 0.8, 0.7)), pose = (q) => { const a = 0.7 - 0.55 * Math.min(q, 2) - 0.12 * Math.max(0, q - 2), h = lerp(HEARTS[0], HEARTS[1], ease((q - 3) / 1.2)); return toward([h[0] + Math.sin(a) * 40, h[1] + 34, h[2] - 105 - 10 * Math.cos(a)], FLED(q), 0.35, 0.2 * Math.sin(q * 2)); };
    starwake(things, fx, pose(t), { gun: 2, breath: lift, boost: lift }); seams(fx, pose(t), lift);
    const view = aside ? { eye: [-120, 64, 128], look: [28, 16, -40] } : { ...chase(FLED, t, { far: 32, up: 9, to: add(lerp(HEARTS[0], HEARTS[1], ease((t - 3) / 1)), [0, 12, -100]), w: 0.75 }), fov: 66 };
    HEARTS.forEach((h, i) => { shell(fx, t, { heart: HEARTS[0], at: h, R: [44, 92][i], n: [30, 64][i], from: 0.1 + 0.75 * i, over: 0.8, out: BLOWS[i], salt: 2 + i, free: FREE, eye: view.eye }); burst(fx, h, t - BLOWS[i] - [0.22, 0.32][i], 18, 3 + i, EMBER, 0.5); });
    pilot(things, fx, FLED, t, t > BLOWS[0] - 0.2 ? 1.1 : 0.3); return view;
  },
  breathAside(t, things, fx) { return ROUNDS.breath(t, things, fx, true); },
  bursts(t, things, fx, aside = false) { // A: round stars that swell and sink; joined, each bursts in its turn, as it was laid
    dark(things); lays(things, fx, t); const first = 2.35, step = 0.34, when = (i) => first + i * step; lines(fx, t, 1.4, (i) => t > when(i));
    FIGURE.forEach((p, i) => { const age = t - laidAt(i), due = t - when(i); if (age < 0) return; flashIn(fx, p, age); if (due > 0) { burst(fx, p, due, 44, i, HOT, 0.85); if (due < 0.5) hoop(fx, p, 46 * ease(due / 0.18), 0xffc080, 1.6 * (1 - due / 0.5), 3); return; }
      const soon = ease(1 + due / 0.6), beat = 0.5 + 0.5 * Math.sin(age * 7), r = mix(8 + 7 * beat, 30, soon), hex = soon > 0.05 ? HOT : PALE; put(fx, 'glow', [p, r * 1.5, hex, 0.7 + 0.8 * soon], [p, 5 + 6 * soon, WHITE, 1.5]); hoop(fx, p, r, hex, 1.3); hoop(fx, p, 46, hex, 0.35, 0.5); });
    const path = way([[0, [0, 4, 40]], [1.6, [-4, 6, -20]], [2.5, [-34, 18, -70]], [3.1, [-92, 34, -130]], [3.6, [-140, 44, -190]], [4.4, [-196, 56, -290]], [5.4, [-260, 70, -420]]]); pilot(things, fx, path, t, t > 2 ? 0.9 : 0.5);
    if (aside) { put(fx, 'glow', [path(t), 6, COLD, 0.6]); return { eye: [-250, 90, -440], look: lerp([-40, 20, -180], path(t), 0.3) }; }
    return chase(path, t, { far: 34, up: 8, to: lerp([4, 14, -260], [-90, 50, -260], ease((t - 2.2) / 1)), w: 0.85, shake: 2 * Math.exp(-((t - 2.6) ** 2) * 20) });
  },
  burstsAside(t, things, fx) { return ROUNDS.bursts(t, things, fx, true); },
  charges(t, things, fx, aside = false) { // B: three-pointed stars that point at you, and spin, and strain; joined, each tears loose and comes
    dark(things); lays(things, fx, t); const first = 2.2, step = 0.36, when = (i) => first + i * step, last = 0.8, SHOT = [2, 5];
    const path = way([[0, [0, 4, 36]], [1.8, [0, 5, -6]], [2.6, [-26, 8, -26]], [3.3, [22, 18, -48]], [4.0, [-22, -4, -70]], [4.7, [24, 10, -94]], [5.4, [-10, 26, -122]], [6.4, [0, 40, -190]]]); lines(fx, t, 1.4, (i) => t > when(i) || t > when((i + 1) % SIDES));
    FIGURE.forEach((p, i) => {
      const age = t - laidAt(i), go = t - when(i); if (age < 0) return; flashIn(fx, p, age); const spot = path(when(i) + 0.45), shot = SHOT.includes(i), u = go / last, end = shot ? 0.62 : 1; if (u > end) { burst(fx, lerp(p, spot, end), go - last * end, shot ? 22 : 26, i, HOT, 0.6); return; }
      const strain = clamp(1 + go / 0.7), at = go < 0 ? add(p, [Math.sin(t * 60 + i), Math.cos(t * 53 + i), 0], 1.6 * strain) : lerp(p, spot, 0.25 * u + 0.75 * u * u), aim = unit(sub(go < 0 ? path(t) : spot, at)), hex = go < 0 ? PALE : HOT, s = 1.35 + 0.35 * strain, side = unit([aim[2], 0, -aim[0]]), up = [0, 1, 0], spun = age * 2 + 7 * strain * strain;
      put(fx, 'bolt', [at, aim, 3.4 * s, 30 * s, hex, 1.3 + 0.5 * strain]); put(fx, 'glow', [at, 9 + 5 * strain, hex, 0.8]); for (let j = 0; j < 3; j++) { const a = spun + (j * TAU) / 3, d = add(side.map((v) => v * Math.cos(a)), up, Math.sin(a)), b = add(side.map((v) => v * Math.cos(a + 0.75)), up, Math.sin(a + 0.75)), tip = add(add(at, aim, -6 * s), d, 13 * s); put(fx, 'line', [add(at, aim, 6 * s), tip, 0.8, hex, 1.5], [tip, add(add(at, aim, -11 * s), b, 6 * s), 0.6, hex, 1.4]); }
      if (go > 0) { put(fx, 'flame', [at, aim.map((v) => -v), 3.6, 60, HOT, 1]); if (shot) { const me = path(t); for (let j = 0; j < 4; j++) put(fx, 'bolt', [lerp(me, at, ((go * 5 + j / 4) % 1)), unit(sub(at, me)), 0.9, 12, 0xb8ffb0, 1.4]); } }
    });
    pilot(things, fx, path, t, 0.8); if (aside) return { eye: [-190, 95, 60], look: [-10, 10, -120] };
    return chase(path, t, { far: 32, up: 8, to: [4, 14, -260], w: 0.93, shake: 1.2 * clamp(t - 2.8) * (t < 5.8) });
  },
  chargesAside(t, things, fx) { return ROUNDS.charges(t, things, fx, true); },
  organ(t, things, fx, aside = false) { // C: the wheel of stars is a window; the Organ stands behind it, its horns light, and all of them sound at once
    dark(things); const open = wheel(things, fx, t, 0xc8421c), blow = 3.35, warn = up01(t, 2.2, 1.1); if (open > 0) { things.push({ model: 'the organ', at: [-14, 8, -610], yaw: Math.PI, state: { heat: warn } }); put(fx, 'glow', [[-14, 60, -470], 230, 0xffb060, 0.25 * open]); }
    if (warn > 0 && t < blow + 0.2) { put(fx, 'glow', [[0, 14, -500], 40 + 40 * warn, SUN, 1.2 * warn]); for (let j = 0; j < 3; j++) hoop(fx, [0, 14, -260], WIDE * (1 - ((t * 1.6 + j / 3) % 1) * 0.8), SUN, 1.1 * warn * ((t * 1.6 + j / 3) % 1), 2); }
    for (let w = 0; w < 4; w++) { const flownBy = 330 * (t - blow) - w * 26; if (flownBy < 0 || flownBy > 520) continue; const R = WIDE * (0.8 + 0.0011 * flownBy), z = EYE[2] + flownBy, fade = (w ? 0.42 / w : 1) * (1 - ease((flownBy - 400) / 120));
      put(fx, 'curtain', { hex: 0xffb45a, k: fade, rows: range(13, (i) => range(49, (j) => { const a = (j / 48) * TAU, r = i / 12; return [EYE[0] + Math.cos(a) * r * R, EYE[1] + Math.sin(a) * r * R, z - 0.42 * R * r * r, i === 12 ? 0.4 : i === 11 ? 1.8 : 0.05 + 0.55 * r * Math.max(0, Math.cos(i * Math.PI)) ** 2]; })) }); }
    const path = way([[0, [0, 2, 40]], [2, [0, 4, 10]], [2.5, [22, 8, 0]], [3.1, [76, 18, -16]], [3.7, [134, 32, -36]], [4.3, [168, 42, -66]], [5.4, [190, 46, -150]]]); pilot(things, fx, path, t, t > 2.2 ? 1.1 : 0.4);
    if (aside) return { eye: [285, 110, -10], look: [20, 14, -175] };
    return chase(path, t, { far: 34, up: 8, to: [EYE[0], EYE[1], -330], w: 0.93, shake: 5 * Math.exp(-((t - blow - 0.75) ** 2) * 14) });
  },
  organAside(t, things, fx) { return ROUNDS.organ(t, things, fx, true); },
  maelstrom(t, things, fx) { // C again: the Maelstrom opens its arms; its lines are laid, then they burn; a second lot in the gaps of the first
    dark(things); const open = wheel(things, fx, t, 0x5a3cc0), arms = ease((t - 2.1) / 0.6), VIO = 0x9a5cff, ball = [0, 14, -300], me = [[-4, -4], [18, -4]]; if (open > 0) things.push({ model: 'the maelstrom', at: [0, 14, -360], yaw: Math.PI, state: { open: arms } });
    [2.35, 4.15].forEach((laid, v) => { const line = up01(t, laid, 0.25), burn = t - laid - 1.05; if (line <= 0 || burn > 0.7) return; put(fx, 'glow', [ball, 46, VIO, 0.9 * line]);
      for (let i = -2; i <= 2; i++) for (let j = -1; j <= 1; j++) { const a = [(i + (v ? 0 : 0.5)) * 44 - 4, (j + 0.5) * 44 - 4, 30], d = unit(sub(a, ball)), end = add(ball, d, 420); if (burn < 0) put(fx, 'line', [ball, lerp(ball, end, line), 0.42, VIO, 1.6]); else { const k = clamp(burn * 14) * (1 - ease((burn - 0.5) / 0.2)); put(fx, 'beam', [ball, end, 1.1, VIO, 0.85 * k]); } } });
    const path = way([[0, [0, 2, 36]], [2.4, [0, 4, 20]], [3, [me[0][0], me[0][1], 14]], [4.05, [me[0][0], me[0][1], 6]], [4.7, [me[1][0], me[1][1], 2]], [5.9, [me[1][0], me[1][1], -6]], [6.6, [me[1][0], me[1][1] + 6, -30]]]); pilot(things, fx, path, t, 0.5); return chase(path, t, { far: 34, up: 9, to: [EYE[0], EYE[1], -330], w: 0.97 });
  },
  chase(t, things, fx) { // along your own trail, quicker each time; a hard turn at the last, and it flies wide
    dark(things); chased(things, fx, t); pilot(things, fx, CIRCUIT, t, 0.9); const p = CIRCUIT(t - 0.12), q = CIRCUIT(t - 0.5); return { eye: add(q, [30, 21, 26]), look: lerp(p, q, 0.5) };
  },
  chaseAhead(t, things, fx) { // the third, seen over your nose
    dark(things); chased(things, fx, t); pilot(things, fx, CIRCUIT, t, 0.9); const p = CIRCUIT(t), d = unit(sub(CIRCUIT(t + 0.1), CIRCUIT(t - 0.2))); return { eye: add(add(p, d, 21), [-9, 6, 4]), look: add(p, d, -30) };
  },
  real(t, things, fx) { // the light gathers, and is a ship: yours, in violet
    dark(things); const made = ease((t - 0.9) / 0.5), o = { at: [0, 0.5 * Math.sin(t * 2), -6 * t], yaw: Math.PI + 0.75 - 0.12 * t, pitch: -0.1, roll: 0.45 - 0.18 * t }, k = 1.8 * (1 - made);
    if (k > 0.05) ghost(things, fx, o, 'you of light', k, STOLEN); if (made > 0.35) { things.push({ model: 'you made real', ...o }); lit(fx, o, STOLEN, 0.75); }
    for (let i = 0; i < 90; i++) { const u = clamp((t - 0.7 * hash(i, 4)) / 0.75); if (u <= 0 || u >= 1) continue; const a = hash(i, 1) * TAU, v = hash(i, 2) * 2 - 1, s = Math.sqrt(1 - v * v); put(fx, 'ember', [add(o.at, [Math.cos(a) * s, v, Math.sin(a) * s], 30 * (1 - u) ** 1.5 + 2), 0.5, STOLEN, 3]); }
    put(fx, 'glow', [o.at, 14, WHITE, 0.9 * Math.exp(-((t - 1.15) ** 2) * 40)], [o.at, 22, STOLEN, 0.7 * Math.exp(-((t - 1.15) ** 2) * 14)]); return { eye: [5, 3.6, 8.6 - 6 * t], look: [0, 0.4, -6 * t] };
  },
  beside(t, things, fx) { // it fights beside the Starwake; you shoot it down; the Starwake falters, open and dark
    dark(things); const down = 2.05, violet = (q) => poseOf(PAIR.violet, q, 200), hers = PAIR.gold, aimed = (q) => toward(hers(q), PAIR.you(q), 0.25, 0.3 * Math.sin(q * 2)), fall = ease((t - down - 0.15) / 0.5), o = aimed(t);
    if (t < down) { const v = { ...toward(PAIR.violet(t), PAIR.you(t), 0.2, 0.5 * Math.sin(t * 2.4)) }; twin(things, fx, v, 1); fire(fx, (q) => toward(PAIR.violet(q), PAIR.you(q)), t, { t0: 0.1, n: 14, gap: 0.14, speed: 190, wide: 0.9, long: 13, hex: STOLEN, at: (q) => add(PAIR.you(q), [-20 + 4 * Math.sin(q * 5), -3, -8]), guns: [[-1.6, 0, -4], [1.6, 0, -4]], reach: 62, flash: 1.5 }); }
    burst(fx, violet(down).at, t - down, 24, 4, STOLEN, 1.1); burst(fx, violet(down).at, t - down - 0.12, 15, 7, WHITE, 0.6);
    const limp = { ...o, pitch: o.pitch - 0.35 * fall, roll: o.roll + 1.1 * fall * ease((t - down) / 2) }; starwake(things, fx, limp, { gun: 4, tornL: 6 * fall, tornR: 6 * fall, breath: fall, boost: fall, burn: fall > 0.1 ? (Math.sin(t * 37) + Math.sin(t * 23) > 0.9 ? 0.5 : 0.04) : 1 }); seams(fx, limp, fall, 0.35);
    if (t < down) fire(fx, aimed, t, { t0: 0.2, n: 6, gap: 0.32, speed: 260, wide: 1, long: 16, at: (q) => add(PAIR.you(q), [24, 5 * Math.sin(q * 3), -8]), reach: 80, flash: 3 }); else if (fall > 0.6) for (let i = 0; i < 14; i++) put(fx, 'ember', [add(limp.at, [hash(i, 1) - 0.5, hash(i, 2) - 0.5, hash(i, 3) - 0.5], 14 + 20 * ((t * 1.3 + hash(i, 5)) % 1)), 0.45, SUN, 2]);
    const me = pilot(things, fx, PAIR.you, t, 0.5); mine(fx, me, t < down + 0.35 ? PAIR.violet(Math.min(t, down)) : hers(t), t, t < down + 0.35 ? 0.5 : down + 0.75, t < down + 0.35 ? 12 : 16);
    return { ...chase(PAIR.you, t, { far: 27, up: 8, to: lerp([6, 10, -80], hers(t), fall), w: 0.95 }), fov: 50 };
  },
  pass(t, things, fx) { // the last pass, with none, one and two of its ghosts abreast of it
    const view = END.pass(t, things, fx), its = things.filter(({ model }) => model.startsWith('starwake ')), with_ = t < 1.75 ? [] : t < 3.2 ? [34] : [34, -34];
    for (const o of its) for (const x of with_) { const p = add(o.at, [x, 1, 6]), g = { at: p, yaw: o.yaw, pitch: o.pitch, roll: 0 }; ghost(things, fx, g, 'starwake of light', 1.7, WHITE); put(fx, 'glow', [p, 11, WHITE, 0.22]); } return view;
  },
  door(t, things, fx) { // a clean sheet of its light between two pieces of the wreck: it lights, leaves its frame, and comes
    const go = 1.35, X = [-300, 300], tall = 105, wide = 128; for (const [i, s] of [-1, 1].entries()) things.push({ model: `piece ${i * 2}`, at: [s * 262, 0, -330], yaw: Math.PI / 2, pitch: 0, roll: 0.06 * s, scale: 0.4 });
    for (let i = 0; i < 110; i++) put(fx, 'ember', [[(hash(i, 1) - 0.5) * 900, (hash(i, 2) - 0.5) * 500, -620 + 800 * hash(i, 3)], 0.8 + hash(i, 4), i % 3 ? HOT : GOLD, 0.8]);
    const sheet = (z, k, edge, fill) => { const P = [[-wide, -tall], [wide, -tall], [wide, tall], [-wide, tall]].map(([x, y]) => [x, y, z]); if (fill) put(fx, 'curtain', { hex: 0xffa648, k: k * fill, rows: range(9, (i) => range(9, (j) => { const u = i / 4 - 1, v = j / 4 - 1; return [u * wide, v * tall, z, 0.35 + 0.65 * Math.max(Math.abs(u), Math.abs(v)) ** 3]; })) }); P.forEach((p, i) => put(fx, 'beam', [p, P[(i + 1) % 4], edge, 0xffb860, 1.5 * k])); };
    const swell = up01(t, go - 0.7, 0.7), out = Math.max(0, t - go), far = 80 * out + 110 * out * out; sheet(-330, out > 0 ? 0.45 : 0, 0.8, 0); if (far < 420) sheet(-330 + far, 0.6 + 0.8 * swell, 1.4 + 1.6 * swell, 0.4 + 0.25 * swell); if (out > 0) { for (let i = 0; i < 24; i++) { const x = (hash(i, 1) * 2 - 1) * wide, y = (i % 2 ? 1 : -1) * tall; put(fx, 'line', [[x, y, -330], [x, y, -330 + Math.min(far, 60) * hash(i, 2)], 0.5, SUN, 1.4 * clamp(1 - out * 1.4) ]); } }
    const path = way([[0, [0, -10, 40]], [1.4, [0, -10, -20]], [2, [60, -6, -40]], [2.6, [150, 0, -70]], [3.2, [178, 6, -170]], [4, [120, 10, -300]]]); pilot(things, fx, path, t, t > 1.4 ? 1.1 : 0.5); return { eye: [235, 120, 150], look: [10, -10, -190] };
  },
  // ---- From its story ----
  cold(t, things, fx, aside = false) { // "Keep them warm": frost closes in from everywhere but about the ship itself; the warmth moves with it
    dark(things); const WARMTH = 120, line = way([[-1, [120, 50, -290]], [0, [84, 36, -260]], [2, [10, 20, -225]], [4, [-60, 26, -250]], [6, [-120, 40, -310]], [8, [-160, 40, -390]]]), S = line(t), edge = mix(470, WARMTH, ease(t / 3.6));
    const path = way([[0, [0, -6, 60]], [1.4, [0, -4, 20]], [3, [6, 2, -70]], [4.4, [-22, 10, -165]], [6, [-84, 22, -232]], [8, [-130, 28, -320]]]), pose = (q) => toward(line(q), path(q), 0.25, 0.25 * Math.sin(q * 1.5)), me = path(t), cold = clamp((dist(me, S) - WARMTH) / 40) * ease(t / 3);
    for (let i = 0; i < 3600; i++) { const a = hash(i, 1) * TAU + 0.12 * t, w = hash(i, 2) * 2 - 1, q = Math.sqrt(1 - w * w), p = add(S, [Math.cos(a) * q, w, Math.sin(a) * q], edge + 330 * hash(i, 3) ** 2.2), tw = 0.35 + 0.65 * Math.max(0, Math.sin(t * (3 + 5 * hash(i, 4)) + i)); put(fx, 'ember', [p, 0.9 + 1.7 * hash(i, 5) ** 3, WHITE, 1.7 * tw]); }
    for (let i = 0; i < 60; i++) { const a = hash(i, 21) * TAU, w = hash(i, 22) * 2 - 1, q = Math.sqrt(1 - w * w); put(fx, 'glow', [add(S, [Math.cos(a) * q, w, Math.sin(a) * q], edge + 90 + 120 * hash(i, 23)), 80, 0xcdd2e6, 0.13]); }
    put(fx, 'glow', [S, WARMTH * 1.4, GOLD, 0.42], [S, WARMTH * 0.8, 0xff9a40, 0.2]); for (let i = 0; i < 160; i++) { const a = hash(i, 51) * TAU + 0.3 * t, w = hash(i, 52) * 2 - 1, q = Math.sqrt(1 - w * w); put(fx, 'ember', [add(S, [Math.cos(a) * q, w, Math.sin(a) * q], WARMTH * hash(i, 53) ** 0.4), 0.8, SUN, 1.6]); }
    starwake(things, fx, pose(t), { gun: 4, breath: 0.6, boost: 0.5 }); fire(fx, pose, t, { t0: 0.4, n: 24, gap: 0.24, speed: 260, wide: 1, long: 15, at: (q) => add(path(q + 0.3), [14 * Math.sin(q * 6), 8 * Math.cos(q * 5), 0]), reach: 240, flash: 3 });
    pilot(things, fx, path, t, 1); for (let i = 0; i < 46; i++) if (hash(i, 34) < cold) put(fx, 'ember', [add(me, [(hash(i, 31) - 0.5) * 9, (hash(i, 32) - 0.4) * 3, (hash(i, 33) - 0.5) * 8]), 0.24, WHITE, 2.4 * cold]);
    put(fx, 'glow', [me, 7, COLD, 0.5]); if (aside) return { eye: add(lerp(S, me, 0.4), [120, 88, 130]), look: lerp(S, me, 0.4) };
    const view = chase(path, t, { far: 32, up: 8, to: S, w: 0.9 }), f = unit(sub(view.look, view.eye)), x = unit([-f[2], 0, f[0]]); // frost on the glass, from its rim in
    for (let i = 0; i < 260; i++) if (hash(i, 43) < cold) { const a = hash(i, 41) * TAU, r = 1.02 - 0.36 * cold * hash(i, 42) ** 1.6; put(fx, 'ember', [add(add(add(view.eye, f, 6), x, Math.cos(a) * 6.1 * r), [0, 1, 0], Math.sin(a) * 3.5 * r), 0.022 + 0.05 * hash(i, 44), WHITE, 0.9]); } return view;
  },
  coldAside(t, things, fx) { return ROUNDS.cold(t, things, fx, true); },
  lane(t, things, fx, aside = false) { // "Leave nobody outside": it stops, opens, and a broad soft light reaches out and draws you in
    dark(things); const H = [0, 12, -165], reach = ease((t - 0.7) / 0.9), path = aside ? way([[0, [0, 2, 0]], [1.5, [0, 3, -10]], [2.1, [10, 4, -26]], [2.7, [44, 8, -48]], [3.4, [84, 16, -84]], [4.6, [110, 24, -150]]]) : way([[0, [0, 2, 10]], [1.5, [0, 3, 0]], [2.4, [3, 5, -30]], [3.2, [1, 9, -84]], [3.8, [0, 11, -140]], [4.4, [0, 12, -165]]]);
    const o = { ...toward(H, [0, 2, 0], 0.62), at: add(H, [0, 1.2 * Math.sin(t * 1.6), 0]) }, open = ease(t / 0.8), HEART = on(o, [0, 2, -1]); starwake(things, fx, { ...o, scale: 1.5 }, { gun: 4, tornL: 6 * open, tornR: 6 * open, breath: open, boost: open, burn: 0.15 }); seams(fx, o, open, 0.6); put(fx, 'glow', [HEART, 22 * open, SUN, 1.1 * open], [HEART, 9 * open, WHITE, 1.6 * open]);
    const far = (dist(H, path(t)) + 14) * reach, d = unit(sub([0, 2, 0], H)); for (const [g, k] of [[1, 0.15], [0.7, 0.12], [0.4, 0.12]]) put(fx, 'curtain', { hex: SUN, k: k * reach, rows: range(24, (i) => { const u = i / 23, c = add(H, d, u * far), r = (5 + 24 * u) * g; return range(33, (j) => { const a = (j / 32) * TAU; return [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r * 0.8, c[2], (1 - 0.55 * u) * (0.88 + 0.12 * Math.sin(u * 14 + t * 9)) * (u > 0.94 ? 0 : 1)]; }); }) });
    for (let i = 0; i < 130; i++) { const u = 1 - ((t * 0.55 + hash(i, 1)) % 1), a = hash(i, 2) * TAU, r = (4 + 22 * u) * hash(i, 3), c = add(H, d, u * far); if (u < reach) put(fx, 'ember', [[c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r * 0.8, c[2]], 0.7, SUN, 2.2]); }
    const me = pilot(things, fx, path, t, aside && t > 1.7 ? 1.1 : 0.35); if (aside) { if (t > 2.6) mine(fx, me, HEART, t, 2.6, 16); return { eye: [96, 54, 66], look: [6, 6, -88] }; }
    return chase(path, t, { far: 30, up: 8, to: H, w: 0.95 });
  },
  laneAside(t, things, fx) { return ROUNDS.lane(t, things, fx, true); },
  inside(t, things, fx) { // its plates shut round you: gold everywhere; it mends you; then it is too warm; you shoot the seam that glows, and are out
    dark(things); const shut = ease(t / 0.5), hot = ease((t - 1.5) / 1.1), out = 3.15, gone = t - out, hex = [0xffc070, 0xffb868, 0xffae5c, 0xffa450, 0xff9a48][Math.min(4, Math.floor(hot * 5))], R = 26, path = way([[0, [0, 0, 6]], [1, [0, 0, 1]], [2.6, [0, 0, 0]], [3.05, [0, 0.4, -6]], [3.5, [0, 3, -60]], [4.4, [0, 12, -190]]]), k = gone > 0 ? Math.exp(-gone * 2.5) : 1, pulse = 0.85 + 0.15 * Math.sin(t * (5 + 14 * hot));
    for (let row = 0; row < 8; row++) { const n = 9, up1 = 1.35 - row * 0.3; // its plates from within: great round-lipped scales, each course lapped over the next
      for (let i = 0; i < n; i++) { const a0 = ((i + (row % 2) / 2) / n) * TAU, wide = (TAU / n) * 0.98, off = gone > 0 ? 60 * gone * (1 + hash(i, row)) : 9 * (1 - shut); put(fx, 'curtain', { hex, k: (0.24 + 0.24 * hot) * k * pulse * (0.8 + 0.4 * hash(i, row + 9)), rows: range(7, (q) => { const u = q / 6; return range(13, (j) => { const e = (j / 12) * 2 - 1, b = up1 - u * (0.14 + 0.3 * Math.sqrt(1 - e * e)), c = a0 + (j / 12) * wide, r = R * 1.25 * Math.cos(b) + off - 2 * u; return [Math.cos(c) * r, Math.sin(b) * (R + off), Math.sin(c) * r * 1.3 - 8, q === 6 ? 2.1 : 0.16 + 0.5 * u * u]; }); }) }); } }
    put(fx, 'glow', [[0, 0, -30], 60, hex, (0.35 + 0.4 * hot) * k], [[0, 0, 10], 50, hex, 0.18 * k]); const seam = ease((t - 1.3) / 0.6) * k; const crack = [[-2, -17], [1.5, -9], [-1.5, -3], [2, 4], [-1, 10], [1.5, 18]]; crack.slice(1).forEach(([x, y], i) => put(fx, 'line', [[crack[i][0], crack[i][1], -44], [x, y, -44], 0.35 + 0.35 * seam, WHITE, 1.9 * seam])); put(fx, 'glow', [[0, 1, -44], 17, 0xfff0d0, 0.7 * seam * pulse]);
    const me = pilot(things, fx, path, t, t > 2.9 ? 1.2 : 0.3); if (t < 1.6) for (let i = 0; i < 40; i++) { const u = (t * 0.8 + hash(i, 1)) % 1, a = hash(i, 2) * TAU, w = hash(i, 3) * 2 - 1; put(fx, 'ember', [add(me.at, [Math.cos(a), w, Math.sin(a)], 14 * (1 - u) + 1), 0.5, 0xa8ffb8, 2.8]); } if (t < 1.8) put(fx, 'glow', [me.at, 7, 0x8affa0, 0.3 * (1 - ease((t - 1.3) / 0.4))]);
    if (t > 1.8) for (let i = 0; i < 50 * hot; i++) { const u = (t * 1.5 + hash(i, 5)) % 1; put(fx, 'ember', [add(me.at, [(hash(i, 6) - 0.5) * 9, 6 * u, (hash(i, 7) - 0.5) * 9]), 0.4 * (1 - u), 0xff7030, 3]); } if (t > 2.2 && t < out) mine(fx, me, [0, 0, -44], t, 2.2, 12);
    burst(fx, [0, 0, -44], gone + 0.12, 26, 3, SUN, 0.9); const p = path(t); return { eye: [mix(9, 5, t / 4), 7, 25 + (gone > 0 ? Math.max(-26, p[2] * 0.4) : 0)], look: [0, 1, -30], fov: 66 };
  },
};
