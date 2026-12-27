// D1's way of moving and its attacks, each a scene told by the second: the film's, and where the sheet's pictures come from.
import { AMBER, HOT, add, burst } from './fx.js';
import { DART, EDGE1, HINGES, RAY1, SPAN } from './d1-ray.js';
import { flow } from './arms.js';
import { about, bolts, crescent, ease, facing, flown, glowing, lerp, line, shot, shoulder, trail, yours } from './flying.js';
import { clamp, rig } from './shapes.js';
import { mix3, pilot, sub, unit, way } from './shots.js';

const TITLE = 'D1. The Ray, its horns are its arms';
const at = rig(RAY1), thing = (o) => ({ name: RAY1.name, ...o });
const edge = (it, side) => EDGE1.map(([key, p]) => at(key + side, p, it));
const TIP = SPAN.at(-1).map((v, i) => v - (HINGES[1][i] ?? 0)).slice(0, 3), tip = (it, side) => at(`out${side}`, [TIP[0], TIP[1], SPAN.at(-1)[3] - HINGES[1][2]], it);
export const SHUT = { open: 0, bend: 0 }, ARMED = { open: 0.75, bend: 0.1 }, WIDE = { open: 1, bend: -0.4 }, CLOSED = { open: 0.45, bend: 1 };
const FLY = { ...SHUT, flap: 0.3, burn: 2, heat: 0.15 };

// ---- its way of moving: one long banked wheel, in, over your back and out below ----
export const me0 = (t) => [6 * Math.sin(t * 0.9), 4 * Math.sin(t * 0.7), -46 * t];
export const wheel = about(me0, way([[0, [430, 90, -640]], [1.1, [150, 50, -470]], [2.1, [-190, 10, -330]], [3.0, [-330, 0, -70]], [3.9, [-210, 30, 200]], [4.7, [40, 40, 250]], [5.5, [220, 80, 90]], [6.2, [150, 150, -70]], [6.8, [0, 150, -130]], [7.4, [-90, 60, -170]], [8.1, [-40, -60, -280]], [9.2, [160, -60, -560]]]));
const wheeling = (t) => ({ ...flown(wheel, t, { bank: 0.008 }), state: { ...FLY, beat: t * 2.2, lift: 0.25 * Math.sin(t * 1.3), openR: 0.35 * ease(t, 4.8, 5.8) * (1 - ease(t, 6.6, 7.6)), openL: 0.35 * ease(t, 4.8, 5.8) * (1 - ease(t, 6.6, 7.6)) } });
const wings = (fx, of, t, o) => { for (const s of ['R', 'L']) trail(fx, (q) => tip(of(q), s), t, o); };
export function moves(t) {
  const fx = {}, it = wheeling(t), me = pilot(me0, t, fx), { eye, look } = shoulder(me0, wheel, t);
  wings(fx, wheeling, t, { long: 1.3, r: 1.1 });
  return shot([thing(it), me], eye, look, 62, fx, [TITLE, 'It never stops: it wheels round you, over your back, and is gone below']);
}
export function movesOut(t) {
  const u = t + 3.2, fx = {}, it = wheeling(u), me = pilot(me0, u, fx), c = me0(u);
  wings(fx, wheeling, u, { long: 2.6, r: 1.6, n: 48 });
  return shot([thing(it), me], add(c, [430 - 30 * t, 300, 520]), add(c, [0, 20, -20]), 50, fx, [TITLE, 'The same turn from outside: its wing tips draw the line it flies']);
}

// ---- the drill: a gun pattern that turns ----
const line1 = (t) => [0, 16 + 150 * ease(t, 3.4, 5) ** 2, -1010 + 215 * t], drilling = (t) => ({ ...facing(line1(t), [0, 0.02 + 0.75 * ease(t, 3.5, 4.6), 1], [0, 1, 0], { roll: 1.5 * Math.max(0, t - 0.5) }), state: { ...FLY, flap: 0, heat: 0.2 + 0.6 * ease(t, 0.5, 1.1) } });
const DRILL = [];
for (let t = 1.0; t < 3.6; t += 0.085) { const it = drilling(t), f = unit([0, 0, 1]); for (const s of ['R', 'L']) for (const i of [6, 9, 12]) { const [key, p] = EDGE1[i]; DRILL.push({ t, from: at(key + s, p, it), dir: f }); } }
const meD = way([[0, [30, 6, 0]], [1.4, [10, 2, -10]], [2.4, [-8, 4, -40]], [3.4, [6, 0, -70]], [4.2, [0, -26, -120]], [5.2, [-10, -50, -190]]]);
export function drill(t) {
  const fx = {}, it = drilling(t), me = pilot(meD, t, fx, 1.2), p = meD(t), eye = add(p, [8, 18, 62]);
  bolts(fx, DRILL, t, eye, { speed: 400, life: 2.4, long: 34, r: 1.8 });
  yours(fx, meD, (f) => add(drilling(f + 0.6).at, [0, 0, 60]), 0.5, 3.2, t);
  return shot([thing(it), me], eye, add(p, [0, lerp(18, 60, ease(t, 3.4, 4.4)), -260]), 64, fx, [TITLE, 'The drill: it rolls as it fires, and the lanes turn with it. Stay in the core']);
}

