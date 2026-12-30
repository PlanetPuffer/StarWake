// The fourth round's two on one sheet: `npm run round -- docs/mockups/rogue-cruiser/sheet-4.js <out>`.
// ONLY=sheath (arm, all): those rows alone. PLAIN=1: each shut and open by itself with no words, for a fresh pair of eyes.
import { FX, put } from '../starwake-boss/fx.js';
import { posed } from './models.js';
import { HOT } from './guns.js';
import { UNIT } from './parts.js';
import { MUZZLE } from './hot.js';
import { FINS as THREE, GUNS as NECK, slid } from './guns-sheath.js';
import { FINS as LEFT, GUNS as ARM, out } from './guns-arm.js';

const ENV = globalThis.process?.env ?? {}, WHO = ['sheath', 'arm'];
const hot = (name, i) => HOT.find((m) => m.name === `${name} ${i}`), cruiser = (id) => ({ name: id, show: { kind: 'cruiser', id } });
export const MODELS = [...HOT, ...WHO.flatMap((n) => [posed(hot(n, 2), `${n} shut`, { act: 0 }), posed(hot(n, 2), `${n} open`, { act: 1 })]), FX, cruiser('vigil'), cruiser('bombard')];

const V = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), unit = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const SHOT = { compact: 0x4fa8ff, hegemony: 0xff8a2a, bloom: 0x8dff4a }, world = (p) => p.map((v) => v * UNIT);
/** Gun `kind` going off at `at` in the ship's drawing (which stands at the origin), looking straight ahead with its head `up`: a flash no wider than its muzzle, and what has left it `far` out. */
function fires(fx, { kind, at, s: size }, up, far) {
  const f = [0, 0, -1], r = unit(cross(f, up)), u = cross(r, f), m = MUZZLE[kind], bore = m.r * size * UNIT, hex = SHOT[kind];
  m.at.forEach(([x, y, z], i) => {
    const p = world([0, 1, 2].map((c) => at[c] + size * (r[c] * x + u[c] * y - f[c] * z)));
    put(fx, 'glow', [V(p, f, bore), bore * 1.9, hex, 0.6], [V(p, f, bore * 0.6), bore, 0xffffff, 0.6]);
    if (kind === 'compact') put(fx, 'beam', [p, V(p, f, 520), bore * 0.42, hex, 0.75]);
    else for (const d of far) put(fx, 'bolt', [V(p, f, d + i * 11), f, bore, bore * (kind === 'bloom' ? 2.6 : 6), hex, kind === 'bloom' ? 0.8 : 1.1]);
  });
}
/** The slug a fin has thrown, `far` out from its end, no wider than the mouth it left. */
function slug(fx, { at, way, long, wide }, along, far) {
  const w = unit(way), p = V(world(V([at[0], at[1], at[2] + along], w, long + 2)), w, far), r = wide * UNIT * 0.3;
  put(fx, 'bolt', [p, w, r, r * 5, 0xff6a1c, 1.2]); put(fx, 'glow', [V(p, w, -r), r * 1.9, 0xff5a14, 0.35]);
}
const FAR = { hegemony: [30, 150], bloom: [22, 100, 178] }, BACK = slid({ act: 1 });
const neck = (fx) => NECK.forEach((g) => fires(fx, g, g.up, FAR[g.kind] ?? [])), wall = (fx) => ARM.forEach((g) => fires(fx, { ...g, at: out(g.at) }, [1, 0, 0], FAR[g.kind] ?? []));
const slugs = { sheath: (fx) => { slug(fx, THREE[0], BACK, 24); slug(fx, THREE[1], BACK, 78); }, arm: (fx) => { slug(fx, LEFT[0], 0, 26); slug(fx, LEFT[1], 0, 82); } };

const OPEN = { act: 1, burn: 3.4 }, SHUT = { act: 0, burn: 0 };
const you = (at, yaw, roll = 0) => ({ model: 'your ship', at, yaw, roll, state: { burn: 4, boost: 0.8 } });
const scene = (name, draw, ship, view) => { const fx = {}; for (const f of draw) f(fx); return { things: [{ model: `${name} 3`, at: [0, 0, 0], state: OPEN }, { model: 'fx', at: [0, 0, 0], state: { fx } }, ship], ...view }; };
/** You by the camera at `eye`, `right` and `down` of the middle of what it looks at, `far` from it. */
const near = (eye, look, right, down, far, ...way) => { const d = unit(V(look, eye, -1)), p = V(V(eye, d, far), [-d[2], 0, d[0]], right); p[1] -= down; return you(p, ...way); };
const chase = (name, eye, look, fov, ...where) => scene(name, [slugs[name]], near(eye, look, ...where, 0, 0.25), { eye, look, fov });

