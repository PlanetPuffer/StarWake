// The sheet of the Bloom's chosen units, 30 December, in the Bloom's own colours: the soldier, the sky guard, the bulwark, the digger, and the three flyers as they were drawn, small.
//   npm run round -- docs/mockups/bloom-army/units-sheet-3.js <out>      (its foot, what is not on Cairn, is small-flyers-sheet.jpg: draw that first, see small-flyers-sheet.js)
import { MODELS as ALL } from '../../../scripts/studio/kitmodels.js';
import { G, add, less, on, rnd, unit } from './field.js';
import { ACID } from './beast.js';
import { CROWD, HOT, SHOT, WEST, at as crowdAt, shotLights, shotThing } from './bell-crowd.js';
import { GROUND, burst, clods } from './ground.js';
import { HANG, LAID, RH, SCALE, SOLDIER, UNITS, under } from './units.js';
import { ROLLERS } from './otherworld.js';
import { WALLS, YAW, face, onWall, wall } from './wall.js';

const TANK = 'attacker hegemony tank', GUARD = 'A sky guard', GUARDS = 0.7, HIGH = 115, SPOT = [150, 40], { sin, cos, PI } = Math, K = SCALE, S = SOLDIER, floats = (id) => /soldier|bulwark/.test(id);
export const MODELS = [...UNITS, ...LAID, SHOT, ...GROUND, ...WALLS, ...ROLLERS.filter((m) => m.name === GUARD), ...ALL.filter((m) => m.name === TANK)];
const list = (n, f) => Array.from({ length: n }, (_, i) => f(i)), here = ([x, y, z]) => on(SPOT[0] + x, SPOT[1] + z, y);
/** One of them on the ground at `[x, z]`, with its shadow and, if it hangs, its light on the ground. */
const stood = (id, [x, z], state = {}, { yaw = 0, scale = id === GUARD ? GUARDS : /soldier/.test(id) ? S : K, wide = /soldier/.test(id) ? 4.2 : /bulwark/.test(id) ? 8 : 5, ...more } = {}) => [...under([x, z], wide * (scale / K), 0.75).slice(0, floats(id) ? undefined : -1), { model: id, at: on(x, z), yaw, scale, state, ...more }];
const seen = (label, things, eye, look, more = {}) => ({ label, things, eye: here(eye), look: here(look), fov: 34, near: [SPOT, 30], ...more });
/** Dust it stirs up from under itself, `r` out. */
const dust = (r, n = 9, size = 1.3) => ({ fresh: true, effects: list(n, (i) => { const a = i * 2.4, out = r * (0.75 + 0.5 * rnd(i)); return { do: 'billow', at: here([out * sin(a), 0.4, out * cos(a)]), way: [2.4 * sin(a), 0.7, 2.4 * cos(a)], size: size * (0.7 + 0.6 * rnd(i + 4)), life: 1.1, ago: 0.3 + 0.3 * rnd(i + 2) }; }) });
const glows = (list, by = K) => list.map(([p, size, color = ACID]) => ({ at: here(p.map((v) => v * by)), color, size }));


