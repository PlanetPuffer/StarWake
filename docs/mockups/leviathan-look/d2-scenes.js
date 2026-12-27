// D2's way of moving and its attacks, each a scene told by the second (see d1-scenes.js).
import { AMBER, HOT, add, burst } from './fx.js';
import { EDGE2, LOOSE, RAY2B } from './d2-ray.js';
import { flow } from './arms.js';
import { about, crescent, ease, facing, flown, glowing, lerp, line, shot, shoulder, trail, yours } from './flying.js';
import { rig } from './shapes.js';
import { mix3, pilot, sub, unit, way } from './shots.js';

export const TITLE = 'D2. The Ray, its wings are its arms';
const at = rig(RAY2B), thing = (o) => ({ name: RAY2B.name, ...o }), edge = (it, side) => EDGE2.map((p) => at(`blade${side}`, p, it)), tip = (it, side) => at(`blade${side}`, EDGE2.at(-1), it);
export const SPREAD = 0.42, REACH = 0.72; // its blades straight out to the sides; reaching
const FLY = { open: 0, flap: 0.3, burn: 2, heat: 0.15 };
const wings = (fx, of, t, o) => { for (const s of ['R', 'L']) trail(fx, (q) => tip(of(q), s), t, o); };

// ---- its way of moving: long swoops across you, from height to depth, a half roll at the top of each, a blade out on the inside of the turn ----
const me0 = (t) => [5 * Math.sin(t * 0.8), 4 * Math.sin(t * 0.6), -46 * t];
const swoop = about(me0, way([[0, [-480, 190, -520]], [1.1, [-150, 40, -420]], [2.0, [140, -60, -300]], [2.8, [310, 50, -110]], [3.6, [230, 190, 60]], [4.4, [20, 170, 120]], [5.1, [-120, 40, 10]], [5.8, [-130, -70, -160]], [6.6, [40, -40, -320]], [7.8, [360, 160, -520]]]));
const swooping = (t) => ({ ...flown(swoop, t, { bank: 0.01 }), state: { ...FLY, beat: t * 2.4, openL: 0.55 * ease(t, 3.9, 4.7) * (1 - ease(t, 5.4, 6.2)), openR: 0.45 * ease(t, 1.2, 1.9) * (1 - ease(t, 2.6, 3.2)) } });
export function moves(t) {
  const fx = {}, it = swooping(t), me = pilot(me0, t, fx), { eye, look } = shoulder(me0, swoop, t);
  wings(fx, swooping, t, { long: 1.1, r: 1.1 });
  return shot([thing(it), me], eye, look, 62, fx, [TITLE, 'It swoops, high to low and up again, and reaches out a blade as it turns']);
}
export function movesOut(t) {
  const u = t + 2.6, fx = {}, it = swooping(u), me = pilot(me0, u, fx), c = me0(u);
  wings(fx, swooping, u, { long: 2.4, r: 1.6, n: 48 });
  return shot([thing(it), me], add(c, [-420 + 20 * t, 200, 430]), add(c, [10, 30, -60]), 50, fx, [TITLE, 'From outside: shut, a blade is only a seam in the front of its wing']);
}

// ---- the long cut: a line drawn across your way, which opens ----
const across = way([[0, [520, 40, -330]], [1.2, [160, 6, -300]], [2.2, [-190, 0, -300]], [3.2, [-430, 40, -400]], [4.8, [-640, 160, -640]]]);
const DRAWN = [0.5, 2.0], SPLIT = 2.6, slicing = (t) => ({ ...facing(across(t), sub(across(t + 0.06), across(t - 0.06)), [0, 1, 0.25]), state: { ...FLY, flap: 0.05, openL: 0.6 * ease(t, 0, 0.45) * (1 - ease(t, 2.2, 2.8)), heat: 0.4 } });
const meL = way([[0, [0, 0, 60]], [1.4, [0, 0, 0]], [2.3, [0, 14, -50]], [3.0, [0, 72, -110]], [3.7, [0, 84, -190]], [4.8, [0, 60, -300]]]);
export function longCut(t) {
  const fx = {}, it = slicing(t), me = pilot(meL, t, fx, 1.5), end = Math.min(t, DRAWN[1]), n = 30;
  if (t > DRAWN[0]) {
    const pts = Array.from({ length: n + 1 }, (_, i) => tip(slicing(lerp(DRAWN[0], end, i / n)), 'L')), wide = 34 * ease(t, SPLIT, SPLIT + 0.25) * (1 - ease(t, 4.2, 4.7)), k = 1 - ease(t, 4.3, 4.8);
    if (wide < 1) line(fx, pts, t > DRAWN[1] ? 1.1 + 1.4 * ease(t, 2.1, SPLIT) : 1.1, HOT, 1.2 * k);
    else {
      const h = (i) => wide * Math.sin((Math.PI * (i + 0.6)) / (n + 1.2)) ** 0.5, up = pts.map((p, i) => add(p, [0, h(i), 0])), low = pts.map((p, i) => add(p, [0, -h(i), 0]));
      line(fx, up, 1.8, AMBER, 1.3 * k); line(fx, low, 1.8, AMBER, 1.3 * k); fx.sheet = [{ rows: pts.map((_, i) => [low[i], up[i]]), hex: AMBER, k: 1.8 * k }, { rows: pts.map((_, i) => [mix3(low[i], up[i], 0.25), mix3(low[i], up[i], 0.75)]), hex: HOT, k: 1.4 * k }];
    }
  }
  const p = meL(t);
  return shot([thing(it), me], add(p, [6, 20, 66]), add(p, [lerp(30, -30, ease(t, 0, 3)), 12, -260]), 64, fx, [TITLE, 'The long cut: a blade draws a line across your way, and the line splits open']);
}

