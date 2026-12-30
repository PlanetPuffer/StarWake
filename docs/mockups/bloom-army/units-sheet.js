// The sheet of the Bloom's three heavier ground units, the bulwark, the digger and the sky guard, two takes of each (units.js): close, at work, beside a bell and a navy's tank in colour and
// in outline, and among bells from your ship.  npm run round -- docs/mockups/bloom-army/units-sheet.js <out>
import { MODELS as ALL } from '../../../scripts/studio/kitmodels.js';
import { add, less, on, rnd, unit } from './field.js';
import { BELLS } from './bells.js';
import { AMBER, CROWD, HOT, SHOT, WEST, firesAt, mouth, shotLights, shotThing, trooper } from './bell-crowd.js';
import { GROUND, burst, clods } from './ground.js';
import { HIP, IDS, LEVEL, REACH, SCALE, UNITS } from './units.js';
import { WALLS, YAW, face, onWall, wall } from './wall.js';

const TANK = 'attacker hegemony tank', HIGH = 115, SPOT = [150, 40], { sin, cos, PI } = Math;
export const MODELS = [...UNITS, ...BELLS, SHOT, ...GROUND, ...WALLS, ...ALL.filter((m) => m.name === TANK)];
const here = ([x, y, z]) => on(SPOT[0] + x, SPOT[1] + z, y), PICK = { bulwark: 1, digger: 1, guard: 1 };
const stands = (id, state = {}, more = {}) => ({ model: id, at: on(...SPOT), yaw: 0, scale: SCALE, state, ...more });
const seen = (label, things, eye, look, more = {}) => ({ label, things, eye: here(eye), look: here(look), fov: 34, near: [SPOT, 30], ...more });
const both = (kind, height, f, title) => ({ ...(title && { title }), height, font: 24, shots: [1, 2].flatMap((n) => f(`${kind} ${n}`, n)) });
const close = (what) => (id, n) => seen(`Take ${n}: ${what[n - 1]}${PICK[id.split(' ')[0]] === n ? ' (our pick)' : ''}`, [stands(id)], [-9.6, 5.6, -13.4], [0, 4.0, 0], { fov: 36 });

// ---------- the bulwark: its flares ready, and going up ----------
const BACK = { 'bulwark 1': [0, 4.6, 1.1], 'bulwark 2': [0, 5.2, 0.3] };
const ready = (id) => seen('Flares ready in its back', [stands(id, { lids: 1 })], [7, 12.5, 12], [0, 3.9, 0.4]);
const away = (id) => {
  const at = Array.from({ length: 6 }, (_, i) => { const a = ((i + 0.5) / 6) * 2 * PI, far = 5.5 + 5.5 * rnd(i + 2), out = unit([sin(a) * 0.9, 1, 0.2 - cos(a) * 0.8]); return [add(BACK[id], out, far), out, far]; });
  return seen('A missile comes: all six go up', [stands(id, { lids: 1, full: 0, charge: 0.6 }), ...at.map(([p, way]) => ({ ...shotThing(here(p), way), scale: 0.8 }))], [13, 8.5, 19], [0, 7.6, 0], { fov: 44, fresh: true, lights: at.flatMap(([p, way, far]) => [{ at: here(p), color: HOT, size: 1.8 }, { at: here(p), color: AMBER, size: 3.2 }, ...Array.from({ length: 5 }, (_, k) => ({ at: here(add(p, way, -0.16 * far * (k + 0.6))), color: AMBER, size: 1.3 - 0.2 * k }))]) });
};

