// The wild needlefin and the husk (the Bloom's growth on a wreck), second round, beside today's: for the owner to pick from.
//   npm run round -- docs/mockups/refresh-two/creatures.js <out> (ONLY=needlefin or ONLY=husk: the one sheet)
import * as THREE from 'three';
import { createRng } from '../../../src/core/rng.js';
import { pickPalette } from '../../../src/gen/palettes.js';
import { planShip } from '../../../src/gen/shipplan.js';
import { createKit } from '../../../src/gen/shipkit/kit.js';
import { BONE, HORN, IVORY, LIGHT, PLUM, along, each, hash, mix, round, shellwork, turnAbout } from '../../../src/gen/shipkit/shellparts.js';
import { drawNeedlefin, outward, sail } from '../../../src/gen/shipkit/needlefin.js';
import { createFins } from '../../../src/render/needlefins.js';
import { buildKitShip } from '../../../src/render/kitship.js';
import { shellPaints } from '../../../src/render/shellcoat.js';
import { buildShipMesh } from '../../../src/render/ships.js';
import { MODELS as ALL } from '../../../scripts/studio/kitmodels.js';

const ACID = 0x86e010, Q = 0.1, { sin, cos, PI } = Math; // each is drawn ten units to its radius, nose at -z
const SIDES = [-1, 1];

// ---------- the needlefin: one mesh, nothing of it moves ----------
/** A thick plate lying flat: its rim round `line` ([x, z] each, at the height `y(x, z)`), `t` deep there, rising to `peak` and falling to `foot`. */
function slab(s, line, { y = () => 0, t = 0.8, bevel = 0.16, peak, foot, paint = BONE, rim = IVORY, under = PLUM }) {
  const N = line.length, middle = mix(peak, foot, 0.5), ring = (h, k) => line.map(([x, z]) => { const p = [x, y(x, z) + h, z]; return [mix(p[0], middle[0], k), p[1], mix(p[2], middle[2], k)]; });
  const R = [ring(-t * 0.5, 0), ring(t * 0.15, 0), ring(t * 0.5, bevel)], band = (a, b) => a.map((p, i) => [p, a[(i + 1) % N], b[(i + 1) % N], b[i]]), fan = (a, c) => a.map((p, i) => [p, a[(i + 1) % N], c, c]);
  outward(s, middle, band(R[0], R[1]), HORN); outward(s, middle, band(R[1], R[2]), rim); fan(R[2], peak).forEach((f, i) => outward(s, middle, [f], typeof paint === 'function' ? paint(i) : paint)); outward(s, middle, fan(R[0], foot), under);
}
/** D: a flat blade: an arrowhead of three plates, the middle one laid over two swept wings, green between them and astern; a short keel. */
function finD(s) {
  s.horn([[0, 0.5, -7.2], [0, 0.5, -3], [0, 0.4, 1.4], [0, 0.3, 5], [0, 0.3, 6.4]], [[0.7, 0.3], [2.9, 0.45], [3.2, 0.5], [2.5, 0.8], [1.5, 0.45]], { n: 6, rows: 4, paint: LIGHT, tip: null });
  slab(s, [[0, -9.4], [1.2, -8], [2.8, -2], [2.7, 3], [1.5, 5.4], [0, 4], [-1.5, 5.4], [-2.7, 3], [-2.8, -2], [-1.2, -8]], { y: () => 1.15, t: 0.7, peak: [0, 2.9, 0.9], foot: [0, 0.7, 0.4] });
  for (const x of SIDES) slab(s, [[x * 0.9, -6.4], [x * 3.2, -4.2], [x * 6.5, 0], [x * 8.8, 6], [x * 8, 8], [x * 5.2, 4.6], [x * 2.6, 4.4], [x * 0.9, 3.2]], { y: (q) => -0.1 - 0.1 * Math.abs(q), t: 0.9, peak: [x * 4.2, 0.75, 1.2], foot: [x * 3, -1.5, 0.6], paint: (i) => (i > 3 && i < 7 ? PLUM : BONE) });
  sail(s, [[[0, -0.2, -2.6], [0, -0.1, 4.2]], [[0, -4.2, 2.8], [0, -4, 5.8]]], [1, 0, 0], 0.6);
}

