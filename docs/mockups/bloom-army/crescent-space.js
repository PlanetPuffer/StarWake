// The first part of the film of the Crescent and its pods, in space over Cairn's world: it comes in laden, lets them go one after another, you break one in its seat and one as it
// falls, and with no wrecks about its stern gate opens on three of its own. Nothing of it is in the game.
//   npm run round -- docs/mockups/bloom-army/crescent-space.js <out> --stills | --film      then crescent-ground.js, crescent-front.js, and crescent-sound.mjs over the three
import { DOWN, SEATS, SHIPS, SKIMMER, STREAKS, dropped, flames, laden, onShip, seams, shards, spray, streak, wayOf } from './crescent-pods.js';
import { add, clamp, ease, facing, len, less, mix, rnd, round, shaken, unit } from './field.js';
import { PODS } from './pod.js';
import { SKY } from './sky.js';

export const MODELS = [...SHIPS, ...STREAKS, ...PODS, ...SKY, SKIMMER];
const { sin } = Math, NOSE = -0.8, SKYLIKE = { model: 'planet', at: [0, 0, 0] };
/** It hangs bow down over the planet, still under way, so that all it lets go falls out of its open mouth. */
const over = (t) => ({ at: [0, -1.5 * t, -4 * t], yaw: 0.04 * sin(t * 0.3), pitch: NOSE + 0.02 * sin(t * 0.7), roll: 0.03 * sin(t * 0.5) });

// ---------- it comes in ----------
const arrives = (t) => { const q = 1 - (1 - clamp(t / 4.8)) ** 2.2; return { at: [mix(170, 0, q), mix(190, 10, q), mix(900, 0, q)], yaw: mix(0.32, 0.05, q), pitch: mix(-0.12, NOSE + 0.12, ease((t - 0.5) / 4.1)), roll: mix(-0.3, 0, ease(t / 4)) }; };
const comes = {
  seconds: 4.8, words: ['The Crescent brings them', 'Eight pods, seated along the inside of its horns.'], events: [],
  play(t) { const s = arrives(t); return { things: [...laden(s), SKYLIKE], eye: [-440 + 16 * t, 235 - 6 * t, -400 + 14 * t], look: mix(add(s.at, [0, -60, 0]), [20, -75, -30], ease(t / 4.5)), fov: 52 }; },
};

// ---------- they go, one after another, from horn and horn ----------
const D1 = [1.3, 3.1, 4.9, 6.7].map((go, i) => dropped(SEATS[i], go, over));
const falls = (list, t) => ({ things: list.flatMap((p) => { const k = p.burns(t); return [p.thing(t), ...(k > 0 ? [streak(p.at(t), p.down.map((v) => -v), 30 + 330 * k, 6.5)] : [])]; }), lights: list.flatMap((p) => [...seams(p, t), ...flames(p, t, p.burns(t), undefined, 5, 0.7)]) });
const lets = {
  seconds: 8.0, words: ['It lets them go', 'One after another, burning, down to Cairn.'],
  events: D1.flatMap((p) => Array.from({ length: 10 }, (_, i) => [p.go + 0.03 * i, { do: 'puff', at: add(p.at(p.go), [12 * (rnd(i) - 0.5), 12 * (rnd(i + 4) - 0.5), 12 * (rnd(i + 8) - 0.5)]), size: 3 }])),
  play(t) { const s = over(t), f = falls(D1, t); return { things: [...laden(s, {}, (_, i) => i > 3), SKYLIKE, ...f.things], lights: f.lights, eye: [-380 + 5 * t, 250, -390 + 3 * t], look: [0, -72 - 4 * t, -75], fov: 45 }; },
};

