// E2's way of moving and its attacks, each a scene told by the second (see d1-scenes.js). It swims mantle first and strikes
// with what is behind it, so it is turned as well as flown: `turn` is how far its length is off its way.
import { AMBER, HOT, add, burst } from './fx.js';
import { CRUSH, FLYER, HEAD, HOLLOW, KRAKEN3, LONG } from './e2-kraken.js';
import { flow } from './arms.js';
import { about, ease, facing, lerp, line, shot, shoulder, trail, yours } from './flying.js';
import { hash } from '../../../src/gen/shipkit/growparts.js';
import { rig } from './shapes.js';
import { mix3, pilot, sub, unit, way } from './shots.js';

const TITLE = 'E2. The Kraken';
const at = rig(KRAKEN3), thing = (o) => ({ name: KRAKEN3.name, ...o });
const both = (crush, long, more) => ({ crushR: CRUSH[crush], crushL: CRUSH[crush], longT: LONG[long], longB: LONG[long], wave: 0.3, heat: 0.35, burn: 0.8, ...more });
const SHUT = both('shut', 'shut'), GLIDE = both('shut', 'shut', { crushR: [0.3, 0, 0.35, 0], crushL: [0.3, 0, 0.35, 0], longT: [0.3, 0, 0.25], longB: [0.3, 0, 0.25] }), READY = both('ready', 'ready'), WIDE = both('wide', 'wide');
const wash = (fx, p, dir, age, size = 1) => { for (let i = 0; i < 16; i++) { const u = age - i * 0.035; if (u > 0 && u < 0.9) (fx.glow ??= []).push([add(p, dir, (10 + 230 * u) * size), (15 + 56 * u) * size, i % 2 ? AMBER : HOT, 0.4 * (1 - u / 0.9)]); } };

// ---- its way of moving: a pulse, a glide with its arms opening, a pulse; a turn over its own length, arms sweeping ----
const PULSES = [0.3, 1.7, 3.1, 5.6], far = (t) => { let s = 85 * t; for (const p of PULSES) if (t > p) s += 185 * (1 - Math.exp(-(t - p) * 2.4)); return s; }; // how far along its way
const me0 = (t) => [4 * Math.sin(t * 0.8), 3 * Math.sin(t * 0.7), -46 * t];
const swim = way([[0, [-430, 60, -430]], [250, [-190, 20, -380]], [500, [60, 0, -330]], [760, [270, 40, -170]], [960, [250, 90, 40]], [1130, [120, 60, 150]], [1300, [-60, 30, 60]], [1560, [-260, 60, -140]]]);
const swims = about(me0, (t) => swim(far(t)));
const TURN = [3.9, 5.4];
const swimming = (t) => {
  const keys = [[0, GLIDE]]; for (const p of PULSES) keys.push([p, GLIDE], [p + 0.22, SHUT], [p + 0.7, SHUT], [p + 1.35, p === 3.1 ? both('wide', 'wide') : GLIDE]);
  keys.push([8, GLIDE]);
  return { ...facing(swims(t), sub(swims(t + 0.12), swims(t - 0.12)), unit(add([0, 1, 0], add(add(swims(t + 0.5), swims(t - 0.5)), swims(t), -2), 0.02)), { turn: -Math.PI * 2 * ease(t, ...TURN), roll: 0.35 * Math.sin(t * 0.8) }), state: { ...flow(keys, t, KRAKEN3.base), beat: t * 5 } };
};
const jets = (fx, t) => { for (const p of PULSES) if (t > p && t < p + 1.2) { const it = swimming(p + 0.05), a = at('body', [0, 0, 10], it), b = at('body', [0, 0, 20], it); wash(fx, a, unit(sub(b, a)), t - p); } };
export function moves(t) {
  const fx = {}, it = swimming(t), me = pilot(me0, t, fx), { eye, look } = shoulder(me0, swims, t, { lag: 0.35 });
  jets(fx, t);
  return shot([thing(it), me], eye, look, 62, fx, [TITLE, 'It swims: a pulse, a glide, a pulse; and turns over its own length, arms wide']);
}
export function movesOut(t) {
  const u = t + 2.9, fx = {}, it = swimming(u), me = pilot(me0, u, fx), c = me0(u);
  jets(fx, u);
  return shot([thing(it), me], add(c, [-250, 210, 560]), add(c, [90, 20, -40]), 50, fx, [TITLE, 'From outside: the arms that swim are the arms that strike']);
}

