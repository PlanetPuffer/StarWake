// The first part of the film of the Bloom's army, third round: the three flyers in open space, at half the size they had, with the gunner's fire without a gap and the striker's shot that goes off near you. Nothing of it is in the game.
//   npm run round -- docs/mockups/bloom-army/flyers-space.js <out> --stills | --film      then army-cairn.js, and army-sound.mjs over both
import { MODELS as ALL } from '../../../scripts/studio/kitmodels.js';
import { add, clamp, facing, less, mix, rnd, shaken, unit } from './field.js';
import { MATE, battery, boom, breath, chase, fly, hitsOf, list, lit, placeIn, placeOn, shotsAt, span, strike, volley } from './flight.js';
import { SKY } from './sky.js';

const GUNBOAT = 'gunboat hegemony', { sin, cos } = Math;
export const MODELS = [...SKY, ...ALL.filter((m) => [MATE, GUNBOAT].includes(m.name))];

// ---------- all three, beside your ship and a gunboat ----------
const PASS = [['your ship', [-4, -4, 14], 1.02, 0.02], [GUNBOAT, [24, -5, -4], 1.0, -0.03], ['striker', [-34, 9, -24], 0.94, 0.05], ['gunner', [14, 15, -46], 0.9, 0.02], ['shutter', [60, 7, -30], 0.97, -0.04]];
const sizes = {
  seconds: 5, words: ['Half the size they were', 'Your ship, a navy gunboat, and the striker, the gunner and the shutter.'], events: [],
  play(t) {
    const L = lit(PASS.map(([model, [x, y, z], v, turn], i) => ({ model, at: [x - 30 * v * t, y + 1.2 * sin(t * 0.9 + i), z], yaw: Math.PI / 2 + turn + 0.03 * sin(t + i * 2), roll: 0.05 * sin(t * 1.1 + i), ...(i === 0 && { scale: 1.25 }), state: i < 2 ? { burn: 13 } : { breathe: breath(t, i), aim: [-20, 0, -70] } })));
    return { ...L, eye: [8 - 27 * t, 2 + 2 * t, 74 - 5 * t], look: [12 - 28.5 * t, 0, -10], fov: 50 };
  },
};

