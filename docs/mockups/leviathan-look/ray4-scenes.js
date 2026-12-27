// How the fourth round's Ray flies and fights, each a scene told by the second: the film's, and where the sheet's pictures
// come from. Nothing of it leaves its body: every attack is its guns, its horns, its tail's eye, or the way it flies.
import { flow } from './arms.js';
import { me0, wheel } from './d1-scenes.js';
import { ease, facing, flown, lerp, line, shot, shoulder, trail } from './flying.js';
import { AMBER, FIRE, HOT, add, burst, ray } from './fx.js';
import { EYE, GUN, POINT, PORTS, RAY4, TIP } from './ray4.js';
import { clamp, rig } from './shapes.js';
import { len, mix3, pilot, sub, unit, way } from './shots.js';

const at = rig(RAY4), thing = (o) => ({ name: RAY4.name, ...o }), SIDES = ['R', 'L'];
const port = (it, side, i) => at(PORTS[i][0] + side, PORTS[i][1], it), eyeOf = (it) => at(...EYE, it), gun = (it, side) => at(GUN[0] + side, GUN[1], it), tip = (it, side) => at(TIP[0] + side, TIP[1], it);
const glow = (fx, ...g) => (fx.glow ??= []).push(g);
export const SHUT = { open: 0, bend: 0 }, READY = { open: 0.6, bend: 0.3 }, WIDE = { open: 1, bend: -0.3 }, CLOSED = { open: 0.3, bend: 1 };
const FLY = { ...SHUT, flap: 0.4, burn: 2, heat: 0.15 }, OVER = { cock: 1, spread: 1 };

// ---- its fire: the game's own bolts and beams ----
/** `list` of { t, from, dir } as bolts in the air at `t`. */
function fly(fx, list, t, eye, { speed = 330, life = 2.6, wide = 7, long = 30 } = {}) {
  for (const s of list) {
    const a = t - s.t;
    if (a < 0 || a > life) continue;
    const q = add(s.from, s.dir, speed * a), off = len(sub(q, eye));
    if (off > 40) { const near = clamp(off / 260, 0.3, 1); (fx.bolt ??= []).push([q, s.dir, wide * near, long * near, FIRE, clamp((life - a) * 4) * (0.4 + 0.6 * near)]); }
    if (a < 0.1) glow(fx, s.from, 17, HOT, 1.5 * (1 - a / 0.1));
  }
}
/** Your own guns on `mark(t)` from `t0` to `t1`, as the game draws them. */
function yours(fx, me, mark, t0, t1, t, step = 0.12) {
  for (let f = t0; f < t1; f += step) {
    const from = me(f), way = sub(mark(f), from), d = unit(way), time = len(way) / 700, a = t - f;
    if (a > 0.03 && a < time) (fx.bolt ??= []).push([add(from, d, 700 * a), d, 1.6, 15, 0x7fe6ff, 0.8]);
    if (a > time && a < time + 0.14) glow(fx, mark(f), 9, 0xbfe6ff, 0.9 * (1 - (a - time) / 0.14));
  }
}
/** A gun's mouth, lit `k`. */
const mouth = (fx, p, k, r = 9) => { if (k > 0.02) { glow(fx, p, r * (0.8 + 0.7 * k), AMBER, 1.1 * k); glow(fx, p, r * 0.42, HOT, 1.6 * k); } };
/** The tail's eye gathering light: sparks drawn in to it from between its fins. */
function gather(fx, it, k, t) {
  if (k <= 0) return;
  const p = eyeOf(it);
  glow(fx, p, 10 + 26 * k, AMBER, 1.1 * k); glow(fx, p, 5 + 7 * k, HOT, 2 * k);
  for (let i = 0; i < 14; i++) { const u = (t * 1.7 + i / 14) % 1, d = ray(i, 4), q = add(p, d, 44 * (1 - u)); (fx.beam ??= []).push([q, add(q, d, 7 * (1 - u)), 0.5, AMBER, 1.2 * k * u]); }
}
/** A burning beam from `a` to `b`, `k` of its strength; what shines at its mouth. */
function lance(fx, a, b, r, k, t) { if (k <= 0) return; (fx.lance ??= []).push([a, b, r * (0.5 + 0.5 * k), FIRE, k, t]); glow(fx, a, r * 4.6, AMBER, 1.2 * k); glow(fx, a, r * 1.9, HOT, 2 * k); }
/** Where it will go: the game's aim line, thin and steady. */
const aim = (fx, a, b, k) => (fx.beam ??= []).push([a, b, 0.35, FIRE, 0.6 * k]);
/** Your own wake, where you are seen from far off. */
const mine = (fx, me, t, k = 0.8) => trail(fx, me, t, { hex: 0x5fc0ff, r: 0.7 * k, k, long: 0.7 });
/** `me` for the camera: it rises and sinks only `k` as much (`side`: and moves aside so), so that a way out is seen. */
const calm = (me, k = 0.2, side = 1) => (t) => { const [x, y, z] = me(t); return [x * side, y * k, z]; };
const wakes = (fx, of, t, o) => { for (const s of SIDES) trail(fx, (q) => tip(of(q), s), t, { r: 0.8, k: 0.6, ...o }); };