// ---- the clap: a flat ring of force from between its hands ----
const drift = way([[0, [180, 60, -520]], [2, [20, 14, -400]], [3.2, [-70, 6, -352]], [4.8, [-200, 30, -310]]]), CLAP = 2.05;
const TILT = 0.42, clapping = (t) => ({ ...facing(drift(t), [0.1, 0.02, -1], [Math.sin(TILT), Math.cos(TILT), 0]), state: { ...flow([[0, READY], [0.4, READY], [1.4, both('wide', 'back', { heat: 0.9 })], [1.75, both('wide', 'back', { heat: 1 })], [CLAP, both('clap', 'back', { heat: 1 })], [2.7, both('clap', 'ready')], [3.8, READY], [5, READY]], t, KRAKEN3.base), beat: t * 4 } });
const meC = way([[0, [0, 0, 0]], [1.5, [0, 0, -10]], [2.3, [-10, 18, -26]], [3.0, [-34, 74, -46]], [4.8, [-40, 70, -110]]]);
export function clap(t) {
  const fx = {}, it = clapping(t), me = pilot(meC, t, fx, 1.6), p = meC(t), c = at('body', [0, 0, 27], clapping(CLAP)), x = unit(sub(at('body', [1, 0, 27], it), at('body', [0, 0, 27], it))), z = unit(sub(at('body', [0, 0, 28], it), at('body', [0, 0, 27], it)));
  const ring = (r, n = 56) => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * 2 * Math.PI; return add(add(c, x, Math.sin(a) * r), z, Math.cos(a) * r); });
  const warn = ease(t, 0.5, 1.3) * (t < CLAP ? 1 : 0);
  if (warn) { const [a, b] = ['handR', 'handL'].map((h) => at(h, HOLLOW, it)); line(fx, [a, b], 1 + 2 * warn, HOT, warn); fx.glow = [[a, 46 * warn, AMBER, 1], [b, 46 * warn, AMBER, 1]]; fx.sheet = [0.35, 0.65, 1].map((q) => ({ rows: ring(290 * q).map((v, i) => [v, ring(290 * q - 26)[i]]), hex: AMBER, k: 0.5 * warn })); }
  if (t > CLAP) { const a = t - CLAP, r = 20 + 270 * (a < 1.2 ? a / 1.2 : Math.min(1, Math.max(0, 1 - (a - 1.35) / 1.0))), k = 1 - ease(a, 2.2, 2.4), out = ring(r); line(fx, out, 3.4, AMBER, 1.5 * k); fx.sheet = [{ rows: out.map((v, i) => [ring(Math.max(1, r - 60))[i], v]), hex: AMBER, k: 1.3 * k }]; burst(fx, c, a, 80, 4, 0.8); }
  return shot([thing(it), me], add(p, [6, 20, 66]), add(p, [0, 10, -260]), 62, fx, [TITLE, 'The clap: a flat ring rolls out from its hands, and back to them. Leave its plane']);
}

// ---- the wheel: it spins with its arms out, and comes through you ----
const rolls = way([[0, [-90, 60, -760]], [1.4, [-30, 20, -520]], [2.6, [0, 0, -230]], [3.2, [6, 0, -60]], [3.8, [10, 6, 130]], [4.8, [20, 40, 420]]]);
const spin = (t) => 0.9 + 1.5 * Math.min(1.4, Math.max(0, t - 0.6)) + 0.75 * 0.8 * (1 - (1 - Math.min(1, Math.max(0, t - 2) / 0.8)) ** 2), wheeling = (t) => ({ ...facing(rolls(t), sub(rolls(t - 0.05), rolls(t + 0.05)), [0, 1, 0], { roll: spin(t) }), state: { ...flow([[0, READY], [0.9, WIDE], [4.0, WIDE], [4.8, SHUT]], t, KRAKEN3.base), heat: 0.7, beat: t * 4 } });
const meW = way([[0, [0, 0, 0]], [1.3, [0, 0, -16]], [2.1, [26, 56, -30]], [2.8, [40, 98, -50]], [3.8, [38, 94, -90]], [4.8, [20, 80, -150]]]);
export function wheel(t) {
  const fx = {}, it = wheeling(t), me = pilot(meW, t, fx, 1.5), p = meW(t), go = ease(t, 2.8, 3.8);
  for (const [k, q] of [['handR', [0, 0, 16]], ['handL', [0, 0, 16]], ['tipT', HEAD], ['tipB', HEAD]]) trail(fx, (u) => at(k, q, wheeling(u)), t, { long: 0.7, r: 2, from: 0.7 });
  yours(fx, meW, (f) => wheeling(f + 0.5).at, 0.4, 2.3, t);
  return shot([thing(it), me], add(p, [lerp(6, 30, go), lerp(20, 34, go), lerp(66, 120, go)]), add(p, [lerp(0, -30, go), 6, -260]), 64, fx, [TITLE, 'The wheel: arms out, it turns as it comes, then holds. Go between two of them']);
}

