// The rogues' own cruiser, three rough takes on one sheet: `npm run round -- docs/mockups/rogue-cruiser/sheet.js <out>`.
// ONLY=raider (lopsided, opener, all): those rows alone. PLAIN=1: each by itself with no words, for a fresh pair of eyes.
import { FX, put } from '../starwake-boss/fx.js';
import { SHIPS, posed } from './models.js';
import { UNIT } from './parts.js';
import { GUNS } from './raider.js';
import { FLOOR, SHIELDS } from './lopsided.js';
import { RINGS, out } from './opener.js';

const ENV = globalThis.process?.env ?? {};
const cruiser = (id) => ({ name: id, show: { kind: 'cruiser', id } });
export const MODELS = [...SHIPS, posed(SHIPS[2], 'opener open', { act: 1 }), FX, cruiser('vigil'), cruiser('bombard')];

const V = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), RED = 0xff5030, HOT = 0xff8a3a;
/** A place in a ship's own drawing as it stands at `at`, turned `yaw`, in the world's units; `way`: a direction instead. */
const stands = ({ at = [0, 0, 0], yaw = 0 }) => { const c = Math.cos(yaw), n = Math.sin(yaw), turn = ([x, y, z]) => [x * c + z * n, y, z * c - x * n]; return { at: (p) => V(at, turn(p.map((v) => v * UNIT))), way: turn }; };
/** A gun going off: its muzzle's flash, and the shell gone `far` from it, no wider than the barrel. */
function fires(fx, from, way, bore, far, flash = 1) {
  if (flash) { put(fx, 'glow', [V(from, way, bore * 3), bore * 7, RED, 1.1 * flash], [V(from, way, bore * 2), bore * 4, 0xffe0b0, 1.6 * flash]); put(fx, 'flame', [from, way, bore * 2.2, bore * 14, HOT, 1.2 * flash]); }
  for (const f of [far].flat()) put(fx, 'bolt', [V(from, way, f), way, bore * 0.95, bore * 11, RED, 1.8]);
}
/** You, seen over your own tail: at `p`, flying toward `to`, and the eye behind you. */
function seat(p, to, { back = 30, up = 8, side = 0, look = 0.45, fov = 52 } = {}) {
  const d = to.map((v, i) => v - p[i]), l = Math.hypot(...d), f = d.map((v) => v / l), flat = Math.hypot(f[0], f[2]), yaw = Math.atan2(-f[0], -f[2]), right = [-f[2] / flat, 0, f[0] / flat];
  return { you: { model: 'your ship', at: p, yaw, pitch: Math.asin(f[1]), state: { burn: 4, boost: 0.2 } }, eye: V(V(V(p, f, -back), [0, 1, 0], up), right, side), look: V(p, d, look), fov };
}
const shot = (label, things, view) => ({ label, things, ...view });
const BEHIND = { place: ['blue', 5.2] }; // the star round behind, to light what is seen from there
const LIT = { burn: 3 };

// ---------- A, the raider, alongside ----------
function alongside() {
  const me = { at: [0, 0, 0], yaw: 0.1 }, s = stands(me), fx = {};
  GUNS.forEach(([z, x, r], i) => { const long = 8 + i * 0.8, l = r * 0.8 + long, bore = (0.34 + i * 0.03) * UNIT, y = 1.4 + r * (0.42 + 0.04 * (l / r)); for (const b of [-0.36, 0.36]) fires(fx, s.at([x + l + 0.2, y, z + b * r]), s.way([1, 0.03, 0]), bore, [[96, 190], [52], [14]][i], [0.35, 0.75, 1.1][i]); });
  const p = [214, -8, -26];
  return [[{ model: 'raider', ...me, state: { ...LIT, aim: 1 } }, { model: 'fx', at: [0, 0, 0], state: { fx } }, { model: 'your ship', at: p, yaw: 0.2, roll: 0.25, state: { burn: 4, boost: 0.6 } }], { eye: [256, 12, 12], look: [40, 2, -16], fov: 62 }];
}
// ---------- B, the lopsided one, its wall round to you ----------
function broadside() {
  const me = { at: [0, 0, 0], yaw: -0.5 }, s = stands(me), fx = {};
  SHIELDS.forEach(({ x, gun }, i) => { const r = 3.7, l = r * 0.8 + 13, y = FLOOR + 0.7 + r * (0.42 + 0.02 * (l / r)); for (const b of [-0.36, 0.36]) if (i < 2) fires(fx, s.at([x + l + 0.2, y, gun + b * r]), s.way([1, 0.01, 0.05]), 0.72 * UNIT, [[88], [20]][i], [0.3, 1.1][i]); });
  return [[{ model: 'lopsided', ...me, state: { ...LIT, aim: 1 } }, { model: 'fx', at: [0, 0, 0], state: { fx } }], s];
}
// ---------- C, the one that opens, open ----------
function openGuns() {
  const me = { at: [0, 0, 0], yaw: -0.62 }, s = stands(me), fx = {};
  RINGS.forEach(({ z, long, turn }, n) => { for (let i = 0; i < 3; i++) {
    const a = turn + (i / 3) * Math.PI * 2, d = out(a), tip = s.at([d[0] * (long + 5), d[1] * (long + 5), z - 5]);
    const side = out(a + Math.PI / 2), edge = [-1, 1].map((q) => s.at([d[0] * (long + 7) + side[0] * q * 5.6, d[1] * (long + 7) + side[1] * q * 5.6, z - 7]));
    put(fx, 'line', [...edge, 0.8, 0xffb070, 1.1]); put(fx, 'glow', [tip, 20, 0xff5a20, 0.3]);
    if (n < 2) { const e = out(a + Math.PI / 3), q = 6.67 + 3.4 + 1.4; fires(fx, s.at([e[0] * q, e[1] * q, z - 9 - 10]), s.way([0, 0, -1]), 0.46 * UNIT, [[46, 150], [18, 100], [84]][(i + n) % 3], (i + n) % 3 === 1 ? 1 : 0.4); }
  } });
  return [[{ model: 'opener', ...me, state: { ...LIT, act: 1 } }, { model: 'fx', at: [0, 0, 0], state: { fx } }], s];
}