// ---------- the gunner: its fire has no gap ----------
/** A gunner that keeps you on its gun side: round you, some `R` off, always a little late, its nose turned so that all three guns bear. */
const holds = (me, { R = 66, from = 2.2, rate = 0.3, high = 12, late = 0.5 }) => (t) => { const g = from + rate * t, c = me(t - late), at = add(c, [cos(g) * R, high + 3 * sin(t * 0.8), sin(g) * R]), f = facing(unit(less(c, at))); return { model: 'gunner', at, yaw: f.yaw + 0.62, pitch: 0.4 * f.pitch, roll: -0.16 + 0.05 * sin(t * 1.4) }; };
/** Its shots follow you, a little behind: every one passes close and goes on. */
const trail = (me, k = 1) => (t, n, i, from) => { const to = me(t + 0.36 - 0.1 * (0.5 + 0.5 * sin(n * 0.21))), g = n * 2.39996, r = k * (1.4 + 3.6 * rnd(n)), w = unit(less(to, from)); return add(add(to, [cos(g) * r, sin(g) * r, 0]), w, 90); };
const S1 = fly([0, 0, 20], [[0, 0.1, 0.02, 34], [1.0, 0.75, 0.14, 38], [2.1, -0.35, -0.1, 38], [3.3, -1.2, 0.12, 40], [4.6, -0.2, 0.05, 36], [6.5, 0.5, 0, 34]]), T1 = holds(S1.at, { from: 4.35, rate: -0.12 }), F1 = battery(0.25, 5.4, T1, (t) => S1.at(t + 0.2), trail(S1.at));
const gunned = (t, own, F, me) => ({ ...own, state: { aim: placeIn(own, me(t + 0.2)), kick: F.kick(t), breathe: breath(t), charge: 0.3 } });
/** What gets through sparks on your shield. */
const nicks = (F, me, every = 14) => F.shots.filter((_, n) => n % every === 6).map((s) => { const t = s.t + 0.4; return [t, { do: 'spray', at: add(me(t), [2 * (rnd(s.t * 9) - 0.5), 1.4, 1]), color: 0x8fd8ff, light: 0.6 }]; });
const relentless = {
  seconds: 5.4, words: ['The gunner: no gap in its fire', 'Three twin guns, one after another, and the shots follow you.'], events: [...F1.events, ...nicks(F1, S1.at)],
  play(t) { const own = T1(t), L = lit([gunned(t, own, F1, S1.at), S1.thing(t)]); return { ...chase(S1, t, { fov: 58, toward: [own.at, 0.55], back: 20, up: 5.5, hits: F1.shots.filter((_, n) => n % 14 === 6).map((s) => [s.t + 0.4, 0.12]) }), ...L, lights: [...L.lights, ...F1.lights(t)], bolts: F1.bolts(t) }; },
};
// The same from over its shoulder: it comes round after you.
const S2 = fly([30, -8, -70], [[0, 1.5, 0.05, 40], [1.4, 2.3, 0.12, 42], [2.8, 3.4, -0.08, 42], [4.4, 4.3, 0.05, 40], [6, 5, 0, 38]]), T2 = (t) => { const at = add([0, 0, 0], [6, 0.5, -7], t), f = facing(unit(less(S2.at(t - 0.35), at))); return { model: 'gunner', at, yaw: f.yaw + 0.55, pitch: 0.3 * f.pitch, roll: 0.06 * sin(t) }; }, F2 = battery(0, 4.4, T2, (t) => S2.at(t + 0.2), trail(S2.at, 1.2));
const comesRound = {
  seconds: 4.4, words: ['It keeps coming round', 'It turns with you to hold you in its guns.'], events: [...F2.events, ...nicks(F2, S2.at)],
  play(t) { const own = T2(t), L = lit([gunned(t, own, F2, S2.at), S2.thing(t)]), w = unit(less(S2.at(t - 0.5), own.at)); return { eye: add(add(own.at, w, -44), [w[2] * 26, 19, -w[0] * 26]), look: mix(own.at, S2.at(t - 0.1), 0.5), fov: 52, ...L, lights: [...L.lights, ...F2.lights(t)], bolts: F2.bolts(t) }; },
};