// ---- the thrown hand: on its own jet, after you ----
const holds = way([[0, [220, 40, -520]], [2, [60, 30, -400]], [4.8, [-160, 80, -480]]]), LET = 1.1, BACK = 4.1;
const letting = (t) => ({ ...facing(holds(t), [-0.25, 0.03, -1], [0.1, 1, 0]), state: { ...flow([[0, READY], [0.8, both('ready', 'ready', { crushL: [1.2, 0, 1.4, 0], heat: 0.9 })], [LET, both('ready', 'ready', { crushL: CRUSH.reach })], [2, READY], [5, READY]], t, KRAKEN3.base), beat: t * 4, lost: t > LET ? ['handL'] : [] } });
const hand0 = at('handL', [-1.6, 0, 8], { ...letting(LET), state: { ...letting(LET).state, lost: [] } });
const hunts = way([[LET, hand0], [1.8, [30, 34, -260]], [2.5, [-30, 20, -170]], [3.1, [-100, 30, -150]], [3.7, [-90, 50, -280]], [BACK, [-20, 50, -340]], [4.9, [60, 60, -380]]]);
const meH = way([[0, [0, 0, 0]], [1.4, [0, 0, -30]], [2.3, [34, -8, -50]], [3.0, [50, 10, -110]], [3.8, [10, 30, -190]], [4.9, [-40, 40, -270]]]);
export function thrownHand(t) {
  const fx = {}, it = letting(t), me = pilot(meH, t, fx, 1.5), things = [thing(it), me];
  if (t > LET) { const v = facing(hunts(t), sub(hunts(t - 0.05), hunts(t + 0.05)), [0, 1, 0]); things.push({ name: FLYER.name, ...v, state: { heat: 0.9 } }); trail(fx, hunts, t, { long: 0.6, from: LET, r: 3, k: 0.6 }); fx.glow.push([hunts(t), 60, AMBER, 0.4]); if (t > 3.3 && t < 3.95) fx.glow.push([hunts(t), 40, 0xbfe6ff, 0.9]); }
  yours(fx, meH, hunts, 2.4, 3.9, t, 0.09);
  const cam = shoulder(meH, (q) => mix3(letting(q).at, hunts(Math.max(LET, q)), 0.5 * ease(q, 1.2, 1.9)), t, { back: 76, up: 24 });
  return shot(things, cam.eye, cam.look, 62, fx, [TITLE, 'The thrown hand: it flies after you to shut on you. Fire into its hollow']);
}