// ---------- the husk, `c` of the way over its wreck (the wreck's nose at -z), 0 to 1 ----------
const TIMES = [0, 2, 4, 6], STERN = 10.6, LONG = 21.4; // it grows from `STERN` towards the nose
const BUD = [2.6, 5.6, 6.9, 6.9, 5.7, 3.6, 1.2];       // how far out it lies, from stern to nose
const blunt = (v, from) => (v < from ? 1 : Math.sqrt(Math.max(0.1, 1 - ((v - from) / (1.06 - from)) ** 2)));

/** The knot both grow from, over the wreck's stern. */
const stem = (s, flat = 1) => s.horn([[0, -STERN - 1.7, 0], [0, -STERN - 1, 0], [0, -STERN + 0.2, 0], [0, -STERN + 1.5, 0]], [[0.1, 0.1], [1.4, 1.4 * flat], [2.6, 2.6 * flat], [2.7, 2.7 * flat]], { n: 10, rows: 3, paint: BONE, tip: null });

/** A2: a bud: broad plates that wind round the wreck from its stern and meet over its nose, each with a plum flank and a lit lip. */
const huskA = (c) => (s) => s.within(turnAbout([0, 0, 0], [1, 0, 0], -PI / 2), () => {
  const WIND = 1.9, w = mix(0.1, 0.3, c);
  stem(s);
  each(5, (a, i) => {
    const g = Math.min(1, mix(0.17, 1.02, c) + 0.07 * (hash(i, 3) - 0.5) * (1 - c));
    const P = (u, v, deep = 0) => { const q = g * v, x = 2 * u - 1, r = along(BUD, q) * (1 + 0.09 * x) + 0.8 * (1 - Math.abs(x)) * (1 - 0.5 * q) - deep; return round(a + WIND * q + x * 0.53 * blunt(v, mix(0.45, 0.8, g)), r, q * LONG - STERN); };
    s.plate(P, { nu: 4, nv: 7, t: 0.6, out: round(a + WIND * g * 0.5, 1, 0), flow: [0, g], paint: (u, v) => (v * g < 0.13 || u < 0.25 ? PLUM : BONE) });
    s.plate((u, v) => P(0.03 + 0.94 * u, 0.02 + 0.96 * v, 0.5), { nu: 4, nv: 7, thin: true, out: round(a + WIND * g * 0.5, -1, 0), flow: [0, g], paint: PLUM });
    s.horn([0.06, 0.28, 0.5, 0.72, 0.93].map((v) => { const p = P(0.01, v); return [p[0] * 0.95, p[1], p[2] * 0.95]; }), [0.6, 1, 1, 1, 0.4].map((k) => [w * k, w * k]), { n: 4, rows: 8, paint: LIGHT, tip: null });
  });
});