// ---------- the digger: at a wall, and out of the ground ----------
const LOW = 2.9; // how far the films' wall is sunk here, so that its cracks run from where this drill, lower than theirs, goes in
const drills = (id) => {
  const k = SCALE, deep = 1.1, z = face(6.4) + 1.2 + REACH[id] * k - deep, foot = onWall(0, 0, z), stand = [foot[0], on(foot[0], foot[2])[1], foot[2]], hole = add(onWall(0, 6.4, face(6.4) + 1.3), [0, -LOW, 0]), off = (x, y, zz) => add(onWall(x, y, zz), [0, -LOW, 0]);
  const flies = Array.from({ length: 12 }, (_, i) => [0.05 * i, hole, less(off(9 * (rnd(i) - 0.5), 9 + 7 * rnd(i + 3), z + 5), hole)]);
  return { label: 'It drills the wall: sparks, dust, cracks', things: [...wall({ split: 0.5 }).map((t) => ({ ...t, at: add(t.at, [0, -LOW, 0]) })), { model: id, at: stand, yaw: YAW, scale: k, state: { lean: LEVEL + Math.atan2(stand[1] + HIP[id] * k - hole[1], REACH[id] * k) * -1, spin: 1.1, charge: 1 } }, ...clods(flies, 0.62)],
    eye: off(-18, 8.6, z + 2.5), look: off(0, 6.0, z - 2.6), fov: 36, near: [[foot[0], foot[2]], 40], fresh: true, lights: [{ at: add(hole, less(stand, hole), 0.08), color: HOT, size: 2.2 }, { at: hole, color: AMBER, size: 4.5 }],
    effects: [...Array.from({ length: 6 }, (_, i) => ({ do: 'spray', at: add(hole, less(off(2 * (rnd(i) - 0.5), 6.4 + 2 * (rnd(i + 5) - 0.5), z), off(0, 6.4, z))), color: 0xffc070, light: 1.1, ago: 0.05 + 0.03 * i })), { do: 'debris', at: hole, size: 3, ago: 0.25 }, ...[1, -1].map((s) => ({ do: 'billow', at: off(3 * s, 4.4, z - 4), way: [2 * s, 3, 0], size: 3, life: 1.6, ago: 0.6 }))] };
};
const rises = (id) => seen('It comes up out of the ground', [stands(id, { spin: 0.8, charge: 0.7 }, { at: add(on(...SPOT), [0, -2.5, 0]), pitch: -0.12 }), ...burst(SPOT, 4.7, 1, 0.75), ...clods(Array.from({ length: 9 }, (_, i) => { const a = i * 2.4; return [0, here([3 * sin(a), 0.5, 3 * cos(a)]), [6 * sin(a), 13 + 6 * rnd(i), 6 * cos(a)]]; }), 0.45)], [-9, 6.5, -14], [0, 2.8, 0], { fov: 36 });

// ---------- the sky guard: level, and up ----------
const aims = (id, up, label, eye, look, fov) => {
  const k = SCALE, way = [0, sin(up), -cos(up)], tip = add([0, HIP[id] * k, 0], way, REACH[id] * k), shots = (up ? [7, 15, 23] : [9]).map((d) => add(tip, way, d));
  return seen(label, [stands(id, { up, kick: 0.7, charge: 0.8 }), ...shots.map((p) => ({ ...shotThing(here(p), way), scale: 1.9 }))], eye, look, { fov, lights: [{ at: here(add(tip, way, 0.4)), color: HOT, size: 5 }, { at: here(add(tip, way, 0.9)), color: AMBER, size: 10 }, ...shots.flatMap((p) => [{ at: here(p), color: AMBER, size: 7 }, { at: here(add(p, way, -3)), color: AMBER, size: 4.5 }])] });
};
const level = (id) => aims(id, 0, 'Level, at the ground', [-18, 6, -1], [0, 3.6, -4.2], 46), raised = (id) => aims(id, 1.0, 'Raised, at ships: bursts of four', [-19, 5, 3], [0, 9, -4.5], 58);