// ---- its way of moving: D1's wheel, in, over your back and out below ----
const peek = (t) => 0.4 * ease(t, 4.8, 5.8) * (1 - ease(t, 6.6, 7.6));
const wheeling = (t) => ({ ...flown(wheel, t, { bank: 0.008 }), state: { ...FLY, flap: 0.6, beat: t * 2.3, lift: 0.22 * Math.sin(t * 1.3), open: peek(t), bend: peek(t), sway: 0.5 * Math.sin(t * 1.1) } });
export function moves(t) {
  const fx = {}, it = wheeling(t), me = pilot(me0, t, fx), cam = shoulder(me0, wheel, t, { back: 66, up: 26 }); mine(fx, me0, t, 0.5);
  wakes(fx, wheeling, t, { long: 1.1 });
  return shot([thing(it), me], cam.eye, cam.look, 62, fx, ['The Ray', 'It never stops: round you, over you, away below you']);
}
export function movesOut(t) {
  const u = t + 3.2, fx = {}, it = wheeling(u), me = pilot(me0, u, fx), c = me0(u);
  wakes(fx, wheeling, u, { long: 2.4, n: 46 });
  return shot([thing(it), me], add(c, [430 - 30 * t, 300, 520]), add(c, [0, 20, -20]), 50, fx, ['The Ray', 'The same turn, seen from outside']);
}

// ---- 1, the ripple: a wing's guns, root to tip, one of them dark ----
const RIPPLES = [{ side: 'R', t: 1.0, dark: 3 }, { side: 'L', t: 2.7, dark: 4 }];
const onIt = way([[0, [250, 90, -600]], [1.2, [90, 60, -520]], [2.6, [-110, 70, -450]], [3.8, [-190, 120, -300]], [5.4, [-120, 190, 20]]]);
const meR = way([[0, [0, 0, 0]], [1.4, [0, 0, -40]], [2.1, [-26, 4, -62]], [2.9, [-22, 4, -86]], [3.7, [34, 6, -112]], [4.4, [40, 10, -136]], [5.4, [20, 20, -170]]]);
const rippling = (t) => ({ ...facing(onIt(t), unit(sub(meR(t), onIt(t))), unit([0.35 * Math.cos(t * 0.9), 1, 0.2])), state: { ...FLY, flap: 0.25, beat: t * 2, heat: 0.25, liftR: 0.3 * ease(t, 0.2, 1) * (1 - ease(t, 1.8, 2.4)), liftL: 0.3 * ease(t, 1.9, 2.7) * (1 - ease(t, 3.4, 4)) } });
const STEP = 0.075, RIPPLE = RIPPLES.flatMap(({ side, t: t0, dark }) => PORTS.flatMap((_, i) => {
  if (i === dark) return [];
  const goal = add(meR(t0 + 1.35), [(side === 'R' ? -1 : 1) * (i - dark) * 34, 0, 0]); // (it faces you: its right is your left)
  return Array.from({ length: 7 }, (_, n) => { const t = t0 + i * STEP + n * 0.1, from = port(rippling(t), side, i); return { t, from, dir: unit(sub(goal, from)) }; });
}));
export function ripple(t) {
  const fx = {}, it = rippling(t), me = pilot(meR, t, fx, 1.4), cam = shoulder(meR, (q) => add(onIt(q), [0, -30, 0]), t, { back: 86, up: 34 });
  for (const { side, t: t0, dark } of RIPPLES) PORTS.forEach((_, i) => { if (i !== dark) mouth(fx, port(it, side, i), ease(t, t0 - 0.9 + i * STEP, t0 - 0.75 + i * STEP) * (1 - ease(t, t0 + 0.65 + i * STEP, t0 + 0.8 + i * STEP))); });
  fly(fx, RIPPLE, t, cam.eye);
  yours(fx, meR, (f) => rippling(f + 0.6).at, 0, 1.6, t);
  return shot([thing(it), me], cam.eye, cam.look, 60, fx, ['The ripple', 'Its guns fire from root to tip. One stays dark: go there']);
}