/** B2: thick square scales that creep over the hull in rows from its stern to its nose, each row laid over the last, plum where it has just grown, lit under their free edges. */
const huskB = (c) => (s) => s.within(turnAbout([0, 0, 0], [1, 0, 0], -PI / 2), () => {
  const ROWS = 6, N = 5, skin = (a, q, k) => { const r = along(BUD, q) * k; return [sin(a) * r, q * LONG - STERN, -cos(a) * r * 0.84]; };
  stem(s, 0.84);
  for (let i = 0; i < ROWS; i++) {
    const g = Math.min(1, (mix(0.75, ROWS + 0.5, c) - i) / 1.2);
    if (g > 0.08) each(N, (b, j) => {
      const own = Math.min(1, g * (0.75 + 0.5 * hash(i, j))), a = b + 0.3 * (hash(j, i + 9) - 0.5), q0 = (i - 0.3 + 0.16 * (hash(j, i) - 0.5)) / ROWS, long = (1.36 / ROWS) * mix(0.4, 1, own), half = (PI / N) * mix(0.6, 0.97, own);
      const P = (u, v) => { const x = 2 * u - 1, q = Math.min(1, Math.max(0, q0 + long * v)); return skin(a + x * half * blunt(v, 0.55) * (0.9 + 0.1 * Math.min(1, v * 4)), q, 1.1 - 0.17 * v + 0.07 * (1 - Math.abs(x))); };
      s.plate(P, { nu: 3, nv: 3, t: 0.75, bevel: 0.08, out: [sin(a), 0, -cos(a)], paint: (u, v) => (v > 0.66 ? PLUM : BONE), flow: i / ROWS });
      s.plate((u, v) => { const p = P(0.04 + 0.92 * u, 0.04 + 0.92 * v); return [p[0] - sin(a) * 0.65, p[1], p[2] + cos(a) * 0.65]; }, { nu: 3, nv: 3, thin: true, out: [-sin(a), 0, cos(a)], paint: PLUM, flow: i / ROWS });
      const w = mix(0.22, 0.36, c) * own * Math.min(1, along(BUD, Math.max(0, q0)) / 4.5); s.horn([0.04, 0.5, 0.96].map((u) => { const p = P(u, 0.02); return [p[0] * 0.94, p[1] - 0.1, p[2] * 0.94]; }), [[w, w], [w * 1.2, w * 1.2], [w, w]], { side: [0, 1, 0], n: 4, rows: 2, paint: LIGHT, tip: null });
    }, i % 2 ? 0.5 : 0);
  }
});