// ---------- you go for them ----------
const PULSE = { kind: 'pulse', owner: 'player' };
/** A path through `points` ([[second, place], ...]), smooth. */
const path = (points) => (t) => { let i = 0; while (i < points.length - 2 && t > points[i + 1][0]) i++; const p = (k) => points[clamp(k, 0, points.length - 1)][1], [t0, t1] = [points[i][0], points[i + 1][0]], u = (t - t0) / (t1 - t0); return p(i).map((_, k) => { const [a, b, c, d] = [p(i - 1)[k], p(i)[k], p(i + 1)[k], p(i + 2)[k]]; return 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3); }); };
const FIRST = 6, NEXT = 5, seat = onShip(over(2.6), SEATS[FIRST].at), BREAKS = [2.7, 6.7];
const FALLS = dropped(SEATS[NEXT], 3.5, over, { pull: 62, most: 240 });
const ME = path([[-1.2, add(seat, [-400, 160, -330])], [0, add(seat, [-330, 125, -270])], [1.5, add(seat, [-205, 62, -170])], [3, add(seat, [-120, 14, -150])], [4.4, add(seat, [-150, -8, -190])], [6, add(seat, [-140, -70, -185])], [7.6, add(seat, [-100, -190, -160])], [9.2, add(seat, [-50, -330, -130])]]);
const mark = (t) => (t < BREAKS[0] ? add(onShip(over(t), SEATS[FIRST].at), wayOf(over(t), SEATS[FIRST].out), 14) : add(FALLS.at(Math.min(t, BREAKS[1])), [0, 16, 0]));
const FIRED = Array.from({ length: 72 }, (_, n) => 0.7 + n * 0.085).filter((t) => (t < BREAKS[0] - 0.3 || (t > 4.5 && t < BREAKS[1] - 0.25)) && t % 1.05 < 0.84).map((t, n) => { const w = unit(less(mark(t), ME(t))), from = add(add(ME(t), w, 4), [n % 2 ? 1.7 * w[2] : -1.7 * w[2], -0.4, n % 2 ? -1.7 * w[0] : 1.7 * w[0]]), near = t < 1.2 || (t > 4.5 && t < 5.2) ? 26 : 9, hit = t + len(less(mark(t + 0.2), from)) / 620; return [t, from, add(mark(hit), [(rnd(n) - 0.5) * near, (rnd(n + 2) - 0.5) * near, (rnd(n + 6) - 0.5) * near]), hit]; });
const ON = DOWN.map((v) => 70 * v);
const broke = (at, p, size) => [...[[0, 0, 0, 0, 1], [0.08, 7, 6, 4, 0.65], [0.2, -8, -4, -4, 0.6], [0.42, 3, -9, 6, 0.4]].map(([d, x, y, z, k]) => [at + d, { do: 'explosion', at: add(p, [x, y, z]), size: size * k }]), [at, { do: 'debris', at: p, size: 14 }]];
const attack = {
  seconds: 8.1, words: ['Stop them first', 'A pod shot in its seat never falls. One on its way down can still be caught.'],
  events: [...FIRED.map(([, , to, hit]) => [hit, { do: 'hit', at: to }]), ...FIRED.map(([, , to, hit]) => [hit, { do: 'flame', at: to, color: 0xffd090, size: 7, life: 0.16 }]), ...broke(BREAKS[0], mark(BREAKS[0] - 0.01), 2), ...broke(BREAKS[1], mark(BREAKS[1]), 2.6),
    ...Array.from({ length: 50 }, (_, i) => { const t = BREAKS[0] + 0.2 + i * 0.11, s = SEATS[FIRST]; return [t, { do: i % 3 ? 'flame' : 'soot', at: add(onShip(over(t), s.at), wayOf(over(t), s.out), 3), color: 0xff8a30, size: i % 3 ? 7 : 5, life: 0.5 }]; }),
    ...spray(BREAKS[1], mark(BREAKS[1]), ON), ...spray(BREAKS[0], mark(BREAKS[0] - 0.01), [0, 0, 0])],
  play(t) {
    const s = over(t), me = ME(t), way = unit(less(ME(t + 0.05), ME(t - 0.05))), to = t < BREAKS[0] + 0.5 ? mark(Math.min(t, BREAKS[0] - 0.01)) : mix(mark(BREAKS[0] - 0.01), mark(t), ease((t - BREAKS[0] - 0.5) / 1.1)), w = unit(less(to, me)), whole = t < BREAKS[1], f = whole ? falls([FALLS], t) : { things: [], lights: [] };
    const side = unit([-w[2], 0, w[0]]), nose = unit(mix(way, w, 0.7)), bank = clamp(-6 * (unit(less(ME(t + 0.25), ME(t + 0.2)))[0] - way[0]) , -0.9, 0.9);
    return {
      things: [{ model: 'your ship', at: me, ...facing(nose), roll: bank, scale: 1.25, state: { burn: 14 } }, ...laden(s, {}, (_, i) => i > 3 && i !== NEXT && !(i === FIRST && t >= BREAKS[0]), t >= BREAKS[0] ? [FIRST] : []), SKYLIKE, ...f.things, ...(t >= BREAKS[0] ? shards(mark(BREAKS[0] - 0.01), t - BREAKS[0], [0, 0, 0]) : []), ...(whole ? [] : shards(mark(BREAKS[1]), t - BREAKS[1], ON))],
      lights: [...f.lights, ...FIRED.filter(([t0]) => t >= t0 && t < t0 + 0.05).map(([, from]) => ({ at: from, color: 0x9ff0ff, size: 7 }))],
      bolts: FIRED.flatMap(([t0, from, b]) => round(t, t0, from, b, 620, PULSE)),
      eye: shaken(add(add(add(me, w, -25), [0, 8, 0]), side, 3), t, [[BREAKS[0], 0.6], [BREAKS[1], 0.9]]), look: add(me, w, Math.min(200, 0.8 * len(less(to, me)))), fov: 58,
    };
  },
};