// ---- 2, the drill: both wings fire as it rolls ----
const straight = (t) => [0, 16 + 150 * ease(t, 3.2, 4.8) ** 2, -1000 + 225 * t], drilling = (t) => ({ ...facing(straight(t), [0, 0.02 + 0.75 * ease(t, 3.3, 4.4), 1], [0, 1, 0], { roll: 1.7 * Math.max(0, t - 0.4) }), state: { ...FLY, flap: 0, fold: 0.15, heat: 0.4 } });
const DRILL = [];
for (let t = 0.9; t < 3.2; t += 0.1) { const it = drilling(t); for (const s of SIDES) for (const i of [2, 4, 6]) DRILL.push({ t, from: port(it, s, i), dir: [0, 0, 1] }); }
const meD = way([[0, [34, 10, 0]], [1.2, [10, 14, -10]], [2.4, [-4, 16, -40]], [3.2, [2, 10, -70]], [4.0, [0, -26, -120]], [5.0, [-10, -50, -190]]]);
export function drill(t) {
  const fx = {}, it = drilling(t), me = pilot(meD, t, fx, 1.2), p = meD(t), eye = add(p, [6, 11, 76]);
  for (const s of SIDES) for (const i of [2, 4, 6]) mouth(fx, port(it, s, i), ease(t, 0.1, 0.8) * (1 - ease(t, 3.2, 3.5)), 11);
  fly(fx, DRILL, t, eye, { speed: 380, wide: 8, long: 34 });
  yours(fx, meD, (f) => add(drilling(f + 0.6).at, [0, 0, 60]), 0.5, 3, t);
  return shot([thing(it), me], eye, add(p, [0, lerp(8, 60, ease(t, 3.2, 4.2)), -260]), 64, fx, ['The drill', 'It rolls as it fires. Stay in the middle of the turn']);
}

// ---- 3, the cross: both wings forward, two walls that go through one another ----
const CROSS = [[1.1, 0], [1.95, 24], [2.8, 0]], glide = way([[0, [120, 40, -560]], [1.2, [40, 26, -500]], [2.8, [-40, 30, -440]], [3.8, [-70, 80, -330]], [5, [-90, 190, -60]]]);
const meX = way([[0, [0, 0, 0]], [2.0, [0, 0, -38]], [2.6, [1, 0, -51]], [3.3, [24, 0, -67]], [4.1, [1, 2, -88]], [5, [0, 6, -120]]]);
const crossing = (t) => ({ ...facing(glide(t), unit(sub(meX(t), glide(t))), [0.1, 1, 0]), state: { ...FLY, flap: 0.12, beat: t * 2, sweep: ease(t, 0.2, 1) * (1 - ease(t, 3.1, 3.8)), heat: 0.4 } });
// Each wall is aimed across to the other side of you, a hole every 48; the next one's holes lie half a step on.
const CROSSED = CROSS.flatMap(([t0, x]) => SIDES.flatMap((side) => PORTS.flatMap((_, i) => [0, 0.13].map((late) => { const t = t0 + late, from = port(crossing(t), side, i), [, y, z] = meX(t0 + 1.4); return { t, from, dir: unit(sub([x + (side === 'R' ? 1 : -1) * (24 + 48 * (6 - i)), y, z], from)) }; }))));
export function cross(t) {
  const fx = {}, it = crossing(t), me = pilot(meX, t, fx, 1.1), p = [0, 0, meX(t)[2]], eye = add(p, [0, 84, 120]); mine(fx, meX, t, 0.4);
  for (const s of SIDES) PORTS.forEach((_, i) => { const next = CROSS.find(([c]) => t < c + 0.2)?.[0]; mouth(fx, port(it, s, i), next ? 0.6 * ease(t, next - 0.55, next) : 0, 8); });
  fly(fx, CROSSED, t, eye, { speed: 320 });
  return shot([thing(it), me], eye, add(p, [0, -22, -250]), 58, fx, ['The cross', 'Two walls go through each other. Slip from hole to hole']);
}