// ---- the wing cut: an edge of light thrown off the wing as it banks ----
const CUTS = [1.35, 3.0], ground = way([[0, [470, 50, -430]], [1.35, [130, 34, -410]], [2.4, [-150, 40, -400]], [3.0, [-250, 60, -330]], [4, [-330, 120, -120]], [5.4, [-240, 200, 160]]]);
const cutting = (t) => { const steep = ease(t, 1.9, 2.9); return { ...facing(ground(t), mix3([-1, 0, 0.45], [-0.5, 0.25, 1], steep), mix3([-0.1, 1, 0.5], [0.95, 0.42, 0.1], steep)), state: { ...FLY, flap: 0.1, heat: 0.2 } }; };
const CUT = CUTS.map((t, i) => ({ t, pts: edge(cutting(t), i ? 'R' : 'L') }));
const meC = way([[0, [0, 0, 0]], [1.6, [0, 0, -30]], [2.6, [-4, -48, -56]], [3.4, [10, -44, -80]], [4.3, [92, -30, -104]], [5.4, [140, -20, -140]]]);
const CUTWAY = CUT.map(({ pts, t }, i) => unit(sub(meC(t + 0.25), pts[8])).map((v) => v * (i ? 300 : 290)));
export function wingCut(t) {
  const fx = {}, it = cutting(t), me = pilot(meC, t, fx, 1.6), cam = shoulder(meC, (q) => mix3(cutting(q).at, [-80, 20, -400], 0.35), t, { back: 74, up: 24 });
  CUT.forEach((c, i) => { glowing(fx, edge(it, i ? 'R' : 'L'), ease(t, c.t - 0.9, c.t) * (t < c.t ? 1 : 0)); crescent(fx, c.pts, CUTWAY[i], t - c.t, { r: 3, k: 1 - ease(t, c.t + 1.7, c.t + 2.3), spread: 0.3, eye: cam.eye }); });
  return shot([thing(it), me], cam.eye, cam.look, 64, fx, [TITLE, 'The wing cut: the edge lights, and flies. Flat: go under. Steep: go round']);
}

// ---- the noose: its own wake, drawn round you and then tight ----
const NOOSE = { from: 0.2, shut: 3.0, tight: 4.7 }, ringAt = (a, r) => [Math.sin(a) * r, -8 + 10 * Math.sin(a), -Math.cos(a) * r - 70], angle = (t) => -0.9 + ((t - 0.2) / 2.8) * 2 * Math.PI;
const looping = (t) => { const u = Math.min(t, NOOSE.shut + 3), r = t < NOOSE.shut ? 250 : 250 + 260 * ease(t, NOOSE.shut, 5.2) ** 2, p = (q) => { const [x, y, z] = ringAt(angle(q), r); return [x, y + 60 * Math.max(0, q - NOOSE.shut) ** 2, z]; }; return { ...flown(p, u, { bank: 0.006 }), state: { ...FLY, beat: t * 2, heat: 0.4 } }; };
const meN = way([[0, [0, 0, 0]], [2, [10, -4, -50]], [3.2, [6, -2, -76]], [4.1, [0, 40, -90]], [4.8, [-6, 110, -106]], [5.6, [-10, 190, -130]]]);
export function noose(t) {
  const fx = {}, it = looping(t), me = pilot(meN, t, fx, 1.5), r = 250 * (1 - 0.86 * ease(t, NOOSE.shut + 0.1, NOOSE.tight)), end = clamp((t - NOOSE.from) / (NOOSE.shut - NOOSE.from)), n = 64, k = 1 - ease(t, 4.8, 5.5);
  const pts = Array.from({ length: Math.max(2, Math.round(n * end) + 1) }, (_, i) => ringAt(angle(NOOSE.from + ((NOOSE.shut - NOOSE.from) * Math.min(i / n, end))), r));
  if (t > NOOSE.from) { line(fx, pts, 2.2, AMBER, 1.3 * k); (fx.sheet ??= []).push({ rows: pts.map((p) => [add(p, [0, -16, 0]), add(p, [0, 16, 0])]), hex: AMBER, k: 1.1 * k }); }
  if (t > NOOSE.tight) burst(fx, ringAt(0, 0), t - NOOSE.tight, 90, 3);
  return shot([thing(it), me], [150 - 20 * t, 300, 350], [0, 10 + 14 * t, -80], 50, fx, [TITLE, 'The noose: a line of fire drawn round you, then pulled tight. Climb or dive']);
}