// ---------- out of its gate ----------
const OUT = [['skimmer', 1.0, 60, [-0.62, 0.16]], ['skimmer', 1.6, 60, [-0.2, 0.3]], ['gunner', 2.1, 50, [-0.3, -0.12]]];
const swim = (z, lift = 0) => [0, lift, z];
/** Where one is `d` units of the world out of the passage, along the ship and then off to its own side. */
const gone = (s, [, , , [x, y]], d) => { const z = 5 + d / 21, off = Math.max(0, d - 95); return add(onShip(s, swim(z)), wayOf(s, [x * off * off / 220, y * off * off / 220, 0])); };
const bears = {
  seconds: 6.0, words: ['No wrecks? It bears its own', 'Its stern gate opens: two skimmers and a gunner.'], events: [],
  play(t) {
    const s = over(t), gate = clamp((t - 0.35) / 1.0) * (1 - clamp((t - 5.0) / 0.9)), open = Object.fromEntries([1, 2, 3, 4].map((n) => [`passage-${n}`, ease((t - 0.2 * n) / 0.6) * (1 - ease((t - 3 - 0.3 * n) / 0.7))]));
    const things = OUT.flatMap((o) => { const [model, go, v] = o, d = (t - go) * v; if (d < 0) return []; const at = gone(s, o, d), f = facing(unit(less(gone(s, o, d + 2), at))); return [{ model, at, ...f, ...(model === 'skimmer' && { scale: 1.25 }), roll: model === 'gunner' ? 0.1 * sin(t) : 0.35 * sin(t * 2 + go), state: model === 'gunner' ? { breathe: sin(t * 2.6), aim: [0, 0, -60] } : {} }]; });
    return { things: [...laden(s, { ...open, gate: ease(gate) }, (_, i) => i === 4 || i === 7, [FIRST]), SKYLIKE, ...things], eye: add(onShip(s, [-6.4, 2.9, 18.4]), [2 * t, 0, 0]), look: onShip(s, mix([0, 0, 9.4], [-0.9, 0.3, 11.4], ease((t - 1.4) / 3))), fov: 46 };
  },
};
export const SCENES = { comes, lets, attack, bears };
/** When what is heard happens, in each scene's own seconds (crescent-sound.mjs). */
export const HEARD = { goes: D1.map((p) => p.go), shots: FIRED.map(([t]) => t), breaks: BREAKS, late: FALLS.go, out: OUT.map(([, go]) => go) };
export const ROUND = { place: 'space', sky: ['blue', 4.14], film: [1920, 1080], rows: [{ height: 700, shots: [{ label: '', ...lets.play(5) }] }], scenes: Object.values(SCENES) };
