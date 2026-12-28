// Look C, for the Hegemony: an ironclad airship, six armoured gas cells two abreast along a spine, a warship's keel slung under them.
import { TAU, beam, block, hatch, loft, ngon, pipe, slab, solid, stack } from '../../../src/gen/shipkit/groundparts.js';
import { LOOK, SIDES, UNIT, WALKER_PAINTS, burns, funnel, joint, lights, mast, plate, rail, turret, withFar, world } from '../../../src/gen/walkers/shared.js';
import { COMMON, belly, both, dress, flak, gunAt, gunFitting, polar, rack, stubs } from './parts.js';

/** The right half of the great hull's section, from under its spine round to the top; `f` how much of it, `at` middle height. */
const HALF = [[0.9, -2.5], [3.4, -3.0], [6.0, -1.7], [7.0, 0.6], [5.9, 2.9], [3.4, 4.1], [0.9, 3.5]];
const MID = 0.6, sized = (f, g = f) => HALF.map(([x, y]) => [x < 1 ? x : 0.9 + (x - 0.9) * f, MID + (y - MID) * g]);
const BAYS = [[-9.3, -3.7, 0.86, 1], [-2.9, 2.9, 1.02, 1.02], [3.7, 9.1, 1, 0.8]]; // from, to, and how full at each end
const CELLS = SIDES.flatMap((s) => BAYS.map((b, i) => ({ s, b, i, name: `cell-${i + (s > 0 ? 1 : 4)}` })));
const GUNS = [gunAt('turret-1', [0, 4.35, -7.2], 0, 0.95), gunAt('turret-2', [0, 4.35, 6.6], Math.PI, 0.95), gunAt('turret-3', [7.05, 1.55, -3.3], -1.3, 0.8), gunAt('turret-4', [-7.05, 1.55, -3.3], 1.3, 0.8), gunAt('turret-5', [6.95, 1.55, 3.3], -1.8, 0.8), gunAt('turret-6', [-6.95, 1.55, 3.3], 1.8, 0.8)];
const RACKS = [[1.55, 4.15, 3.3], [-1.55, 4.15, 3.3]], CORE = [0, -6.75, 1.0];

/** Bulkheads between the cells, whole across it, proud of them and capped; the spine they are strung on; the ram at its nose, the tail cone. */
function frame(k) {
  for (const [z, f] of [[-9.6, 0.9], [-3.3, 1.06], [3.3, 1.06], [9.4, 0.84]]) {
    const h = loft(k, [[z - 0.34, both(sized(f * 0.98))], [z, both(sized(f * 1.03))], [z + 0.34, both(sized(f * 0.98))]], { paint: 'dark', ends: ['soot', 'soot'] });
    for (let j = 0; j < 14; j++) if (j !== 6 && j !== 13) for (const b of [0, 1]) plate(k, h.face(b, j), [0.06, 0.94], [0.08, 0.92], { paint: j % 7 === 3 ? 'accent' : 'metal', rise: 0.1 });
  }
  block(k, [2.1, 6.2, 19], [0, -2.5, 0], { paint: 'dark' });
  const d = block(k, [2.3, 0.5, 18.6], [0, 3.75, 0], { paint: 'patch', cap: 'body' }); void d;
  for (const s of SIDES) rail(k, [[s * 1.05, 4.24, -9], [s * 1.05, 4.24, -4.4]]);
  // The ram: three slopes to a blunt iron beak, a brow over it.
  const nose = loft(k, [[-15.6, both(sized(0.03, 0.62))], [-13.8, both(sized(0.4, 0.78))], [-11.8, both(sized(0.72, 0.88))], [-9.9, both(sized(0.88, 0.93))]], { ends: ['accent', 'dark'], paint: (b, j) => (j === 6 || j === 13 ? 'dark' : 'body') });
  for (let b = 0; b < 3; b++) for (let j = 0; j < 14; j++) if (j !== 6 && j !== 13) dress(k, nose.face(b, j), b && j % 7 > 0 && j % 7 < 5 ? 2 : 1, b ? 3 : 1, { salt: b * 14 + j, rise: 0.11, gap: 0.05, accent: (u, v) => b === 1 && v === 0 && (j % 7 === 2 || j % 7 === 3 || j % 7 === 4), paints: ['body', 'body', 'patch'] });
  slab(k, [[-17.4, 0.9], [-15.8, 2.9], [-9.8, 4.3], [-9.8, 3.0], [-15.4, -1.5], [-16.6, -0.9]], -0.3, 0.3, { ends: ['metal', 'metal'], paint: 'dark' });
  slab(k, [[-15.4, -0.4], [-15.2, -1.7], [-9.8, -2.9], [-9.8, -1.6]], -0.46, 0.46, { ends: ['dark', 'dark'], paint: 'dark' });
  const tail = loft(k, [[9.7, both(sized(0.82, 0.84))], [12.4, both(sized(0.56, 0.6))], [14.8, both(sized(0.24, 0.3))]], { ends: ['dark', 'dark'], paint: (b, j) => (j === 6 || j === 13 ? 'dark' : 'body') });
  for (let b = 0; b < 2; b++) for (let j = 0; j < 14; j++) if (j !== 6 && j !== 13) dress(k, tail.face(b, j), 1, 2, { salt: b * 14 + j + 40, rise: 0.09, gap: 0.05, paints: ['body', 'body', 'patch'] });
}