// ---------- all beside one another ----------
const ROW = [[TANK, 1], ['skirt', SCALE], ...IDS.map((id) => [id, SCALE])], LINE = (turn = 0.6) => ROW.map(([model, scale], i) => ({ model, at: [0, HIGH, -44.5 + 11.6 * i + (i ? 5.2 : 0)], yaw: WEST - turn, scale, state: {} })), side = { eye: [-190, HIGH + 15, 0], look: [0, HIGH + 4.1, 0], fov: 18, clear: true };

// ---------- among bells, from your ship ----------
const T = 2.3, HEAVY = [['bulwark', -20, -14], ['bulwark', -16, 24], ['digger', 4, 10], ['digger', 18, -20], ['guard', 24, 20], ['guard', 6, -36]];
const mixed = (n, label, eye, look, fov) => {
  const spot = HEAVY.map(([kind, x, z], i) => ({ kind, x, z, turn: 0.3 * (rnd(i + 3) - 0.5) })), clear = CROWD.filter((c) => spot.every((h) => Math.hypot(c.x - 6 - h.x, c.z - h.z) > 9.5)).slice(0, 22), all = clear.map((c) => [c, firesAt(c, T + 1)]);
  const shots = all.flatMap(([c, f]) => f.flatMap((s) => { const d = (T - s) * 150, a = d > 0 && d < 130 ? mouth('skirt', c, s) : null, way = a && unit(less(on(-154, c.z * 1.3, 14), a)); return a ? [[add(a, way, d), way]] : []; }));
  return { label, things: [...spot.map(({ kind, x, z, turn }, i) => ({ model: `${kind} ${n}`, at: on(x, z), yaw: WEST + turn, scale: SCALE, state: { walk: kind === 'guard' ? null : 0.3 * i, ...(i === 1 && { lids: 1 }), ...(i === 4 && { up: 0.9 }) } })), ...all.map(([c, f]) => trooper('skirt', c, T, { shots: f })), ...shots.map(([p, w]) => shotThing(p, w))], eye, look, fov, near: [[0, 0], 80], lights: shots.flatMap(([p, w]) => shotLights(p, w)) };
};
const NEAR = [[-52, 40, 58], [0, 0, 0], 40], FAR = [[-150, 128, 228], [0, 0, 0], 20]; // 80 and 300 off, the second about twice as large as on your screen
export const ROUND = { place: 'cairn', wide: 1500, rows: [
  both('bulwark', 440, close(['great plates carried ahead of it', 'a bell turned mouth up']), 'The bulwark: thick ahead, bare behind. It walks in front of the others'), both('bulwark', 330, (id) => [ready(id), away(id)]),
  both('digger', 440, close(['one long shell wound to a point', 'three thick blades wound shut']), 'The digger: the drill is its own body. It tips over to drill'), both('digger', 330, (id) => [drills(id), rises(id)]),
  both('guard', 440, close(['a bell on its side, firing from its mouth', 'a bell split open, its gun in the gap']), 'The sky guard: one thick gun, for the ground and for the sky'), both('guard', 330, (id) => [level(id), raised(id)]),
  { title: "At one scale: a navy's tank, a bell, then bulwark, digger and sky guard, take 1 and take 2 of each", height: 215, shots: [{ label: '', things: LINE(), ...side }] }, { height: 200, shots: [{ label: '', things: LINE(), ...side, outline: true }] },
  { title: 'Among bells, from your ship', height: 470, font: 24, shots: [1, 2].map((n) => mixed(n, `Take ${n}, close by`, ...NEAR)) }, { height: 440, font: 24, shots: [1, 2].map((n) => mixed(n, `Take ${n}, from 300 off, enlarged`, ...FAR)) },
], alone: Object.fromEntries(IDS.map((id, i) => [`outline-${i + 1}`, [{ height: 500, shots: [0.6, 1.571].map((turn) => ({ label: '', things: [{ model: id, at: [0, HIGH, 0], yaw: WEST - turn, scale: SCALE, state: {} }], ...side, eye: [-60, HIGH + 7, 0], look: [0, HIGH + 3.8, 0], fov: 12, outline: true })) }]])) };