// ---- the thrown blade: out wide, round, and home from behind you ----
const passes = way([[0, [-330, 60, -520]], [1.2, [-120, 40, -400]], [2.4, [110, 46, -330]], [3.6, [330, 70, -260]], [5, [520, 120, -110]]]), GO = 1.3, HOME = 4.4;
const throwing = (t) => ({ ...flown(passes, t, { bank: 0.01 }), state: { ...flow([[0, FLY], [0.8, { ...FLY, openR: 0.1 }], [GO, { ...FLY, openR: 0.66, heat: 0.6 }], [2, { ...FLY, openR: 0.4 }], [HOME, { ...FLY, openR: 0.42 }], [4.9, FLY]], t, RAY2B.base), lost: t > GO && t < HOME ? ['bladeR'] : [] } });
const root = (t) => at('bladeR', [11, 0, 4], { ...throwing(t), state: { ...throwing(t).state, lost: [] } });
const thrown = way([[GO, root(GO)], [2.0, [-190, 22, -190]], [2.6, [-250, 14, 20]], [3.2, [-90, 14, 120]], [3.75, [110, 26, 0]], [HOME, root(HOME)]]);
const meR = way([[0, [0, 0, 0]], [1.6, [0, 2, -40]], [2.7, [0, 4, -70]], [3.3, [0, -34, -100]], [3.9, [10, -50, -140]], [5, [20, -40, -210]]]);
export function thrownBlade(t) {
  const fx = {}, it = throwing(t), me = pilot(meR, t, fx, 1.4), things = [thing(it), me];
  if (t > GO && t < HOME) {
    things.push({ name: LOOSE.name, at: thrown(t), yaw: 9 * (t - GO), pitch: 0.1, state: { heat: 0.9 } });
    trail(fx, thrown, t, { long: 0.7, from: GO, r: 2 });
    line(fx, Array.from({ length: 30 }, (_, i) => thrown(lerp(t, HOME, i / 29))), 0.7, AMBER, 0.3);
    fx.glow.push([thrown(t), 60, AMBER, 0.5]);
  }
  yours(fx, meR, (f) => throwing(f + 0.4).at, 2.0, 4.6, t);
  return shot(things, [230 - 20 * t, 210, 300], [-20, 0, -130], 58, fx, [TITLE, 'The thrown blade: it goes wide round you and home again, from behind']);
}