/** One cell: armour over a gas bag, lit slits down its flank where the burner under it shows; shot, its skin is gone and its ribs stand in the fire. */
function cell(k, rig, { s, b: [z0, z1, f0, f1], name }) {
  const side = (f) => sized(f).map(([x, y]) => [s * x, y]), at = (t) => z0 + (z1 - z0) * t, f = (t) => f0 + (f1 - f0) * t;
  rig.act(name, {}, () => {
    const h = loft(k, [[at(0), side(f(0) * 0.93)], [at(0.16), side(f(0.16) * 1.0)], [at(0.84), side(f(0.84) * 1.0)], [at(1), side(f(1) * 0.93)]], { ends: ['dark', 'dark'], paint: 'body' });
    for (let j = 0; j < 6; j++) {
      dress(k, h.face(1, j), 1, j === 2 || j === 3 ? 4 : 3, { salt: j * 5 + z0, rise: 0.12, gap: 0.05, edge: 0.03, paints: ['body', 'body', 'patch', 'body'], accent: (u, v) => j === 4 && v === 1 && name.endsWith(s > 0 ? '2' : '5') });
      for (const b of [0, 2]) plate(k, h.face(b, j), [0.05, 0.95], [0.12, 0.88], { paint: 'patch', rise: 0.06 });
    }
  });
  const glow = (u, j, v0, v1, paint) => { const p = (t) => side(f(t) * 1.0), A = p(u)[j], B = p(u)[j + 1], C = p(u + 0.045)[j + 1], D = p(u + 0.045)[j], q = [[...A, at(u)], [...B, at(u)], [...C, at(u + 0.045)], [...D, at(u + 0.045)]]; plate(k, s > 0 ? q : [q[1], q[0], q[3], q[2]], s > 0 ? [0, 1].map((x) => (x ? v1 : v0)) : [1 - v1, 1 - v0], [0, 1], { rise: 0.16, slope: 0.02, paint }); };
  for (let i = 0; i < 5; i++) rig.act(name, { delay: i / 6 }, () => { glow(0.24 + i * 0.12, 1, 0.3, 0.95, 'lamp'); glow(0.24 + i * 0.12, 2, 0.05, 0.62, 'lamp'); });
  // The burner under it.
  const x = s * 3.7, z = at(0.5), y = MID + (-3.0 - MID) * f(0.5);
  rig.act(name, {}, () => stack(k, [[y - 0.75, ngon(8, 1.05)], [y - 0.55, ngon(8, 1.15)], [y + 0.5, ngon(8, 0.85)]].map(([v, l]) => [v, l.map(([a, b]) => [a + x, b + z])]), { paint: 'dark', ends: ['fire', null] }));
  // Shot: ribs, stringers and what is left of its plates.
  rig.act(name, { when: 'gone' }, () => {
    for (const t of [0.2, 0.42, 0.62, 0.82]) { const p = side(f(t) * 0.95); for (let j = 0; j < 6; j++) if (!(t === 0.42 && j === 3) && !(t === 0.62 && j === 4)) beam(k, [[...p[j], at(t)], [...p[j + 1], at(t)]], [[0.42, 0.3]], { paint: 'metal', side: [0, 0, 1] }); }
    for (const j of [1, 2, 4, 5]) beam(k, [0, 0.3, 0.6, 1].map((t) => [...side(f(t) * 0.94)[j], at(t)]), [[0.26, 0.2]], { paint: 'metal', side: [1, 0, 0] });
    for (const [j, t, u] of [[1, 0.0, 0.3], [4, 0.0, 0.26], [2, 0.74, 1.0], [5, 0.7, 1.0]]) { const p = (q) => side(f(q) * 0.97); solid(k, [[[...p(t)[j], at(t)], [...p(t)[j + 1], at(t)], [...p(u)[j + 1].map((v, i) => (i ? v - 0.3 : v)), at(u) + 0.3], [...p(u)[j], at(u)]], [[...p(t)[j].map((v) => v * 0.97), at(t)], [...p(t)[j + 1].map((v) => v * 0.97), at(t)], [...p(u)[j + 1].map((v, i) => (i ? v - 0.3 : v) * 0.97), at(u) + 0.3], [...p(u)[j].map((v) => v * 0.97), at(u)]]], { paint: 'soot', ends: ['body', 'soot'] }); }
    stack(k, [[y + 0.6, ngon(9, 1.6)], [y + 1.6, ngon(9, 2.0)], [y + 3.2, ngon(9, 1.4)], [y + 4.6, ngon(9, 0.3)]].map(([v, l], i) => [v, l.map(([a, b], q) => [a * (1 + 0.2 * Math.sin(q * 5 + i)) + x * 0.72, b * 1.1 + z + 0.4 * Math.sin(i * 2)])]), { paint: (b, j) => ((b + j) % 3 ? 'lamp' : 'soot'), ends: ['soot', 'lamp'] });
  });
  stubs(k, rig, name, [1, 3, 5].map((j) => [...side(f(0.02) * 0.96)[j], at(0.02)]), [s * 0.5, 0.2, 0.9], 0.8);
}