// ---- 4, the tail's lance: who sits behind it is shot at from afar ----
const lead = way([[0, [70, -34, -300]], [1.4, [44, -30, -420]], [2.8, [10, -26, -560]], [4.0, [-20, -10, -680]], [5.6, [-70, 40, -830]]]), LANCES = [{ aim: 0.35, hold: 1.1, fire: 1.75, end: 2.35 }, { aim: 2.7, hold: 3.1, fire: 3.7, end: 4.9 }];
const meT = way([[0, [0, 0, 0]], [1.2, [0, 0, -76]], [1.75, [22, 6, -112]], [2.3, [70, 14, -150]], [3.0, [64, 8, -206]], [3.6, [52, 2, -256]], [4.1, [92, 44, -286]], [5.6, [170, 60, -370]]]);
const aimed = (t) => { const s = LANCES[t < 2.5 ? 0 : 1]; return Math.min(t, s.hold); };
const leading = (t) => { const it = flown(lead, t, { bank: 0, roll: 0.16 * Math.sin(t * 1.2) }), on = Math.max(ease(t, 0.3, 1.0) * (1 - ease(t, 2.3, 2.7)), ease(t, 2.7, 3.2) * (1 - ease(t, 4.9, 5.3))); return { ...it, state: { ...FLY, flap: 0.3, beat: t * 2, spread: on, sway: 0.25 * Math.sin(t * 1.4) * (1 - on), cock: 0.05 * on } }; };
export function tail(t) {
  const fx = {}, it = leading(t), me = pilot(meT, t, fx, 1.5), cam = shoulder(calm(meT, 0.3, 0.4), (q) => add(leading(q).at, [30, 10, 0]), t, { back: 112, up: 74 }), from = eyeOf(it);
  for (const [n, s] of LANCES.entries()) {
    if (t < s.aim || t > s.end + 0.2) continue;
    const fixed = meT(aimed(t) + 0.1), turn = n ? lerp(0.17, -0.17, clamp((t - s.fire) / (s.end - s.fire))) : 0, d = unit(sub(fixed, from)), dir = unit([d[0] * Math.cos(turn) + d[2] * Math.sin(turn), d[1], d[2] * Math.cos(turn) - d[0] * Math.sin(turn)]), to = add(from, dir, 900);
    if (t < s.fire) { gather(fx, it, ease(t, s.aim, s.fire), t); aim(fx, from, to, t < s.hold ? 0.35 : 1); } else lance(fx, from, to, 4, 1 - ease(t, s.end, s.end + 0.18), t);
  }
  yours(fx, meT, (f) => leading(f + 0.4).at, 0, 1.2, t);
  return shot([thing(it), me], cam.eye, cam.look, 60, fx, t < 2.6 ? ['The tail', 'Behind it, the eye finds you. When the line holds still, break'] : ['The tail', 'Later it sweeps: go over it']);
}

// ---- 5, the whip: the tail over its back, and a stream that weaves ----
const facingYou = way([[0, [-230, 50, -640]], [1.3, [-90, 30, -560]], [2.8, [90, 40, -470]], [4.0, [170, 90, -330]], [5.2, [150, 170, -80]]]);
const meH = way([[0, [0, 0, 0]], [1.6, [0, 0, -30]], [2.3, [4, 6, -42]], [3.0, [4, 40, -58]], [4.0, [-4, 58, -90]], [5.2, [-20, 60, -150]]]);
const swing = (t) => Math.sin((t - 1.25) * 8.2), over = (t) => ease(t, 0.1, 0.95) * (1 - ease(t, 4.1, 4.9));
const whipping = (t) => ({ ...facing(facingYou(t), unit(sub(meH(t), facingYou(t))), [0.12, 1, 0]), state: { ...FLY, flap: 0.2, beat: t * 2, lift: 0.25 * over(t), cock: over(t), spread: over(t), sway: 0.75 * swing(t) * ease(t, 1, 1.3) * (1 - ease(t, 3, 3.4)) } });
const WHIP = [];
for (let t = 1.25; t < 3.05; t += 0.045) { const it = whipping(t), from = eyeOf(it), d = unit(sub([4, 0, -52], from)), a = 0.2 * swing(t); WHIP.push({ t, from, dir: unit([d[0] * Math.cos(a) + d[2] * Math.sin(a), d[1], d[2] * Math.cos(a) - d[0] * Math.sin(a)]) }); }
export function whip(t) {
  const fx = {}, it = whipping(t), me = pilot(meH, t, fx, 1.3), cam = shoulder(calm(meH), facingYou, t, { back: 104, up: 62 }); mine(fx, meH, t, 0.4);
  gather(fx, it, ease(t, 0.3, 1.2) * (1 - ease(t, 3, 3.3)), t);
  fly(fx, WHIP, t, cam.eye, { speed: 300, wide: 7, long: 19, life: 3 });
  yours(fx, meH, (f) => whipping(f + 0.6).at, 0.2, 2.2, t);
  return shot([thing(it), me], cam.eye, cam.look, 58, fx, ['The whip', 'Its tail lashes over its back, and the fire weaves. Go over it']);
}