// ---------- the striker: its shot goes off near you ----------
const S3 = fly([0, 0, 40], [[0, 0.1, 0.02, 32], [1.5, 0.12, 0.02, 32], [2.3, -0.75, 0.3, 58], [2.9, -0.7, 0.12, 40], [3.6, 0.1, 0.0, 18], [6, 0.6, -0.02, 9]]), SEEN = fly([0, 0, 40], [[0, 0.1, 0.02, 32], [9, 0.12, 0.02, 32]]);
const T3 = (t) => { const at = add([-26, 10, -92], [3, 0, -4], t), f = facing(unit(less(SEEN.at(Math.min(t, 2.2)), at))), k = span(t, 0, 0.9); return { model: 'striker', at, yaw: mix(f.yaw - 0.8, f.yaw, k), pitch: f.pitch * k }; };
const K3 = strike({ aims: 0.55, go: 2.2, thing: T3, mark: SEEN.at, near: S3.at, from: (t) => view3(t).eye, past: 90 });
/** From behind you; as it fires, from further back, so that you, the blast and the striker are all in it. */
const view3 = (t) => { const c = chase(S3, t, { fov: 60, back: 22, up: 7, toward: [T3(t).at, mix(0.5, 0.62, span(t, 3.4, 4.2))] }), wide = span(t, 1.95, 2.35) * (1 - span(t, 3.1, 3.9)), mid = mix(K3.hit, S3.at(t), 0.55); return { fov: 60, eye: mix(c.eye, add(add(mid, K3.way, 50), [0, 13, 0]), wide), look: mix(c.look, mix(mid, T3(t).at, 0.15), wide) }; };
const V3 = volley(S3, 3.7, 5.3, 0.085, (t, n) => placeOn(T3(t), [3 * (rnd(n) - 0.3), 4 * (rnd(n + 2) - 0.5), 8 * (rnd(n + 4) - 0.5)]));
const bursts = {
  seconds: 5.6, words: ['The striker: its shot bursts near you', 'No need to be on the line. The rings along it show how far the blast will reach.'],
  events: [...K3.events, ...hitsOf(V3), ...list(5, (i) => { const t = K3.end + 0.04 + 0.05 * i; return [t, { do: 'spray', at: add(S3.at(t), [2 * (rnd(i) - 0.5), 1, -1]), color: 0x8fd8ff, light: 2 }]; })],
  play(t) { const own = T3(t), L = lit([{ ...own, state: { ...K3.state(t), breathe: breath(t), aim: [0, 0, -90] } }, S3.thing(t)]), v = view3(t); return { ...v, eye: shaken(v.eye, t, [[K3.go, 0.4], [K3.end, 1.0]]), ...L, lights: [...L.lights, ...K3.lights(t)], rings: K3.rings(t), bolts: shotsAt(V3, t) }; },
};
// A wingman who does not get out of it.
const M4 = fly([12, 3, -20], [[0, 0.3, 0.02, 26], [2.6, 0.5, 0.04, 26], [6, 0.7, 0, 26]], MATE), S4 = fly([6, 0, 10], [[0, 0.25, 0.03, 26], [2.4, 0.3, 0.04, 22], [5, 0.1, 0.05, 20]]), T4 = (t) => { const at = [-70 + 3 * t, 22, -96], f = facing(unit(less(M4.at(Math.min(t, 2.1) + 0.1), at))); return { model: 'striker', at, yaw: mix(f.yaw + 0.4, f.yaw, span(t, 0, 0.8)), pitch: f.pitch }; }, MISS = [3, 9, -3];
const K4 = strike({ aims: 0.4, go: 2.0, thing: T4, mark: (t) => add(M4.at(t + 0.2), MISS), near: M4.at, from: S4.at, past: 60 }), CAUGHT = K4.end + 0.08;
const wingman = {
  seconds: 4.0, words: ['A near miss is enough', 'It goes for your wingmen the same way.'], events: [...K4.events, ...boom(CAUGHT, M4.at(CAUGHT), 1.1), ...list(16, (i) => { const t = CAUGHT + 0.09 * i; return [t, { do: 'soot', at: add(M4.at(t), [0, -5 * (t - CAUGHT) ** 2, 0]), size: 2.6, life: 1.4 }]; })],
  play(t) { const own = T4(t), d = Math.max(0, t - CAUGHT), L = lit([{ ...own, state: { ...K4.state(t), breathe: breath(t), aim: [0, 0, -90] } }, S4.thing(t), { ...M4.thing(t), ...(d && { at: add(M4.at(t), [0, -5 * d * d, 0]), roll: 3.4 * d, pitch: -0.5 * d }) }]); return { ...chase(S4, t, { fov: 58, back: 22, up: 6, side: -4, toward: [mix(M4.at(Math.min(t, 2.6)), own.at, 0.3), 0.8], hits: [[K4.end, 0.7]] }), ...L, lights: [...L.lights, ...K4.lights(t)], rings: K4.rings(t) }; },
};
export const SCENES = { sizes, relentless, comesRound, bursts, wingman };
/** When what is heard happens, in each scene's own seconds (army-sound.mjs). */
export const HEARD = { theirs: { relentless: F1.shots, comesRound: F2.shots }, guns: { bursts: V3 }, strikes: { bursts: [0.55, K3.go, K3.end], wingman: [0.4, K4.go, K4.end] } };
export const NEAR = { bursts: K3.best, wingman: K4.best };
export const ROUND = { place: 'space', sky: ['blue', 4.14], rows: [{ height: 700, shots: [{ label: '', ...relentless.play(3) }] }], scenes: Object.values(SCENES) };