// ---- the breach: from under you ----
const meB = way([[0, [-10, 0, 90]], [1.3, [-4, 2, 20]], [2.1, [40, 8, -30]], [2.9, [120, 16, -84]], [4.4, [190, 30, -190]]]);
const rise = way([[0, [-60, -640, -40]], [1.0, [-20, -430, -20]], [1.9, [0, -190, -10]], [2.6, [0, 40, -14]], [3.3, [-20, 250, -40]], [4.4, [-120, 470, -170]]]);
const breaching = (t) => ({ ...facing(rise(t), sub(rise(t + 0.06), rise(t - 0.06)), [1, 0.1, 0.35]), state: { ...flow([[0, { ...FLY, open: 1, bend: 0.15, lift: -0.6, flap: 0 }], [2.15, { ...FLY, open: 1, bend: 0.15, lift: -0.6, flap: 0 }], [2.55, { ...FLY, ...CLOSED, lift: -0.9, flap: 0 }], [3.4, { ...FLY, ...SHUT, flap: 0 }], [4.6, { ...FLY, ...SHUT, flap: 0.2 }]], t, RAY1.base), heat: 0.6, burn: 3 } });
export function breach(t) {
  const fx = {}, it = breaching(t), me = pilot(meB, t, fx, 1 + 1.6 * ease(t, 1.1, 1.8)), warn = ease(t, 0.1, 0.9) * (1 - ease(t, 1.9, 2.3));
  for (const s of ['R', 'L']) trail(fx, (q) => tip(breaching(q), s), t, { long: 1.1, r: 1.5 });
  if (warn > 0) { const low = at('body', [0, 0, -9], it); (fx.glow ??= []).push([low, 120, AMBER, 0.9 * warn]); for (let i = 1; i < 12; i++) fx.glow.push([mix3(low, [0, 20, -14], i / 12), 60 - 3 * i, AMBER, 0.3 * warn]); fx.glow.push([[0, -14, -14], 46, AMBER, 0.7 * warn]); }
  if (t > 2.42) burst(fx, [0, 10, -14], t - 2.42, 70, 5, 0.9);
  return shot([thing(it), me], [250, 70 + 12 * t, 230], [10, lerp(-60, 70, ease(t, 1.2, 3)), -20], 58, fx, [TITLE, 'The breach: a light grows under you, and it comes up through it. Break aside']);
}