// ---------- as the studio stands them ----------
const DRAW = { 'fin c': drawNeedlefin, 'fin d': finD, ...Object.fromEntries(TIMES.flatMap((t) => [[`husk a ${t}`, huskA(t / 6)], [`husk b ${t}`, huskB(t / 6)]])) };
const PLATE = 4; // a middling plate's width, which its marks are measured by
/** One in its paints. It gives off a share of them, as the Bloom's other shelled creatures do in the game, so its far side is not black; its light is `vein` strong. */
function grown(name, radius, vein) {
  const k = createKit({ fine: true }), s = shellwork(k, { size: PLATE, unit: 1 / Q });
  s.within(new THREE.Matrix4().makeScale(Q, Q, Q), () => DRAW[name](s));
  const { object, hull } = buildKitShip(k, { palette: { ...pickPalette(createRng(1), 'creature', 'rider'), rim: 0x3c2a44, fill: 0.34 }, radius: 1, paints: shellPaints(ACID), shell: { inner: ACID, size: PLATE * Q } }), u = hull.material.userData.u;
  u.uShare.value = u.uShare.value.map(() => GIVES); u.uVein.value = vein;
  object.scale.setScalar(radius);
  return object;
}
const GIVES = 0.34, FIN_LIGHT = 1.4;
const TODAY = {
  fin: () => { const fins = createFins(); fins.update([{ ship: { role: 'needlefin', alive: true, radius: 1, ai: {} }, mesh: new THREE.Object3D() }], new THREE.Vector3()); return fins.object; },
  husk: () => { const r = createRng(5), m = buildShipMesh(planShip(r, 'husk', 1), pickPalette(r, 'creature', 'husk'), {}); m.userData?.setGlow?.(0.8); return m.group ?? m; },
};
const thing = (name, radius) => { if (name in DRAW) return grown(name, radius, name.startsWith('fin') ? FIN_LIGHT : 0.3 + 0.18 * name.at(-1)); const o = TODAY[name](); o.scale.multiplyScalar(radius); return o; };
export const trianglesOf = (o) => { let n = 0; o.traverse((m) => { if (m.isMesh) n += (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3; }); return n; };

/** Twenty as they turn together: along a curve, each banked into it. No bend of the body is drawn. */
function shoal(name) {
  const all = new THREE.Group(), one = thing(name, 1);
  for (let i = 0; i < 20; i++) {
    const o = i ? one.clone() : one, hold = new THREE.Group(), g = -0.55 + 1.5 * (i / 19) + 0.12 * (hash(i, 1) - 0.5), R = 26 + 9 * (hash(i, 2) - 0.5);
    hold.position.set(R * sin(g) - 8, 9 * (hash(i, 3) - 0.5) + 3 * g, R * cos(g) - 22);
    hold.rotation.set(0.12 * (hash(i, 4) - 0.5), g - PI / 2 + 0.16 * (hash(i, 5) - 0.5), -0.7 - 0.3 * hash(i, 6), 'YXZ');
    o.scale.setScalar(1.25); hold.add(o); all.add(hold);
  }
  return all;
}
const held = (name, object) => ({ name, pieces: { body: { object } }, pose() {} });
const wreck = ALL.find((m) => m.name === 'dart hegemony');
const FINS = ['fin', 'fin c', 'fin d'];
export const MODELS = [...['husk', ...FINS, ...Object.keys(DRAW).filter((n) => n.startsWith('husk'))].map((n) => held(n, () => thing(n, n.startsWith('husk') ? 10 : 1))), ...FINS.map((n) => held(`shoal ${n}`, () => shoal(n))), wreck];
/** What modelcheck looks at: node tests/tools/modelcheck.mjs --from <a file that exports these as MODELS> --no-tones */
export const DRAWN = Object.entries(DRAW).map(([name, draw]) => ({ name, draw: (k) => draw(shellwork(k, { size: PLATE })) }));

const place = 'space', only = globalThis.process?.env.ONLY ?? 'needlefin', O = [0, 0, 0];
const view = (things, label, eye, more = {}) => ({ label, place, things, eye, look: O, fov: 32, clear: true, ...more });
const AHEAD = [-2.6, 1.9, -2.8], BEHIND = [2.3, 1.7, 3.2];
const fin = (n, label) => [view([{ model: n, at: O }], label, AHEAD), view([{ model: n, at: O }], '', BEHIND), view([{ model: `shoal ${n}`, at: O }], '', [0, 9, 50])];
const husk = (n) => (n === 'husk' ? [{ model: n, at: O }] : [{ model: n, at: O }, { model: wreck.name, at: [0, 0, 0.6], scale: 4.5, state: { burn: 0 } }]);
const near = (v) => v.map((x) => x * 9.2), at = (n, label, eye, more) => view(husk(n), label, eye, more);
const grows = (x, name) => TIMES.map((t) => at(`husk ${x} ${t}`, t ? `${t} s` : `${name}  0 s`, near([-3.2, 1.6, -2.2])));
const SHEETS = {
  needlefin: [
    { title: 'Needlefin: from ahead, from behind, a shoal 50 away', height: 330, font: 38, shots: fin('fin', 'Today') },
    { height: 410, font: 38, shots: fin('fin c', 'C  Shelled dart') }, { height: 410, font: 38, shots: fin('fin d', 'D  Flat blade') },
    { title: 'The shoal 150 away, enlarged', height: 230, font: 34, shots: FINS.map((n) => view([{ model: `shoal ${n}`, at: O }], n === 'fin' ? 'Today' : n.at(-1).toUpperCase(), [0, 27, 148], { zoom: 2.4 })) },
  ],
  husk: [
    { title: 'Husk: it closes over a wreck in 6 seconds', height: 400, font: 38, shots: grows('a', 'A2  Bud') }, { height: 400, font: 38, shots: grows('b', 'B2  Scales') },
    { title: 'From behind, at 4 s', height: 400, font: 38, shots: [at('husk', 'Today', near(BEHIND)), at('husk a 4', 'A2', near(BEHIND)), at('husk b 4', 'B2', near(BEHIND))] },
    { title: '150 away, about to rise, enlarged', height: 330, font: 38, shots: [['husk', 'Today'], ['husk a 6', 'A2'], ['husk b 6', 'B2']].map(([n, l]) => at(n, l, [-100, 55, -97], { fov: 50, zoom: 2 })) },
  ],
};
export const ROUND = { place, wide: 1800, rows: SHEETS[only] };