// ---------- the soldier ----------
const heat = glows([[[0, HANG - 0.9, 0], 2.2], [[0, 0.7, 0], 3.0]], S);
const near = seen('', stood('soldier', SPOT), [-9.4, 5.2, -14.7], [0, 3.35, 0], { ...dust(2.4), lights: heat });
const moving = seen('On the move', stood('soldier', SPOT, { lean: 0.33, up: 0.3 }), [-17, 4.6, -2.4], [1.0, 3.3, 0], { effects: list(14, (i) => ({ do: 'billow', at: here([1.6 * (rnd(i) - 0.5), 0.4, 1 + i * 0.75]), way: [0.6, 0.8, 3], size: 1.0 + 0.09 * i, life: 1.3, ago: 0.2 + 0.05 * i })), fresh: true, lights: heat });
const MUZZLE = [0, (2.5 + HANG) * S, -5.4 * S];
const fires = (() => { const m = MUZZLE, p = add(m, [0, 0, -5.5]); return seen('Fires', [...stood('soldier', SPOT, { kick: 0.8, charge: 0.6 }), shotThing(here(p), [0, 0, -1])], [-18, 5.4, -6], [0, 3.3, -2.6], { fov: 38, ...dust(2.4), lights: [...heat, { at: here(add(m, [0, 0, -0.4])), color: HOT, size: 2.2 }, { at: here(add(m, [0, 0, -0.7])), color: ACID, size: 5 }, ...shotLights(here(p), [0, 0, -1])] }); })();
const crowd = (() => {
  const all = CROWD.slice(0, 25).map((c, i) => ({ p: crowdAt(c, 1.5), yaw: WEST + c.turn, i, big: c.big })), shots = all.filter(({ i }) => i % 4 === 1).map(({ p, yaw, i }) => { const way = [-sin(yaw), 0.02, -cos(yaw)]; return [add(on(...p, MUZZLE[1]), way, 9 + 30 * rnd(i)), way]; });
  return { label: '', things: [...all.flatMap(({ p, yaw, i, big }) => stood('soldier', p, { lean: 0.12 + 0.14 * rnd(i), up: 0.7 * rnd(i + 5) }, { yaw, scale: S * big })), ...shots.map(([p, w]) => shotThing(p, w))], eye: [-135, 118, 236], look: [6, 0, -1], fov: 13.5, near: [[0, 0], 80], lights: [...shots.flatMap(([p, w]) => shotLights(p, w)), ...all.map(({ p }) => ({ at: on(...p, 1.4), color: ACID, size: 3.4 }))] };
})();

// ---------- the sky guard, as it was ----------
const guard = (label, lift, eye, look, fov) => { const up = 1.32 * lift, way = [0, sin(up), -cos(up)], tip = add([0, 9.6 * GUARDS, 0.4], way, 13 * GUARDS), shots = [7, 13].map((d) => add(tip, way, d)); return seen(label, [...stood(GUARD, SPOT, { lift, charge: 0.5 }, { wide: 5.6 }), ...shots.map((p) => ({ ...shotThing(here(p), way), scale: 1.7 }))], eye, look, { fov, lights: [{ at: here(add(tip, way, 0.4)), color: HOT, size: 4 }, { at: here(add(tip, way, 0.8)), color: ACID, size: 8 }, ...shots.map((p) => ({ at: here(p), color: ACID, size: 6 }))] }); };

// ---------- the bulwark ----------
const belly = { ...dust(5.5, 16, 1.9), lights: glows([[[2.7, 2.2, -0.6], 3.6], [[-2.7, 2.2, -0.6], 3.6], [[0, 2.2, 6.4], 4]]) };
const wall3 = seen('', stood('bulwark', SPOT), [-20.5, 7.6, -12], [0.2, 3.9, 0.9], { fov: 38, ...belly });
const away = (() => {
  const flown = list(6, (i) => { const k = i % 2 ? 1 : -1, row = i >> 1, from = [k * 0.9 * K, (6.6 - 0.3 * row) * K, (-0.4 + 3.4 * row) * K], way = unit([k * (0.55 + 0.25 * rnd(i)), 1, 0.35 * (row - 1) + 0.1]), far = 5 + 5 * rnd(i + 2); return [add(from, way, far), way, far]; });
  return seen('A missile comes: its flares go up', [...stood('bulwark', SPOT, { lids: 1, full: 0, charge: 0.6 }), ...flown.map(([p, way]) => ({ ...shotThing(here(p), way), scale: 0.8 }))], [16, 15, 24], [0, 6.0, 0], { fov: 42, fresh: true, lights: flown.flatMap(([p, way, far]) => [{ at: here(p), color: HOT, size: 2 }, { at: here(p), color: ACID, size: 3.6 }, ...list(5, (k) => ({ at: here(add(p, way, -0.16 * far * (k + 0.6))), color: ACID, size: 1.4 - 0.2 * k }))]) });
})();