// ---- the cross: blades crossed, it drinks your fire, and flings it back ----
const nears = way([[0, [60, 90, -760]], [1.4, [20, 30, -500]], [2.6, [0, 10, -330]], [3.5, [120, 70, -190]], [4.6, [360, 190, -60]]]), FLING = 2.55;
const crossing = (t) => ({ ...facing(nears(t), mix3([0, -0.03, 1], [0.8, 0.35, 0.6], ease(t, 2.7, 3.6)), [0.5 * ease(t, 2.7, 3.4), 1, 0]), state: flow([[0, FLY], [0.3, FLY], [1.1, { ...FLY, open: 0.94, flap: 0 }], [FLING - 0.2, { ...FLY, open: 0.97, flap: 0, heat: 1 }], [FLING + 0.2, { ...FLY, open: SPREAD, flap: 0, heat: 0.6 }], [3.6, FLY], [5, FLY]], t, RAY2B.base) });
const meX = way([[0, [0, 0, 0]], [1.5, [0, 0, -20]], [2.6, [-4, 0, -40]], [3.2, [-58, 52, -66]], [4.6, [-60, 40, -150]]]);
const X = [[1, 1], [-1, 1]].map(([a, b]) => Array.from({ length: 17 }, (_, i) => { const u = (i / 16) * 2 - 1; return add(nears(FLING), [a * u * 70, b * u * 70, 170 - 26 * u * u]); })); // the two arms of it, aslant
export function theCross(t) {
  const fx = {}, it = crossing(t), me = pilot(meX, t, fx, 1.5), p = meX(t), fed = ease(t, 1.0, FLING - 0.1) * (t < FLING ? 1 : 0), head = at('body', [0, 0, -26], it);
  yours(fx, meX, () => add(head, [0, 4, 20]), 0.7, 2.4, t, 0.09);
  for (const s of ['R', 'L']) glowing(fx, edge(it, s), fed, fed > 0.8 ? HOT : AMBER);
  if (fed) fx.glow.push([head, 34 + 40 * fed, HOT, 0.8 * fed]);
  X.forEach((pts) => crescent(fx, pts, unit(sub(meX(FLING + 0.5), nears(FLING))).map((v) => v * 270), t - FLING, { spread: 0.45, r: 3, k: 1 - ease(t, 4, 4.5) }));
  return shot([thing(it), me], add(p, [6, 20, 66]), add(p, [lerp(0, 60, ease(t, 2.9, 4)), 16, -260]), 62, fx, [TITLE, 'The cross: its shut blades drink your fire, and fling it back. Sit in a quarter']);
}

// ---- its great move: the shears ----
const comes = way([[0, [-160, 150, -980]], [1.2, [-60, 60, -680]], [2.2, [-6, 10, -400]], [3.0, [0, 0, -190]], [3.6, [0, -10, 30]], [5.2, [60, 60, 560]]]), SHUT = 2.95;
const shearing = (t) => ({ ...flown(comes, t, { bank: 0, roll: 0.75 * ease(t, 0.6, 1.8) }), state: flow([[0, FLY], [0.6, FLY], [1.7, { ...FLY, open: 0.56, flap: 0, heat: 0.8 }], [2.6, { ...FLY, open: 0.6, flap: 0, heat: 1 }], [SHUT, { ...FLY, open: 0.98, flap: 0, heat: 1 }], [3.6, { ...FLY, open: 0.98, flap: 0 }], [4.6, FLY], [5.4, FLY]], t, RAY2B.base) });
const meS = way([[0, [0, 0, 0]], [1.6, [0, 0, -30]], [2.3, [-20, 22, -44]], [3.0, [-76, 82, -70]], [3.8, [-104, 110, -110]], [5.2, [-100, 120, -200]]]);
export function shears(t) {
  const fx = {}, it = shearing(t), me = pilot(meS, t, fx, 1 + 1.4 * ease(t, 1.7, 2.3)), lit = ease(t, 0.8, 1.7) * (1 - ease(t, 3.1, 3.6)), p = meS(t);
  for (const s of ['R', 'L']) { glowing(fx, edge(it, s), lit); const q = tip(it, s), f = unit(sub(at('body', [0, 0, -40], it), at('body', [0, 0, 0], it))); if (t < SHUT) line(fx, [q, add(q, f, 420)], 0.8, AMBER, 0.5 * lit); trail(fx, (u) => tip(shearing(u), s), t, { long: 0.5, r: 1.6 }); }
  if (t > SHUT) { const c = at('bladeR', EDGE2[8], shearing(SHUT)); burst(fx, c, t - SHUT, 80, 6); }
  return shot([thing(it), me], add(p, [lerp(6, -60, ease(t, 2.2, 3.2)), 22 + 30 * ease(t, 2.2, 3), lerp(66, 96, ease(t, 2, 3))]), add(p, [lerp(0, 90, ease(t, 2.2, 3.2)), lerp(16, -40, ease(t, 2.2, 3.2)), lerp(-260, 0, ease(t, 2.7, 3.9))]), 64, fx, [TITLE, 'Its great move: the shears. Two lines show their plane: be over it or under it']);
}
export const SCENES2 = [['D2: how it moves', 7, moves], ['D2: from outside', 3.6, movesOut], ['the long cut', 4.6, longCut], ['the thrown blade', 4.9, thrownBlade], ['the cross', 4.4, theCross], ['the shears', 4.9, shears]];
export const MODELS2 = [RAY2B, LOOSE];
