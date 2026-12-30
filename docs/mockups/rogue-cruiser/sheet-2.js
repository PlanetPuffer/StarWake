// The second round's three on one sheet: `npm run round -- docs/mockups/rogue-cruiser/sheet-2.js <out>`.
// ONLY=blade (split, tow, all): those rows alone. PLAIN=1: each by itself with no words, for a fresh pair of eyes.
import { FX, put } from '../starwake-boss/fx.js';
import { HOT, posed } from './models.js';
import { UNIT } from './parts.js';
import { MUZZLE } from './hot.js';
import { GUNS as FAN } from './fan.js';
import { AIM, GUNS as SPLIT, PART } from './split.js';
import { GUNS as TOW } from './tow.js';

const ENV = globalThis.process?.env ?? {}, WHO = ['blade', 'split', 'tow'];
const hot = (name, i) => HOT.find((m) => m.name === `${name} ${i}`), cruiser = (id) => ({ name: id, show: { kind: 'cruiser', id } });
export const MODELS = [...HOT, ...WHO.map((n) => posed(hot(n, 2), `${n} open`, { act: 1 })), FX, cruiser('vigil'), cruiser('bombard')];

const V = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), unit = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** A place in a ship's own drawing as it stands at `at`, turned `yaw`, in the world's units; `way`: a direction instead. */
const stands = ({ at = [0, 0, 0], yaw = 0 }) => { const c = Math.cos(yaw), n = Math.sin(yaw), turn = ([x, y, z]) => [x * c + z * n, y, z * c - x * n]; return { at: (p) => V(at, turn(p.map((v) => v * UNIT))), way: turn }; };
const SHOT = { compact: 0x4fa8ff, hegemony: 0xff8a2a, bloom: 0x8dff4a };
/** Gun `kind` going off at `at` (in the ship's drawing), looking `way` with its head `up`: a flash no wider than its muzzle, and what has left it `far` out. */
function fires(fx, s, { kind, at, s: size }, way, up, far, flash = 1) {
  const f = unit(way), r = unit(cross(f, up)), u = cross(r, f), m = MUZZLE[kind], bore = m.r * size * UNIT, w = s.way(f), hex = SHOT[kind];
  m.at.forEach(([x, y, z], i) => {
    const p = s.at([0, 1, 2].map((c) => at[c] + size * (r[c] * x + u[c] * y - f[c] * z)));
    if (flash) put(fx, 'glow', [V(p, w, bore), bore * 1.9, hex, 0.6 * flash], [V(p, w, bore * 0.6), bore, 0xffffff, 0.6 * flash]);
    if (kind === 'compact') put(fx, 'beam', [p, V(p, w, 420), bore * 0.42, hex, 0.75]);
    else for (const d of far) put(fx, 'bolt', [V(p, w, d + i * 9), w, bore, bore * (kind === 'bloom' ? 2.6 : 6), hex, kind === 'bloom' ? 0.8 : 1.1]);
  });
}
const OPEN = { act: 1, burn: 3.4 }, SHUT = { act: 0, burn: 0 };
const you = (at, yaw, roll = 0) => ({ model: 'your ship', at, yaw, roll, state: { burn: 4, boost: 0.8 } });