// ---------- the digger ----------
const REST = { digger: { spin: 0.3 } }, digs = seen('', stood('digger', SPOT, REST.digger, { at: on(...SPOT, -0.9) }), [-10.6, 6.0, -15.8], [0, 4.1, 0], { fov: 37, ...dust(3.2, 6, 1.1) });
const bores = (() => {
  const z = face(6.4) + 2.2, low = 0.9, off = (x, y, zz) => add(onWall(x, y, zz), [0, -low, 0]), hole = off(0, 6.4, face(6.4) + 1), hub = off(0, 6.4, z), foot = onWall(0, 0, z);
  const flies = list(14, (i) => [0.05 * i, hole, less(off(11 * (rnd(i) - 0.5), 8 + 8 * rnd(i + 3), z + 6), hole)]), round = (r, i, n) => off(r * sin((i / n) * 2 * PI), 6.4 + r * cos((i / n) * 2 * PI), face(6.4) + 1.6), edge = 4.6;
  return { label: 'Through the wall', things: [...wall({ split: 0.6 }).map((t) => ({ ...t, at: add(t.at, [0, -low, 0]) })), { model: 'digger', at: add(hub, [0, -RH * K, 0]), yaw: YAW, scale: K, state: { spin: 1.1, charge: 1 } }, ...clods(flies, 0.62)],
    eye: off(-16, 9.5, z + 15), look: off(0, 6.0, z - 1.0), fov: 40, near: [[foot[0], foot[2]], 40], fresh: true, lights: [{ at: hole, color: HOT, size: 3.4 }, { at: hole, color: ACID, size: 8 }, ...list(7, (i) => ({ at: round(edge, i, 7), color: i % 2 ? HOT : ACID, size: 1.6 + 1.4 * rnd(i) }))],
    effects: [...list(12, (i) => ({ do: 'spray', at: round(edge, i, 12), color: HOT, light: 1.2, ago: 0.04 + 0.02 * i })), { do: 'debris', at: hole, size: 3, ago: 0.25 }, ...list(7, (i) => ({ do: 'billow', at: off(9 * (rnd(i) - 0.5), 1 + 2.5 * rnd(i + 3), z + 0.5), way: [2 * (rnd(i) - 0.5), 1.5, 2 * (rnd(i + 7) - 0.5)], size: 2.4, life: 1.6, ago: 0.4 + 0.05 * i }))] };
})();
const rises = seen('Out of the ground', [{ model: 'digger', at: on(...SPOT, -4.4), yaw: 0.35, pitch: 0.12, scale: K, state: { spin: 0.8, charge: 0.8 } }, ...burst(SPOT, 5.2, 1, 0.7), ...clods(list(11, (i) => { const a = i * 2.4; return [0, here([3.6 * sin(a), 0.5, 3.6 * cos(a)]), [7 * sin(a), 13 + 7 * rnd(i), 7 * cos(a)]]; }), 0.45)], [-10, 6.4, -14.5], [0, 2.6, 0], { fov: 38, ...dust(4, 14, 2.2) });

// ---------- all beside a tank ----------
const ROW = [[TANK, 18], ['soldier', 8], [GUARD, 14], ['bulwark', 15], ['digger', 10.5]], ALLW = ROW.reduce((n, [, w]) => n + w + 1.4, -1.4);
const LINE = ROW.map(([model, w], i) => ({ model, at: [0, HIGH, -ALLW / 2 + w / 2 + ROW.slice(0, i).reduce((n, [, x]) => n + x + 1.4, 0)], yaw: WEST - (model === 'digger' ? 0.95 : 0.6), scale: model === TANK ? 1 : model === GUARD ? GUARDS : model === 'soldier' ? S : K, state: REST[model] ?? {} })), side = { eye: [-190, HIGH + 15, 0], look: [0, HIGH + 4.6, 0], fov: 20.5, clear: true, zoom: 1.32 };

export const ROUND = { place: 'cairn', wide: 1500, rows: [
  { title: 'The soldier', height: 720, shots: [near] }, { height: 470, font: 30, shots: [moving, fires] },
  { title: 'Twenty-five of them, from your ship', height: 620, shots: [crowd] },
  { title: 'The sky guard', height: 540, font: 30, shots: [guard('At the ground', 0, [-17, 8.4, -21], [0, 6, -4], 40), guard('At the sky', 1, [-18, 8, -20], [0, 9.5, -1], 46)] },
  { title: 'The bulwark', height: 720, shots: [wall3] }, { height: 560, shots: [away], font: 30 },
  { title: 'The digger', height: 720, shots: [digs] }, { height: 470, font: 30, shots: [bores, rises] },
  { title: 'Beside a navy tank: soldier, sky guard, bulwark, digger', height: 300, shots: [{ label: '', things: LINE, ...side }] },
  { height: 2784, shots: [{ label: '', picture: 'docs/mockups/bloom-army/small-flyers-sheet.jpg' }] },
], alone: { 'bulwark-eyes': [{ height: 800, shots: [wall3] }] } };