// ---- its great move: the closing, on the run ----
const chase = way([[0, [40, 90, -640]], [1.3, [10, 30, -420]], [2.4, [16, 0, -280]], [3.2, [-30, 0, -215]], [4.0, [-110, 30, -190]], [5.2, [-340, 120, -300]]]), GRIP = 3.15;
const closing = (t) => ({ ...facing(chase(t), [0, 0.02, -1], [0.2, 1, 0], { roll: 0.35 * t }), state: { ...flow([[0, SHUT], [0.5, READY], [1.4, both('wide', 'wide', { heat: 1 })], [2.2, both('wide', 'wide', { heat: 1 })], [GRIP, both('hug', 'hug', { heat: 1 })], [3.8, both('hug', 'hug', { heat: 1 })], [4.4, SHUT], [5.4, SHUT]], t, KRAKEN3.base), beat: t * 4 } });
const meG = way([[0, [0, 0, 0]], [1.6, [0, 0, -20]], [2.4, [40, 36, -34]], [3.1, [120, 104, -56]], [4, [150, 130, -100]], [5.2, [150, 130, -190]]]);
export function theClosing(t) {
  const fx = {}, it = closing(t), me = pilot(meG, t, fx, 1 + 1.6 * ease(t, 1.7, 2.3)), p = meG(t), mouth = at('body', [0, 0, 10], it), out = at('body', [0, 0, 60], it), fire = ease(t, GRIP, GRIP + 0.15) * (1 - ease(t, 4.0, 4.3));
  (fx.glow ??= []).push([mouth, 30 + 50 * ease(t, 1.2, 3), HOT, 0.4 + ease(t, 1.2, 3)]);
  if (fire) for (let i = 0; i < 16; i++) { const u = (i + hash(i + Math.floor(t * 30), 3)) / 16; fx.glow.push([mix3(mouth, out, u), (12 + 40 * u) * fire, i % 3 ? AMBER : HOT, 0.9 * (1 - u * 0.7) * fire]); }
  if (t > 4.2) wash(fx, mouth, unit(sub(out, mouth)), t - 4.2, 1.3);
  return shot([thing(it), me], add(p, [lerp(6, 60, ease(t, 2, 3.2)), 24 + 20 * ease(t, 2, 3), lerp(66, 130, ease(t, 2, 3.2))]), add(p, [lerp(0, -110, ease(t, 2.1, 3.2)), lerp(10, -50, ease(t, 2.1, 3.2)), -200]), 64, fx, [TITLE, 'Its great move: four arms close, and it breathes fire between them. Out by a gap']);
}
// ---- on the sheet, not in the film: the long reach, and the ink ----
const REACH = [0.2, 0, -0.16], CURL = [0.62, 0, 1.45];
const reaches = (t) => ({ ...facing([60 - 40 * t, 10 + 10 * t, -330 + 30 * t], [0, 0.02, -1], [0.1, 1, 0], { roll: 1.3 }), state: { ...flow([[0, READY], [0.8, both('wide', 'ready', { longT: [0.75, 0, -0.1], longB: [0.75, 0, -0.1] })], [1.5, both('wide', 'ready', { longT: REACH, longB: REACH })], [2.6, both('wide', 'ready', { longT: CURL, longB: CURL, heat: 0.8 })], [4, READY]], t, KRAKEN3.base) } });
const meK = way([[0, [0, 0, 30]], [1.6, [-6, 0, -30]], [2.4, [-30, 44, -60]], [4, [-40, 90, -140]]]);
export function reach(t) { // the long arms go by you, one each side, and come back from behind
  const fx = {}, it = reaches(t), me = pilot(meK, t, fx, 1.5), p = meK(t);
  for (const k of ['tipT', 'tipB']) { trail(fx, (q) => at(k, HEAD, reaches(q)), t, { long: 0.8, from: 0.8, r: 1.8 }); fx.glow.push([at(k, HEAD, it), 30, AMBER, 0.8]); }
  return shot([thing(it), me], add(p, [150, 190, 170]), add(p, [0, -10, -110]), 60, fx, null);
}
const darts = way([[0, [-260, 40, -260]], [1, [-60, 20, -300]], [2, [150, 20, -360]], [4, [460, 60, -480]]]), meI = way([[0, [0, 0, 0]], [2, [0, 30, -70]], [4, [0, 60, -160]]]);
export function ink(t) { // a cloud left along its way; what is shot into it burns
  const fx = {}, it = { ...facing(darts(t), sub(darts(t + 0.1), darts(t - 0.1)), [0, 1, 0.3]), state: { ...SHUT, heat: 0.5 } }, me = pilot(meI, t, fx, 1.5), p = meI(t);
  fx.smoke = []; for (let i = 0; i < 26; i++) { const u = i / 25, q = darts(t - 0.35 - 1.5 * u), lit = Math.max(0, 1 - Math.abs(u - 0.55) * 3.2); fx.smoke.push([add(q, [(hash(i) - 0.5) * 50, (hash(i, 2) - 0.5) * 56, (hash(i, 4) - 0.5) * 50]), 46 + 40 * u, lit > 0.2 ? 0xb4602a : 0x3c3f45, 0.75, i]); if (lit) (fx.glow ??= []).push([add(q, [0, (hash(i, 7) - 0.5) * 40, 0]), 70 * lit, AMBER, 0.55 * lit]); }
  yours(fx, meI, (f) => darts(f - 1.1), 1.4, 2.6, t, 0.09);
  return shot([thing(it), me], add(p, [8, 26, 76]), add(p, [30, 10, -260]), 62, fx, null);
}
export const SCENES3 = [['E2: how it moves', 7, moves], ['E2: from outside', 3.4, movesOut], ['the clap', 4.4, clap], ['the wheel', 4.1, wheel], ['the thrown hand', 4.6, thrownHand], ['the closing', 4.7, theClosing]];
export const MODELS3 = [KRAKEN3, FLYER];