// ---------- the sheet ----------
const shot = (label, view) => ({ label, ...view });
const big = (title, height, label, view) => ({ title, height, font: 40, shots: [shot(label, view)] });
const still = (name, i, eye, state, fov = 46, look = [0, 0, 0]) => ({ things: [{ model: `${name} ${i}`, at: [0, 0, 0], state: { ...SHUT, ...state } }], eye, look, fov });
const strip = (title, name, eye, look, fov, steps) => [steps.slice(0, 2), steps.slice(2)].map((two, r) => ({ ...(r === 0 && { title }), height: 400, font: 34, shots: two.map(([label, act, i]) => shot(label, still(name, i, eye, { act, burn: act * 3 }, fov, look))) }));
const TAKES = {
  sheath: [
    big('H. The sheath', 640, 'Shut and cold: one red blade with a steel point', still('sheath', 0, [280, 100, -230], {}, 38)),
    ...strip('It opens in 2 to 3 seconds', 'sheath', [270, 100, -260], [0, 0, 0], 43, [['1. Shut', 0, 0], ['2. Its red skin slides back', 0.42, 1], ['3. The guns stand up, the fins fold out', 0.66, 2], ['4. Open', 1, 3]]),
    big('The chase', 730, 'Its hot fins throw glowing slugs outward, one after another', chase('sheath', [120, 60, -330], [6, 6, -30], 46, 30, 16, 74)),
    big('It fires a Compact beam, Hegemony shells and Bloom spit', 730, 'Its neck is bare now: shoot that. The dark fin is the safe side', scene('sheath', [neck], near([-240, 84, -330], [-10, 0, -110], -31, 7, 100, 0.2, 0.3), { eye: [-240, 84, -330], look: [-10, 0, -110], fov: 50 })),
  ],
  arm: [
    big('K. The long arm', 640, 'Shut and cold: a red blade lies along its right side', still('arm', 0, [280, 100, -230], {}, 38)),
    ...strip('It opens in 2 to 3 seconds', 'arm', [250, 130, -290], [40, 0, 0], 48, [['1. Shut', 0, 0], ['2. The arm swings out', 0.36, 1], ['3. The guns rise out of it', 0.78, 2], ['4. Open', 1, 3]]),
    big('The chase', 730, 'Guns on one side, hot slugs on the other', chase('arm', [-70, 120, -330], [30, 4, 0], 48, -20, 17, 80)),
    big('The same three guns, all ahead', 730, 'Shoot its bare side, or go by on the left when those fins are dark', scene('arm', [wall], near([190, 140, -370], [60, 0, -70], -3, 12, 100, 0, 0.3), { eye: [190, 140, -370], look: [60, 0, -70], fov: 50 })),
  ],
};
const line = (list, outline, wide, more) => { const gap = 350, n = list.length; return { place: ['blue', 1.2], things: list.map(([model, state = SHUT], i) => ({ model, at: [0, 0, (i - (n - 1) / 2) * -gap], yaw: -0.85, state })), eye: [3000, 1250, 0], look: [0, 0, 0], fov: wide, outline, ...more }; };
const black = [['vigil'], ['bombard']];
const all = [
  { title: 'Both at one scale', height: 480, font: 36, shots: [shot('', line(WHO.map((n) => [`${n} 2`, OPEN]), false, 9))] },
  { height: 360, font: 36, shots: [shot('The navies\' Vigil and Bombard, and you, ringed', line([['vigil'], ['bombard'], ['your ship']], false, 9.03, { look: [0, 0, 40], rings: [{ at: [0, 0, -350], radius: 24, color: 0x9fd8ff, thick: 0.06 }] }))] },
  { height: 330, font: 36, shots: [shot('Shut', line([...WHO.map((n) => [`${n} shut`]), ...black], true, 15.6))] },
  { height: 330, font: 36, shots: [shot('Open', line([...WHO.map((n) => [`${n} open`]), ...black], true, 15.6))] },
];
const only = ENV.ONLY?.split(','), alone = (view) => [{ height: 800, shots: [shot('', view)] }];
export const ROUND = {
  place: 'space', sky: ['blue', 2.1], wide: 1500,
  rows: [...Object.entries(TAKES), ['all', all]].filter(([name]) => !only || only.includes(name)).flatMap(([, rows]) => rows),
  ...(ENV.PLAIN && { alone: Object.fromEntries(WHO.flatMap((n, i) => [[`${i + 1}a`, alone(still(n, 0, [280, 100, -230], {}, 42))], [`${i + 1}b`, alone(still(n, 3, [250, 120, -290], OPEN, 48, [i * 40, 0, 0]))]])) }),
};