/** Its tail: four great swept fins, and a screw behind each side one that turns. */
function tail(k) {
  for (const s of SIDES) {
    const h = solid(k, [[[s * 1.6, 0.35, 8.6], [s * 1.6, 0.35, 14.6], [s * 1.6, 0.95, 14.6], [s * 1.6, 0.95, 8.6]], [[s * 8.8, 0.48, 12.8], [s * 8.8, 0.48, 16.2], [s * 8.8, 0.82, 16.2], [s * 8.8, 0.82, 12.8]]], { paint: 'body', ends: [null, 'accent'] });
    for (const j of [0, 2]) dress(k, h.face(0, j), 3, 3, { salt: 80 + j, accent: (u, v) => v === 2 });
    loft(k, [[11.6, ngon(8, 0.5).map(([a, b]) => [a + s * 5.4, b + 0.65])], [12.6, ngon(8, 0.85).map(([a, b]) => [a + s * 5.4, b + 0.65])], [16.0, ngon(8, 0.7).map(([a, b]) => [a + s * 5.4, b + 0.65])]], { paint: (b) => (b ? 'body' : 'accent'), ends: ['dark', 'dark'] });
    const SPIN = { turn: [0, 0, 0] }, hub = [s * 5.4, 0.65, 16.3];
    joint(k, hub, ({ fittings }) => { SPIN.turn[2] = s * fittings.flak.yaw * 3; return SPIN; }, () => k.turned(([x, y, z]) => [hub[0] + x, hub[1] - z, hub[2] + y], () => {
      stack(k, [[-0.4, ngon(8, 0.62)], [0.3, ngon(8, 0.55)], [0.9, ngon(8, 0.12)]], { paint: 'accent' });
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; beam(k, [polar(a, 0.4), polar(a + 0.1, 1.3), polar(a + 0.24, 2.3), polar(a + 0.36, 3.1)], [[0.5, 0.26], [1.0, 0.18], [1.15, 0.12], [0.8, 0.06]], { paint: i % 3 ? 'patch' : 'accent', side: [Math.cos(a) * 0.8, 0.6, Math.sin(a) * 0.8] }); }
    }));
  }
  for (const [y0, y1, d] of [[2.2, 8.4, 1], [-0.9, -5.6, -1]]) {
    const h = solid(k, [[[-0.36, y0, 7.6], [0.36, y0, 7.6], [0.36, y0, 14.4], [-0.36, y0, 14.4]], [[-0.16, y1, 13.0], [0.16, y1, 13.0], [0.16, y1, 16.4], [-0.16, y1, 16.4]]], { paint: 'body', ends: [null, 'accent'] });
    for (const j of [1, 3]) dress(k, h.face(0, j), 3, 4, { salt: 90 + d + j, accent: (u, v) => v === 3 || (d > 0 && v === 1 && u === 1) });
  }
}