const near = (model, yaw, p, state = {}, o = {}) => { const { you, ...view } = seat(p, [0, 0, 0], o); return [[{ model, at: [0, 0, 0], yaw, state: { ...LIT, ...state } }, you], view]; };
const beam = (model, eye, state = {}, fov = 46, more = {}) => [[{ model, at: [0, 0, 0], state: { ...LIT, burn: 1, ...state } }], { eye, look: [0, 0, 0], fov, ...more }];
const hit = (made, p, o) => { const [things, s] = made, { you, ...view } = seat(s.at(p.map((v) => v / UNIT)), s.at(o.on ?? [0, 0, 0]), o); return [[...things, you], view]; };
const big = (title, height, label, [things, view]) => ({ title, height, font: 36, shots: [shot(label, things, view)] });
const two = (a, b) => ({ height: 470, font: 34, shots: [a, b].map(([label, [things, view]]) => shot(label, things, view)) });

const TAKES = {
  raider: [
    big('A. The raider', 840, 'Far too much engine for its hull. The white one is a navy\'s', near('raider', 2.45, [120, 26, 285], {}, { look: 0.5, side: 9 })),
    two(['From the side', beam('raider', [330, 14, 10])], ['From behind', beam('raider', [-170, 96, 250], {}, 46, BEHIND)]),
    big('It runs you down, then flies beside you', 840, 'Its guns fire front to back. Drop back, go over it, or shoot them off', alongside()),
  ],
  lopsided: [
    big('B. The lopsided one', 840, 'All its armour and guns on one side', near('lopsided', -0.5, [285, 78, -112], {}, { look: 0.5, side: 9 })),
    two(['From the side', beam('lopsided', [330, 14, 0])], ['Its back is bare: engines and fuel', beam('lopsided', [-250, 130, 190], {}, 46, BEHIND)]),
    big('It keeps its wall to you, and fires one gun at a time', 840, 'Shoot its guns out through the gap, or outfly its turn and hit its back', hit(broadside(), [300, 40, -80], { look: 0.5, side: -10 })),
  ],
  opener: [
    big('C. The one that opens', 840, 'Open: cooling vanes, glowing, and guns between them', near('opener', 2.5, [90, 26, 290], { act: 1 }, { look: 0.5, side: 9 })),
    two(['Shut: dark, cold, drifting', beam('opener', [330, 14, 10], { burn: 0 })], ['From the side, open', beam('opener', [330, 14, 10], { act: 1 })]),
    big('It opens, its edges glow, all its guns fire ahead', 840, 'Get out of its front, or shoot vanes off: it overheats and stops firing', hit(openGuns(), [66, 34, -300], { look: 0.5, side: 21 })),
  ],
};
// All at one scale, off their bows and over them; your ship before them.
const line = (list, outline, wide, more) => { const gap = 330, n = list.length, clear = ['blue', 1.2];
  return { place: clear, things: list.map(([model, state = {}, at = [0, 0, 0]], i) => ({ model, at: V([0, 0, (i - (n - 1) / 2) * -gap], at), yaw: 0.75, state: { ...LIT, burn: 0, ...state } })), eye: [3000, 1250, 0], look: [0, 0, 0], fov: wide, outline, ...more }; };
const OURS = (open) => [['raider'], ['lopsided'], open];
const all = [
  { title: 'One scale: A, B and C', height: 430, font: 34, shots: [{ label: '', ...line(OURS(['opener', { act: 1 }]), false, 10.1) }] },
  { height: 430, font: 34, shots: [{ label: 'The navies\' Vigil and Bombard, and you, ringed', ...line([['vigil'], ['bombard'], ['your ship']], false, 10.1, { rings: [{ at: [0, 0, -330], radius: 24, color: 0x9fd8ff, thick: 0.06 }] }) }] },
  { height: 300, font: 34, shots: [{ label: '', ...line([...OURS(['opener open']), ['vigil'], ['bombard']], true, 17.2) }] },
];
const plain = (m, state, yaw) => ({ height: 800, shots: [shot('', [{ model: m, at: [0, 0, 0], yaw, state: { ...LIT, ...state } }], { eye: [0, 90, 345], look: [0, 0, 0], fov: 46, place: ['blue', 5.2] })] });
const only = ENV.ONLY?.split(',');
export const ROUND = {
  place: 'space', sky: ['blue', 2.1], wide: 1500,
  rows: [...Object.entries(TAKES), ['all', all]].filter(([name]) => !only || only.includes(name)).flatMap(([, rows]) => rows),
  ...(ENV.PLAIN && { alone: { 1: [plain('raider', {}, 2.45)], 2: [plain('lopsided', {}, -2.35)], 3: [plain('opener', { act: 1 }, 2.45)] } }),
};