// ---- 6, the horns: close, they swing wide and shut ----
const pass = way([[0, [130, 70, -560]], [1.2, [40, 22, -330]], [2.0, [4, 4, -170]], [2.7, [-10, 4, 10]], [3.4, [-60, 40, 190]], [4.4, [-190, 120, 380]]]), SNAP = 2.12;
const meG = way([[0, [0, 0, 0]], [1.1, [0, 0, -14]], [1.7, [2, -12, -22]], [2.3, [6, -50, -34]], [3.2, [30, -70, -110]], [4.2, [70, -60, -220]]]);
const snapping = (t) => ({ ...flown(pass, t, { bank: 0.003 }), state: { ...flow([[0, FLY], [0.5, FLY], [1.3, { ...FLY, ...WIDE, flap: 0.1 }], [SNAP - 0.18, { ...FLY, ...WIDE, flap: 0.1 }], [SNAP + 0.1, { ...FLY, ...CLOSED, flap: 0.1 }], [2.9, { ...FLY, ...CLOSED }], [3.8, FLY], [4.6, FLY]], t, RAY4.base), heat: 0.2 + 0.6 * ease(t, 0.6, 1.3) } });
const INNER = { horn: [[-0.9, 0, -1.4], [-0.7, 0.05, -3], [-0.45, 0.05, -4.4]], fore: [[-0.85, 0, -1.6], [-0.82, 0, -3.2], [-0.76, 0, -5], [-0.98, -0.06, -7.8]] };
const edge = (it, side) => Object.entries(INNER).flatMap(([key, list]) => list.map((p) => at(key + side, p, it)));
const hot = (fx, it, k) => { if (k > 0) for (const s of SIDES) { const pts = edge(it, s); line(fx, pts, 0.7 + 0.8 * k, AMBER, 1.1 * k); pts.forEach((p) => glow(fx, p, 13, AMBER, 0.5 * k)); glow(fx, pts.at(-1), 9, HOT, 1.1 * k); } };
export function horns(t) {
  const fx = {}, it = snapping(t), me = pilot(meG, t, fx, 1.4), e = ease(t, 0.5, 2);
  mine(fx, meG, t);
  hot(fx, it, ease(t, 0.7, 1.3) * (1 - ease(t, 2.6, 3.2)));
  if (t > SNAP + 0.06) burst(fx, mix3(at('foreR', POINT[1], snapping(SNAP + 0.1)), at('foreL', POINT[1], snapping(SNAP + 0.1)), 0.5), t - SNAP - 0.06, 20, 6, 0.6);
  yours(fx, meG, (f) => snapping(f + 0.3).at, 0, 1.2, t);
  return shot([thing(it), me], [lerp(22, 150, e), lerp(44, 40, e), lerp(80, 210, e)], [lerp(0, 0, e), lerp(24, -6, e), lerp(-200, -70, e)], 62, fx, ['The horns', 'Close, they open and shut. Go under']);
}