/** The keel slung under it: a warship's hull with the launching deck in its bow, on a dark web of trunks. */
function keel(k, rig) {
  const sec = (w, top, bot) => both([[w * 0.55, bot], [w, bot * 0.45 + top * 0.55], [w * 0.92, top]]);
  for (const z of [-6.4, -1.8, 2.8, 6.6]) solid(k, [[[-1.5, -4.9, z - 1.1], [1.5, -4.9, z - 1.1], [1.5, -4.9, z + 1.1], [-1.5, -4.9, z + 1.1]], [[-0.8, -2.0, z - 0.5], [0.8, -2.0, z - 0.5], [0.8, -2.0, z + 1.6], [-0.8, -2.0, z + 1.6]]], { paint: 'dark', ends: [null, null] });
  for (const s of SIDES) for (const z of [-7.8, -4.1, 0.5, 4.8]) pipe(k, [s * 1.9, -4.7, z], [s * 3.6, -1.9, z * 0.92], 0.3, { n: 6, paint: 'metal' });
  const h = loft(k, [[-8.6, sec(2.3, -4.55, -6.7)], [-3, sec(2.75, -4.5, -7.1)], [4.5, sec(2.75, -4.5, -7.0)], [9.2, sec(1.7, -4.7, -6.2)]], { ends: ['soot', 'dark'], paint: 'body' });
  for (let b = 0; b < 3; b++) for (let j = 0; j < 6; j++) if (j !== 2) dress(k, h.face(b, j), 1, 3, { salt: 60 + b * 6 + j, paints: ['body', 'body', 'patch'], accent: (u, v) => j === 1 && b === 0 && v === 0 });
  for (const s of SIDES) lights(k, [s * 2.86, -5.2, -2.6], [s * 2.86, -5.2, 3.8], 9, { w: 0.3, h: 0.16, yaw: -s * Math.PI / 2, skip: (i) => i % 4 === 3 });
  // Its bow: open, a roof over a tongue.
  loft(k, [[-11.4, [[-1.9, -4.95], [1.9, -4.95], [1.5, -4.6], [-1.5, -4.6]]], [-8.5, [[-2.35, -5.0], [2.35, -5.0], [2.1, -4.3], [-2.1, -4.3]]]], { ends: ['accent', 'dark'], paint: (b, j) => (j ? 'accent' : 'dark') });
  loft(k, [[-13.0, [[-1.2, -6.75], [1.2, -6.75], [1.5, -6.45], [-1.5, -6.45]]], [-8.5, [[-1.7, -6.95], [1.7, -6.95], [2.3, -6.3], [-2.3, -6.3]]]], { ends: ['accent', 'dark'], paint: 'patch' });
  for (const s of SIDES) { slab(k, [[-10.8, -6.45], [-8.5, -6.45], [-8.5, -4.9], [-10.8, -4.9]], s * 1.95, s * 2.3); for (let i = 0; i < 4; i++) rig.act('mouth', { delay: i / 5 }, () => block(k, [0.18, 0.08, 0.44], [s * (1.3 + i * 0.1), -6.42, -12.5 + i * 0.95], { paint: 'lamp' })); }
  block(k, [3.4, 1.0, 0.06], [0, -6.15, -8.66], { paint: 'vein' });
  for (const x of [-0.8, 0.8]) block(k, [0.14, 1.4, 0.18], [x, -6.4, -8.7], { paint: 'dark' });
  for (const x of [-0.8, 0.8]) { loft(k, [[8.8, ngon(8, 0.5).map(([a, b]) => [a + x, b - 5.4])], [10.2, ngon(8, 0.72).map(([a, b]) => [a + x, b - 5.4])]], { paint: 'dark', ends: ['dark', 'fire'] }); }
}
/** On its back: the bridge, a low house let into the spine. */
function top(k) {
  const at = (w, z0, z1) => [[-w * 0.6, z0], [w * 0.6, z0], [w, z0 + 0.8], [w, z1], [-w, z1], [-w, z0 + 0.8]];
  const h = stack(k, [[4.0, at(1.5, -1.9, 2.2)], [5.0, at(1.25, -1.4, 2.0)], [5.15, at(1.65, -1.9, 1.7)], [5.75, at(1.55, -1.7, 1.6)], [6.05, at(1.1, -1.0, 1.3)]], { ends: [null, 'patch'], paint: (b) => (b === 2 ? 'dark' : 'body') });
  for (let j = 0; j < 6; j++) { plate(k, h.face(0, j), [0.08, 0.92], [0.1, 0.9], { paint: 'body' }); plate(k, h.face(3, j), [0.06, 0.94], [0.1, 0.9], { paint: 'accent' }); if (j !== 3) plate(k, h.face(2, j), [0.06, 0.94], [0.24, 0.76], { paint: 'vein', rise: 0.04 }); }
  mast(k, [0, 6.0, 0.6], 2.2); funnel(k, [0.5, 4.1, 2.6], 1.7, 0.3, 0.5); funnel(k, [-0.5, 4.1, 2.6], 1.7, 0.3, 0.5);
  hatch(k, [0, 4.26, -5.4], 0.3);
}