// ---- the tail: a spear at who sits behind it; cracked, its head comes after you ----
const lead = way([[0, [30, 26, -190]], [1.3, [0, 30, -310]], [2.6, [-80, 40, -470]], [3.8, [-280, 60, -560]], [5, [-460, 100, -520]]]);
const leading = (t) => ({ ...flown(lead, t, { bank: 0.006 }), state: flow([[0, FLY], [0.4, FLY], [1.1, { ...FLY, cock: 1, sway: 0.7 }], [1.32, { ...FLY, cock: -0.1, sway: -1 }], [1.9, FLY], [5, FLY]], t, RAY1.base) });
const OFF = 1.3, meT = way([[0, [0, 0, 0]], [1.3, [0, 0, -60]], [2.2, [60, 10, -100]], [3.1, [90, 30, -190]], [4.0, [30, 40, -270]], [5, [-60, 50, -350]]]);
const off = at('tail2', [0, 0, 16], leading(OFF)), dart = way([[OFF, off], [1.9, [10, 40, -230]], [2.5, [-50, 44, -120]], [3.0, [-60, 30, -110]], [3.5, [0, 36, -210]], [3.9, [50, 42, -300]], [4.4, [40, 44, -360]]]), HIT = 4.0;
export function tail(t) {
  const fx = {}, it = leading(t), me = pilot(meT, t, fx, 1.4), gone = t > OFF, live = gone && t < HIT, things = [thing({ ...it, state: { ...it.state, lost: gone ? ['spear'] : [] } }), me];
  if (live) { things.push({ name: DART.name, ...flown(dart, t, { bank: 0.02 }), scale: 1.2 }); trail(fx, dart, t, { long: 0.9, from: OFF, r: 1.3 }); fx.glow.push([dart(t), 26, HOT, 0.8]); }
  else if (!gone) fx.glow.push([at('spear', [0, 0, 9], it), 30 * ease(t, 0.4, 1.1), HOT, 1.2]);
  yours(fx, meT, (f) => (f < 1.2 ? leading(f + 0.4).at : dart(Math.min(HIT, f + 0.15))), 0, HIT, t, t < 1.6 ? 0.12 : 0.1);
  if (t > HIT) burst(fx, dart(HIT), t - HIT, 34, 8);
  const cam = shoulder(meT, (q) => mix3(leading(q).at, dart(clamp(q, OFF, HIT)), 0.45 * ease(q, 1.3, 1.9)), t, { back: 70, up: 22 });
  return shot(things, cam.eye, cam.look, 62, fx, [TITLE, 'Behind it: the tail cracks, and its head hunts you. Shoot it down']);
}

// ---- its great move: it rolls on its side, and wings and horns shut round you as it goes by ----
const comes = way([[0, [150, 130, -960]], [1.2, [60, 50, -640]], [2.2, [6, 8, -350]], [3.0, [0, 0, -100]], [3.7, [-10, -6, 130]], [5.2, [-60, 60, 560]]]), CLOSE = 2.98;
const wrapping = (t) => ({ ...flown(comes, t, { bank: 0, roll: 1.45 * ease(t, 0.5, 1.7) }), state: { ...flow([[0, { ...FLY, flap: 0.2 }], [0.7, { ...FLY, flap: 0 }], [1.7, { ...FLY, ...WIDE, flap: 0, lift: 0.7 }], [2.5, { ...FLY, ...WIDE, flap: 0, lift: 0.7 }], [CLOSE + 0.05, { ...FLY, ...CLOSED, flap: 0, cup: 1 }], [3.7, { ...FLY, ...CLOSED, flap: 0, cup: 0.9 }], [4.8, FLY], [5.4, FLY]], t, RAY1.base), heat: 0.2 + 0.7 * ease(t, 0.6, 1.8) } });
const meW = way([[0, [0, 0, 0]], [1.5, [0, 0, -26]], [2.2, [30, 4, -40]], [3.0, [128, 10, -66]], [3.8, [170, 14, -110]], [5.2, [150, 20, -210]]]);
export function wrap(t) {
  const fx = {}, it = wrapping(t), me = pilot(meW, t, fx, 1 + 1.5 * ease(t, 1.7, 2.3)), heat = ease(t, 0.7, 1.8) * (1 - ease(t, 3.2, 3.8));
  for (const s of ['R', 'L']) { glowing(fx, edge(it, s), 0.8 * heat); trail(fx, (q) => tip(wrapping(q), s), t, { long: 0.8, r: 1.6 }); }
  if (t > CLOSE) burst(fx, [0, 0, -88], t - CLOSE, 100, 6);
  const p = meW(t), look = add(p, [lerp(0, -110, ease(t, 2.2, 3.2)), 18, lerp(-260, 60, ease(t, 2.6, 3.9))]);
  return shot([thing(it), me], add(p, [lerp(6, 120, ease(t, 2.0, 3.2)), 24 + 26 * ease(t, 2, 3), lerp(66, 90, ease(t, 2, 3))]), look, 64, fx, [TITLE, 'Its great move: it shuts round you as it goes by. Get out of its plane']);
}
export const SCENES1 = [['D1: how it moves', 7.3, moves], ['D1: from outside', 3.4, movesOut], ['the drill', 4.4, drill], ['the wing cut', 5, wingCut], ['the noose', 4.8, noose], ['the breach', 4.2, breach], ['the tail', 4.7, tail], ['the wrap', 4.6, wrap]];
export const MODELS1 = [RAY1, DART];