// ---- 7, the shears: a beam from each horn, closing ----
const hold = way([[0, [-150, 60, -640]], [1.3, [-40, 34, -540]], [2.8, [30, 40, -460]], [4.0, [70, 100, -350]], [5.2, [40, 190, -110]]]), CUT = [1.25, 3.05];
const meS = way([[0, [0, 0, 0]], [1.5, [0, 0, -26]], [2.2, [0, 22, -40]], [3.0, [2, 50, -58]], [3.6, [50, 60, -76]], [5.2, [170, 84, -130]]]);
const shearing = (t) => ({ ...facing(hold(t), unit(sub(meS(Math.min(t, 1.9)), hold(t))), [0.05, 1, 0]), state: { ...FLY, flap: 0.2, beat: t * 2, ...flow([[0, SHUT], [0.3, SHUT], [1.15, WIDE], [CUT[0] + 0.1, WIDE], [CUT[1], { open: 0.12, bend: 0.1 }], [3.7, SHUT], [5.2, SHUT]], t, RAY4.base) } });
export function shears(t) {
  const fx = {}, it = shearing(t), me = pilot(meS, t, fx, 1.3), cam = shoulder(calm(meS, 0.2, 0.2), hold, t, { back: 104, up: 60 }), k = ease(t, CUT[0] - 0.05, CUT[0] + 0.1) * (1 - ease(t, CUT[1] + 0.35, CUT[1] + 0.55)), u = ease(t, CUT[0] + 0.1, CUT[1]);
  mine(fx, meS, t, 0.4);
  const f = unit(sub([0, 0, meS(CUT[1])[2]], it.at));
  for (const s of SIDES) {
    const from = gun(it, s), a = (s === 'R' ? -1 : 1) * lerp(0.62, -0.15, u), to = add(from, [f[0] * Math.cos(a) + f[2] * Math.sin(a), f[1], f[2] * Math.cos(a) - f[0] * Math.sin(a)], 860);
    mouth(fx, from, ease(t, 0.4, 1.2) * (1 - ease(t, CUT[1] + 0.3, CUT[1] + 0.6)), 14);
    if (t > 0.6 && t < CUT[0]) aim(fx, from, to, ease(t, 0.6, 0.9)); else lance(fx, from, to, 4.4, k, t);
  }
  return shot([thing(it), me], cam.eye, cam.look, 62, fx, ['The shears', 'A beam from each horn, closing on you. Climb or dive']);
}

// ---- 8, the breach: from under you ----
const meB = way([[0, [-10, 0, 90]], [1.3, [-4, 2, 20]], [2.1, [40, 8, -30]], [2.9, [120, 16, -84]], [4.4, [190, 30, -190]]]);
const rise = way([[0, [-60, -640, -40]], [1.0, [-20, -430, -20]], [1.9, [0, -190, -10]], [2.6, [0, 40, -14]], [3.3, [-20, 250, -40]], [4.4, [-120, 470, -170]]]);
const breaching = (t) => ({ ...facing(rise(t), sub(rise(t + 0.06), rise(t - 0.06)), [1, 0.1, 0.35]), state: { ...flow([[0, { ...FLY, ...WIDE, lift: -0.5, flap: 0 }], [2.1, { ...FLY, ...WIDE, lift: -0.5, flap: 0 }], [2.45, { ...FLY, ...CLOSED, lift: -0.8, flap: 0 }], [3.4, { ...FLY, flap: 0.1 }], [4.6, { ...FLY, flap: 0.3 }]], t, RAY4.base), heat: 0.6, burn: 3 } });
export function breach(t) {
  const fx = {}, it = breaching(t), me = pilot(meB, t, fx, 1 + 1.6 * ease(t, 1.1, 1.8)), warn = ease(t, 0.1, 0.9) * (1 - ease(t, 1.9, 2.3));
  wakes(fx, breaching, t, { long: 1, r: 1.2 }); hot(fx, it, 1 - ease(t, 2.6, 3.2));
  mine(fx, meB, t);
  const spot = mix3(add(meB(t), [0, -12, 0]), [0, -10, -14], ease(t, 1.1, 1.5)); // (it keeps under you until the place is fixed)
  if (warn > 0) { glow(fx, at('body', [0, 0, -9], it), 90, AMBER, 0.8 * warn); glow(fx, spot, 40, AMBER, 0.8 * warn); glow(fx, spot, 14, HOT, 0.9 * warn); }
  if (t > 2.3) burst(fx, [0, 10, -14], t - 2.3, 70, 5, 0.9);
  return { ...shot([thing(it), me], [190, 60 + 12 * t, 176], [10, lerp(-60, 70, ease(t, 1.2, 3)), -20], 58, fx, ['The breach', 'A light grows under you. Get off it']), fill: 0.15 }; // (the star is full on its back)
}