// ---------- firing ----------
function broadside() { // D, on your left as you fly
  const me = { at: [0, 0, 0], yaw: 0 }, s = stands(me), fx = {}, far = { hegemony: [26, 120], bloom: [18, 84, 150] };
  for (const g of FAN.filter((v) => v.a > 0)) { const side = g.a > 1, way = side ? [1, 0, -0.25] : [1, 0, -0.12], lean = side ? 0 : way.reduce((q, w, c) => q + w * g.up[c], 0); fires(fx, s, g, way.map((v, c) => v - (side ? 0 : g.up[c] * lean)), side ? [0, 1, 0] : g.up, far[g.kind] ?? []); }
  return { things: [{ model: 'blade 3', ...me, state: { ...OPEN, aim: 1 } }, { model: 'fx', at: [0, 0, 0], state: { fx } }, you([191, 14, -141], 0.12, 0.3)], eye: [290, 60, -190], look: [44, 8, -20], fov: 50 };
}
function round() { // E, one prow by on each side of you
  const me = { at: [0, 0, 0], yaw: 0 }, s = stands(me), fx = {}, far = { hegemony: [16, 78], bloom: [12, 60] };
  for (const g of SPLIT) fires(fx, s, { ...g, at: [g.side * (PART + 2.8), g.y, g.z] }, [-g.side * Math.sin(AIM), 0, -Math.cos(AIM)], [0, 1, 0], far[g.kind] ?? []);
  return { things: [{ model: 'split 3', ...me, state: { ...OPEN, aim: 1 } }, { model: 'fx', at: [0, 0, 0], state: { fx } }, you([-7, 33, -178], 0, -0.15)], eye: [-26, 52, -236], look: [2, -2, -50], fov: 62 };
}
function swung() { // F, its tail swung wide toward you
  const me = { at: [0, 0, 0], yaw: 0.5 }, s = stands(me), fx = {}, far = { hegemony: [24, 118], bloom: [20, 92] };
  for (const g of TOW) { const way = [1, 0, -0.35], lean = way.reduce((q, w, c) => q + w * g.up[c], 0) * 0.8; fires(fx, s, g, way.map((v, c) => v - g.up[c] * lean), g.up, far[g.kind] ?? []); }
  return { things: [{ model: 'tow 3', ...me, state: { ...OPEN, aim: 1 } }, { model: 'fx', at: [0, 0, 0], state: { fx } }, you([262, 10, -10], 0.4, 0.3)], eye: [350, 60, 130], look: [40, -4, 30], fov: 54 };
}
// ---------- the sheet ----------
const shot = (label, view) => ({ label, ...view });
const big = (title, height, label, view) => ({ title, height, font: 38, shots: [shot(label, view)] });
/** It coming at you: seen from `eye`, ahead of you both, looking back; you `right` and `down` of the middle, near by. */
const chase = (name, i, state, eye, look, fov, right = 23, down = 14, far = 68) => { const d = unit(V(look, eye, -1)), p = V(V(eye, d, far), [-d[2], 0, d[0]], right); p[1] -= down; return  ({ things: [{ model: `${name} ${i}`, at: [0, 0, 0], state: { ...OPEN, ...state } }, you(p, 0, 0.25)], eye, look, fov }); };
const still = (name, i, eye, state, fov = 46, more = {}) => ({ things: [{ model: `${name} ${i}`, at: [0, 0, 0], state: { ...SHUT, ...state } }], eye, look: [0, 0, 0], fov, ...more });
const strip = (name, eye, look, fov) => ({ height: 260, font: 30, shots: [['Cold', 0, 0], ['It lights', 0.35, 1], ['Hot', 0.75, 2], ['White hot', 1, 3]].map(([label, act, i]) => shot(label, { ...still(name, i, eye, { act, burn: act * 3 }, fov), look })) });
const TAKES = {
  blade: [
    big('D. The blade', 470, 'Shut and cold: great slabs lie closed over its engines', still('blade', 0, [300, 92, -190], {}, 44)),
    big('The chase', 660, 'It throws its slabs open to run you down, and they heat up', chase('blade', 3, {}, [104, 62, -372], [2, 2, -40], 50)),
    big('Beside you', 650, 'Blue is a Compact gun, orange a Hegemony gun, green a Bloom gun. Shoot slabs off and it overheats', broadside()),
    strip('blade', [250, 100, -300], [0, 10, 0], 50),
  ],
  split: [
    big('E. The split', 470, 'Shut and cold: one long hull, half red, half steel', still('split', 0, [250, 130, -230], {}, 44)),
    big('The chase', 660, 'When it reaches you it parts in two', chase('split', 2, { act: 0.7 }, [96, 74, -350], [2, -6, -80], 46)),
    big('Round you', 650, 'One half goes by on each side, guns inside. Go up, go down, or brake hard', round()),
    strip('split', [200, 190, -300], [6, -16, -14], 46),
  ],
  tow: [
    big('F. Engines first', 470, 'Shut and cold: the engines lie back round the hull', still('tow', 0, [300, 92, -190], {}, 50)),
    big('The chase', 660, 'The engines shoot out ahead and drag it after you', chase('tow', 3, {}, [150, 60, -350], [6, 0, -50], 50, 41, 10)),
    big('Beside you', 650, 'Its tail swings wide as it turns, with all the guns on it. Shoot an engine out and it spins', swung()),
    strip('tow', [280, 110, -270], [0, 0, 0], 46),
  ],
};
const line = (list, outline, wide, more) => { const gap = 330, n = list.length; return { place: ['blue', 1.2], things: list.map(([model, state = SHUT], i) => ({ model, at: [0, 0, (i - (n - 1) / 2) * -gap], yaw: 0.75, state })), eye: [3000, 1250, 0], look: [0, 0, 0], fov: wide, outline, ...more }; };
const all = [
  { title: 'All three at one scale', height: 380, font: 34, shots: [shot('', line(WHO.map((n) => [`${n} 2`, OPEN]), false, 10.4))] },
  { height: 330, font: 34, shots: [shot('The navies\' Vigil and Bombard, and you, ringed', line([['vigil'], ['bombard'], ['your ship']], false, 9.03, { look: [0, 0, 40],  rings: [{ at: [0, 0, -330], radius: 24, color: 0x9fd8ff, thick: 0.06 }] }))] },
  { height: 270, font: 34, shots: [shot('', line([...WHO.map((n) => [`${n} open`]), ['vigil'], ['bombard']], true, 17.4))] },
];
const only = ENV.ONLY?.split(','), alone = (things) => [{ height: 800, shots: [shot('', things)] }];
export const ROUND = {
  place: 'space', sky: ['blue', 2.1], wide: 1500,
  rows: [...Object.entries(TAKES), ['all', all]].filter(([name]) => !only || only.includes(name)).flatMap(([, rows]) => rows),
  ...(ENV.PLAIN && { alone: { 1: alone(still('blade', 2, [230, 90, -330], OPEN, 50)), 2: alone(still('split', 2, [230, 150, -300], OPEN, 48)), 3: alone(still('tow', 2, [280, 90, -270], OPEN, 48)) } }),
};