export const GAS = withFar({
  id: 'sky-gas', name: 'C, the ironclad airship', unit: UNIT, length: 320, engined: false,
  fittings: [...CELLS.map(({ s, b: [z0, z1], name }) => ({ name, kind: 'lift', at: world([s * 4, 0.5, (z0 + z1) / 2]), normal: [s, 0, 0], size: [70, 60], wound: burns([s * 4.4, 1.4, (z0 + z1) / 2], [s * 0.3, 1, 0], 26, 62, 300) })), ...COMMON({ coreAt: [0, -7.6, 1], racks: RACKS, flakAt: [0, 4.3, -3.4] }), ...GUNS.map(gunFitting)],
  scars: [], soot: [{ at: [0, 40, 40], r: 14, scuff: 1 }],
  look: { ...LOOK, paints: WALKER_PAINTS.hegemony },
  draw(k, rig) {
    frame(k); tail(k); keel(k, rig); top(k);
    for (const c of CELLS) cell(k, rig, c);
    GUNS.forEach((g) => turret(k, rig, g));
    flak(k, rig, [0, 4.3, -3.4], 0.85);
    RACKS.forEach((p, i) => rack(k, rig, `rack-${i + 1}`, p, Math.PI / 2, 4));
    belly(k, rig, CORE, { r: 1.05, h: 1.6 });
  },
});