// ---- 9, the noose: its wake, drawn round you and then tight ----
const NOOSE = { from: 0.2, shut: 3.0, tight: 4.6 }, ringAt = (a, r) => [Math.sin(a) * r, -8 + 10 * Math.sin(a), -Math.cos(a) * r - 70], angle = (t) => -0.9 + ((t - 0.2) / 2.8) * 2 * Math.PI;
const looping = (t) => { const r = t < NOOSE.shut ? 250 : 250 + 260 * ease(t, NOOSE.shut, 5.2) ** 2, p = (q) => { const [x, y, z] = ringAt(angle(q), r); return [x, y + 60 * Math.max(0, q - NOOSE.shut) ** 2, z]; }; return { ...flown(p, t, { bank: 0.006 }), state: { ...FLY, beat: t * 2, heat: 0.4, sway: -0.4 } }; };
const meN = way([[0, [0, 0, 0]], [2, [10, -4, -50]], [3.2, [6, -2, -76]], [4.0, [0, 40, -90]], [4.7, [-6, 110, -106]], [5.6, [-10, 190, -130]]]);
export function noose(t) {
  const fx = {}, it = looping(t), me = pilot(meN, t, fx, 1.5), r = 250 * (1 - 0.86 * ease(t, NOOSE.shut + 0.1, NOOSE.tight)), end = clamp((t - NOOSE.from) / (NOOSE.shut - NOOSE.from)), n = 72, k = 1 - ease(t, 4.7, 5.3);
  const pts = Array.from({ length: Math.max(2, Math.round(n * end) + 1) }, (_, i) => ringAt(angle(NOOSE.from + (NOOSE.shut - NOOSE.from) * Math.min(i / n, end)), r));
  if (t > NOOSE.from) {
    line(fx, pts, 1.7, FIRE, 1.2 * k); (fx.sheet ??= []).push({ rows: pts.map((p) => [add(p, [0, -17, 0]), add(p, [0, 17, 0])]), hex: AMBER, k: 1.5 * k });
    pts.forEach((p, i) => { if (i % 2) { const u = (t * 1.3 + i * 0.37) % 1, d = ray(i, 2); (fx.beam ??= []).push([add(p, d, 26 * u), add(p, d, 26 * u + 4), 0.45, AMBER, 1.3 * k * (1 - u)]); } });
  }
  if (t > NOOSE.tight) burst(fx, ringAt(0, 0), t - NOOSE.tight, 80, 3);
  const near = ease(t, 2.8, 4.4); mine(fx, meN, t, 1.4);
  return { ...shot([thing(it), me], [120 - 22 * t, lerp(280, 190, near), lerp(290, 160, near)], [0, 10 + 14 * t, -80], 50, fx, ['The noose', 'It draws fire round you, then pulls it tight. Climb or dive']), fill: 0.15 };
}

// ---- a part shot off: an outer wing, and the turn it takes after ----
const OFF = 1.55, by = way([[0, [330, 60, -430]], [1.0, [150, 40, -350]], [1.7, [10, 40, -300]], [2.6, [-150, 70, -280]], [4.2, [-420, 170, -330]]]);
export const LOOSE = { name: "the Ray's outer wing", pieces: { midL: { ...RAY4.pieces.midL, at: [0, 0, 0], on: undefined, flip: true }, tipL: RAY4.pieces.tipL }, pose() {}, unit: 10, origin: true, base: { burn: 0 }, palette: RAY4.palette, paints: RAY4.paints };
const hurting = (t) => { const it = flown(by, t, { bank: 0.006 }), after = t > OFF, reel = ease(t, OFF, OFF + 0.3) * (1 - ease(t, OFF + 0.4, OFF + 1.6)); return { ...it, roll: it.roll - 0.7 * reel, state: { ...FLY, flap: 0.3, beat: t * 2.2, hurt: after ? 0.55 : 0.3, liftR: 0.3 * reel, lost: after ? ['midL', 'tipL'] : [] } }; };
const meP = way([[0, [0, 0, 0]], [1.6, [0, 0, -60]], [3, [-10, 4, -110]], [4.4, [-40, 14, -160]]]);
const root = (it) => at('midL', [0, 0, 0], it);
export function part(t) {
  const fx = {}, it = hurting(t), me = pilot(meP, t, fx, 1.2), cam = shoulder(meP, (q) => add(hurting(q).at, [0, -10, 0]), t, { back: 60, up: 18 }), things = [thing(it), me], a = t - OFF, from = root(hurting(OFF));
  yours(fx, meP, (f) => (f < OFF ? at('midL', [2.4, 0.2, 1], hurting(f + 0.35)) : hurting(f + 0.4).at), 0, 3.4, t, 0.075);
  if (a > 0) {
    const q = add(from, [60, -52, 30], a), h = hurting(OFF);
    things.push({ name: LOOSE.name, at: q, yaw: h.yaw + 1.1 * a, pitch: h.pitch + 0.9 * a, roll: h.roll + 1.9 * a, state: {} });
    burst(fx, from, a, 62, 7); burst(fx, add(from, [22, 4, 8]), a - 0.12, 40, 9);
    for (let i = 0; i < 9; i++) { const u = a - i * 0.1; if (u > 0) (fx.smoke ??= []).push([root(hurting(t - i * 0.1)), 8 + 26 * i * 0.1, 0x3a322e, 0.5 * (1 - i / 9), i]); }
    glow(fx, root(it), 20, AMBER, 0.8);
  }
  return shot(things, cam.eye, cam.look, 56, fx, ['Shoot a wing off', 'Fewer guns, and it turns wide that way']);
}

// ---- 10, its great move: it rolls on its side, and wings and horns shut round you as it goes by ----
const comes = way([[0, [150, 130, -960]], [1.2, [60, 50, -640]], [2.2, [6, 8, -350]], [3.0, [0, 0, -100]], [3.7, [-10, -6, 130]], [5.2, [-60, 60, 560]]]), CLOSE = 2.98;
const wrapping = (t) => ({ ...flown(comes, t, { bank: 0, roll: 1.45 * ease(t, 0.5, 1.7) }), state: { ...flow([[0, { ...FLY, flap: 0.2 }], [0.7, { ...FLY, flap: 0 }], [1.7, { ...FLY, ...WIDE, flap: 0, lift: 0.7 }], [2.5, { ...FLY, ...WIDE, flap: 0, lift: 0.7 }], [CLOSE + 0.05, { ...FLY, ...CLOSED, flap: 0, cup: 1 }], [3.7, { ...FLY, ...CLOSED, flap: 0, cup: 0.9 }], [4.8, FLY], [5.4, FLY]], t, RAY4.base), heat: 0.2 + 0.7 * ease(t, 0.6, 1.8), spread: ease(t, 0.7, 1.6) } });
const meW = way([[0, [0, 0, 0]], [1.3, [0, 0, -26]], [1.9, [40, 4, -36]], [2.5, [128, 12, -50]], [3.4, [190, 20, -90]], [5.2, [230, 30, -240]]]);
export function wrap(t) {
  const fx = {}, it = wrapping(t), me = pilot(meW, t, fx, 1 + 1.5 * ease(t, 1.7, 2.3)), k = ease(t, 0.7, 1.8) * (1 - ease(t, 3.2, 3.8));
  hot(fx, it, k); for (const s of SIDES) PORTS.forEach((_, i) => mouth(fx, port(it, s, i), 0.8 * k));
  if (t < 2.9) wakes(fx, wrapping, t, { long: 0.8, r: 1.1, n: 40, k: 0.6 * (1 - ease(t, 2.5, 2.9)) });
  mine(fx, meW, t);
  if (t > CLOSE) burst(fx, [0, 0, -88], t - CLOSE, 100, 6);
  const e = ease(t, 1.5, 2.8);
  return shot([thing(it), me], [lerp(6, 240, e), lerp(26, 150, e), lerp(66, 250, e)], [lerp(0, 30, e), lerp(10, 0, e), lerp(-300, -60, e)], 62, fx, ['Its great move', 'It rolls on its side and shuts round you. Get out over its back']);
}
export const SCENES4 = [['it flies', 7.2, moves], ['from outside', 3.2, movesOut], ['the ripple', 5, ripple], ['the drill', 4.2, drill], ['the horns', 2.9, horns], ['the lance', 5.3, tail], ['the whip', 4.8, whip], ['the cross', 4.6, cross], ['the breach', 4.1, breach], ['the noose', 5, noose], ['the shears', 4.7, shears], ['the wrap', 5, wrap], ['a wing off', 4, part]];
export const MODELS4 = [RAY4, LOOSE];
