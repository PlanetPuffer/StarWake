// Look B, for the Compact: a spire hung point down under its own crown, standing on the fire of six great fins; its point is its beam gun.
import { TAU, beam, block, hatch, ngon, pipe, slab, solid, stack, stand } from '../../../src/gen/shipkit/groundparts.js';
import { LOOK, SIDES, UNIT, WALKER_PAINTS, burns, core, joint, lights, mast, plate, rail, turret, withFar, world } from '../../../src/gen/walkers/shared.js';
import { COMMON, dress, flak, gunAt, gunFitting, hingePin, polar, rack, stubs } from './parts.js';

/** Its plan, prow first: a long blunt arrowhead, `r` to its side. */
const PLAN = [[0.24, -1.42], [0.8, -0.72], [1, 0.3], [0.62, 1.16], [-0.62, 1.16], [-1, 0.3], [-0.8, -0.72], [-0.24, -1.42]];
const plan = (r, dz = 0, sz = 1) => PLAN.map(([x, z]) => [x * r, z * r * sz + dz]);
const FINS = [0.62, 1.62, 2.58, -2.58, -1.62, -0.62].map((a, i) => ({ a, name: `fin-${i + 1}` }));
const GUNS = [gunAt('turret-1', [0, 4.75, -5.3], 0, 0.95), gunAt('turret-2', [3.5, 4.75, -1.9], -0.9, 0.85), gunAt('turret-3', [-3.5, 4.75, -1.9], 0.9, 0.85), gunAt('turret-4', [3.4, 4.75, 3.2], -2.0, 0.85), gunAt('turret-5', [-3.4, 4.75, 3.2], 2.0, 0.85), gunAt('turret-6', [0, 4.75, 5.4], Math.PI, 0.85)];
const RACKS = [[4.05, 4.6, 0.75], [-4.05, 4.6, 0.75]], CORE = [0, -4.5, 0];

function body(k, rig) {
  const rows = [[-4.4, plan(2.0)], [-2.2, plan(2.75)], [0.4, plan(3.7)], [0.75, plan(3.45)], [1.15, plan(3.75)], [2.9, plan(5.0)], [3.9, plan(5.35)], [4.5, plan(4.95)]];
  const paint = (b) => (b === 2 || b === 3 ? 'dark' : 'body');
  // Convex a part at a time: its spire, the dark waist, the crown.
  const spire = stack(k, rows.slice(0, 3), { ends: ['dark', 'dark'], paint: 'body' }), waist = stack(k, [[0.3, plan(3.45)], [1.25, plan(3.45)]], { ends: ['dark', 'dark'], paint: 'dark' }), crown = stack(k, rows.slice(4), { ends: ['dark', 'patch'], paint });
  for (let j = 0; j < 8; j++) {
    const blunt = j === 7;
    dress(k, spire.face(0, j), blunt ? 1 : 2, 2, { salt: j, rise: 0.08, paints: ['body', 'body', 'body', 'patch'] });
    dress(k, spire.face(1, j), blunt ? 1 : 3, 2, { salt: j + 9, rise: 0.09, paints: ['body', 'body', 'body', 'patch'], accent: (u, v) => v === 1 && !blunt && u === 1 && j % 2 === 0 });
    dress(k, crown.face(0, j), blunt ? 1 : 3, 2, { salt: j + 20, rise: 0.1, paints: ['body', 'body', 'body', 'patch'] });
    plate(k, crown.face(1, j), [0.02, 0.98], [0.12, 0.88], { paint: j === 7 || j === 1 || j === 5 ? 'accent' : 'body', rise: 0.12 });
    const f = waist.face(0, j), n = blunt ? 1 : 5;
    k.detail(() => { for (let i = 0; i < n; i++) plate(k, f, [(i + 0.2) / n, (i + 0.8) / n], [0.24, 0.72], { paint: 'vein', rise: 0.05 }); });
  }
  void rig;
}

/** The launching mouth, let into its prow under the crown's rim: a lit slot between two lips, a shelf run out of it. */
function mouth(k, rig) {
  solid(k, [[[-1.5, 1.2, -4.2], [1.5, 1.2, -4.2], [1.5, 2.5, -4.6], [-1.5, 2.5, -4.6]], [[-1.15, 1.1, -7.0], [1.15, 1.1, -7.0], [1.3, 2.75, -7.5], [-1.3, 2.75, -7.5]]], { paint: 'body', ends: [null, 'dark'] });
  block(k, [2.0, 0.95, 0.08], [0, 1.45, -7.24], { paint: 'vein' });
  for (const x of [-0.5, 0.5]) block(k, [0.1, 1.1, 0.16], [x, 1.4, -7.28], { paint: 'dark' });
  slab(k, [[-6.6, 0.85], [-9.4, 1.12], [-9.4, 1.28], [-6.6, 1.35]], -0.95, 0.95, { ends: ['accent', 'accent'], paint: 'patch' });
  for (const s of SIDES) { slab(k, [[-6.6, 1.0], [-8.6, 1.2], [-7.7, 2.9], [-6.6, 2.9]], s * 1.02, s * 1.32, { ends: ['body', 'body'] }); for (let i = 0; i < 4; i++) rig.act('mouth', { delay: i / 5 }, () => block(k, [0.16, 0.08, 0.36], [s * 0.72, 1.3, -9.1 + i * 0.6], { paint: 'lamp' })); }
  slab(k, [[-6.6, 2.75], [-8.3, 2.95], [-7.4, 3.5], [-6.6, 3.5]], -1.4, 1.4, { ends: ['accent', 'accent'], paint: 'accent' });
}

/** Its tower: one tall raked sail off the after deck, its bridge a visor on the leading edge. */
function sail(k) {
  const leaf = (w, z0, z1) => [[0, z0], [w, z0 + (z1 - z0) * 0.3], [w * 0.8, z1], [-w * 0.8, z1], [-w, z0 + (z1 - z0) * 0.3]];
  const h = stack(k, [[4.4, leaf(1.9, -2.6, 4.2)], [6.0, leaf(1.35, -0.9, 4.6)], [8.6, leaf(0.85, 1.6, 5.0)], [9.5, leaf(0.4, 3.2, 5.1)]], { ends: [null, 'accent'], paint: 'body' });
  for (let b = 0; b < 3; b++) for (let j = 0; j < 5; j++) dress(k, h.face(b, j), j === 1 || j === 3 ? 2 : 1, b === 1 ? 3 : 2, { salt: 30 + b * 5 + j, paints: ['body', 'body', 'patch'], accent: (u, v) => b === 1 && v === 1 && (j === 1 || j === 3) });
  const v = stack(k, [[6.5, leaf(1.75, -1.3, 2.6)], [6.75, leaf(2.0, -1.6, 2.8)], [7.2, leaf(1.95, -1.3, 2.8)], [7.5, leaf(1.4, -0.4, 2.8)]], { ends: ['dark', 'patch'], paint: (b) => (b === 1 ? 'dark' : 'body') });
  for (const j of [0, 4]) plate(k, v.face(1, j), [0.05, 0.95], [0.2, 0.85], { paint: 'vein', rise: 0.05 });
  for (const j of [0, 4]) plate(k, v.face(2, j), [0.05, 0.95], [0.1, 0.9], { paint: 'accent', rise: 0.06 });
  mast(k, [0, 9.4, 4.4], 2.2); mast(k, [0.9, 7.4, 2.2], 1.2); mast(k, [-0.9, 7.4, 2.2], 1.0);
  for (const s of SIDES) rail(k, [[s * 1.3, 4.52, -6.2], [s * 4.3, 4.52, -2.9], [s * 4.75, 4.52, 1.2]]);
  hatch(k, [1.0, 4.52, -3.6], 0.3);
}

/** Fin `f`: a deep blade of armour off the crown, out and down to a burner that holds up its sixth; it leans out as the fort climbs. */
function fin(k, rig, { a, name }) {
  const c = Math.cos(a), s = Math.sin(a), put = ([x, y, r]) => [r * s - x * c, y, -x * s - r * c], TURN = { turn: [0, 0, 0] };
  const web = (line, w, o) => k.turned(put, () => slab(k, line, -w, w, o)); // `line` of [out, up]
  k.turned(put, () => slab(k, [[1.9, -2.6], [4.4, -1.9], [5.6, 1.4], [5.6, 4.1], [3.4, 4.3]], -0.42, 0.42, { ends: ['dark', 'dark'], paint: 'dark' }));
  rig.act(name, {}, () => joint(k, polar(a, 5.2, 3.1), ({ fittings }) => { const t = 0.16 * fittings[name].open; TURN.turn[0] = -c * t * -1; TURN.turn[2] = s * t; return TURN; }, () => {
    web([[3.0, -2.5], [5.4, -4.0], [8.5, -3.2], [9.1, 3.2], [7.2, 7.3], [5.0, 4.3]], 0.55, { ends: ['body', 'body'] });
    web([[5.7, -1.0], [5.9, -3.7], [8.4, -3.7], [8.75, -0.4], [7.3, 1.4]], 0.98, { ends: ['body', 'body'] });
    for (const e of SIDES) k.turned(put, () => { // plates down both its cheeks
      const q = (pts) => { const l = pts.map(([r, y, x]) => [e * x, y, r]); return e > 0 ? l : l.toReversed(); };
      dress(k, q([[5.1, 1.2, 0.55], [5.1, 4.3, 0.55], [8.2, 4.7, 0.55], [8.85, 1.2, 0.55]]), 2, 3, { salt: 50, paints: ['body', 'body', 'patch'], accent: (u, v) => v === 1 && u === 1 });
      dress(k, q([[6.0, -3.6, 0.98], [5.8, -1.1, 0.98], [8.6, -0.6, 0.98], [8.35, -3.6, 0.98]]), 3, 2, { salt: 60, paints: ['body', 'patch', 'body'], accent: (u) => u === 0 });
      dress(k, q([[3.3, -2.3, 0.55], [4.9, 1.0, 0.55], [5.6, 1.0, 0.55], [5.6, -3.5, 0.55]]), 3, 1, { salt: 61, paints: ['body', 'patch'] });
      dress(k, q([[5.4, 4.5, 0.55], [7.1, 7.0, 0.55], [7.35, 6.7, 0.55], [8.2, 4.85, 0.55]]), 1, 2, { salt: 62, accent: (u, v) => v === (e > 0 ? 1 : 0) });
      dress(k, q([[5.9, -0.7, 0.98], [7.2, 1.2, 0.98], [7.45, 1.1, 0.98], [8.6, -0.4, 0.98]]), 1, 1, { salt: 64 });
    });
    k.turned(put, () => {
      slab(k, [[8.2, -2.6], [8.95, -2.4], [9.55, 3.3], [8.7, 3.2]], -0.3, 0.3, { ends: ['accent', 'accent'], paint: 'accent' }); // its leading edge
      slab(k, [[8.7, 3.1], [9.55, 3.2], [7.4, 7.9], [6.9, 7.2]], -0.3, 0.3, { ends: ['accent', 'accent'], paint: 'accent' });
      const ring = (w, r0, r1, y) => [[-w, y, r0], [w, y, r0], [w * 1.0, y, r1], [-w, y, r1]];
      solid(k, [ring(0.86, 6.0, 8.3, -3.6), ring(1.25, 5.6, 8.75, -4.7)], { paint: 'dark', ends: [null, 'metal'] });
      block(k, [2.1, 0.16, 2.6], [0, -4.8, 7.18], { paint: 'fire' });
      for (const x of [-0.5, 0.5]) block(k, [0.14, 0.4, 2.8], [x, -4.88, 7.18], { paint: 'dark' });
      for (const e of SIDES) for (let i = 0; i < 3; i++) rig.act(name, { delay: i / 4 }, () => block(k, [0.16, 0.2, 1.7], [e * (0.9 + i * 0.12), -3.95 - i * 0.3, 7.18], { paint: 'lamp' }));
    });
  }));
  stubs(k, rig, name, [[-0.3, 1.9, 5.5], [0.3, 3.0, 5.6], [-0.2, 3.8, 5.6], [0.3, 0.4, 5.0], [-0.2, -1.0, 4.5], [0.1, -1.8, 4.2]].map(put), put([0, -0.15, 1]), 1.3);
  rig.act(name, { when: 'gone' }, () => k.turned(put, () => slab(k, [[3.9, -1.6], [4.75, -1.5], [5.75, 1.5], [5.75, 3.7], [4.6, 3.6]], -0.24, 0.24, { ends: ['lamp', 'lamp'], paint: 'lamp' }))); // its root, white hot
  rig.act(name, { when: 'gone' }, () => { for (const [x, y] of [[-0.3, 3.4], [0.25, 2.6]]) { pipe(k, put([x, y, 5.4]), put([x * 1.6, y - 0.6, 7.2]), 0.12, { n: 5, paint: 'metal' }); pipe(k, put([x * 1.6, y - 0.6, 7.2]), put([x * 2.2, y - 2.1, 7.7]), 0.12, { n: 5, paint: 'metal' }); } });
}

/** Its point: six long jaws shut round the beam gun, that part to fire; half its fins gone, they fall away and the core hangs bare. */
function point(k, rig) {
  const [, y] = CORE;
  stack(k, [[y - 0.3, ngon(12, 1.7)], [y + 0.3, ngon(12, 1.95)]], { paint: 'dark', ends: ['soot', null] });
  stand(k, [0, y - 0.2, 0], [0, 0, Math.PI], () => core(k, rig, 'core', 1.45, 2.5));
  rig.act('core', {}, () => pipe(k, [0, y - 2.5, 0], [0, y - 7.4, 0], 0.26, { r1: 0.2, n: 8, paint: 'metal' }));
  for (const d of [3.4, 4.5, 5.6]) rig.act('core', {}, () => stack(k, [[y - d - 0.2, ngon(8, 0.44)], [y - d + 0.2, ngon(8, 0.44)]], { paint: 'dark', ends: ['dark', 'dark'] }));
  rig.act('beam', {}, () => { stack(k, [[y - 7.9, ngon(8, 0.12)], [y - 7.5, ngon(8, 0.42)], [y - 7.0, ngon(8, 0.3)]], { paint: 'lamp', ends: ['lamp', 'lamp'] }); });
  for (let i = 0; i < 4; i++) rig.act('beam', { delay: i / 5 }, () => stack(k, [[y - 6.4 + i * 1.12, ngon(8, 0.34)], [y - 6.2 + i * 1.12, ngon(8, 0.34)]], { paint: 'lamp', ends: ['lamp', 'lamp'] }));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU, hinge = polar(a, 1.95, y + 0.1);
    hingePin(k, hinge, [Math.cos(a), 0, Math.sin(a)], 0.7, 0.24);
    rig.act('house', { how: 'turn', hinge, axis: [Math.cos(a), 0, Math.sin(a)], turn: 1.35 }, () => {
      const cut = (r, yy, half, t) => [polar(a - half, r, yy), polar(a, r * 1.02, yy), polar(a + half, r, yy), polar(a + half, r - t, yy), polar(a - half, r - t, yy)];
      const h = solid(k, [cut(2.0, y + 0.05, 0.48, 0.25), cut(2.2, y - 1.3, 0.48, 0.25), cut(1.4, y - 4.4, 0.46, 0.3), cut(0.62, y - 7.3, 0.4, 0.2)], { ends: ['dark', 'dark'], paint: (b, j) => (j === 3 ? 'soot' : j > 1 ? 'dark' : 'body') });
      for (let b = 0; b < 3; b++) for (const j of [0, 1]) dress(k, h.face(b, j), 1, b === 1 ? 3 : 2, { salt: 70 + b + j, rise: 0.08, gap: 0.05, paints: ['body', 'body', 'patch'], accent: (u, v) => b === 2 || (b === 1 && v === 2) });
    });
  }
}

export const FIRE = withFar({
  id: 'sky-fire', name: 'B, the hanging spire', unit: UNIT, length: 230, engined: false,
  fittings: [...FINS.map((f) => ({ name: f.name, kind: 'lift', at: world(polar(f.a, 7.2, -1.5)), normal: [0, 1, 0], size: [50, 60], wound: burns(polar(f.a, 5.4, 1.4), polar(f.a, 0.7, 0.7), 22, 42, 300) })), ...COMMON({ coreAt: [0, -6, 0], coreR: 14, racks: RACKS, flakAt: [0, 4.7, -2.9] }), ...GUNS.map(gunFitting)],
  scars: [], soot: [{ at: [0, 60, 50], r: 14, scuff: 1 }],
  look: { ...LOOK, paints: WALKER_PAINTS.compact },
  draw(k, rig) {
    body(k, rig); mouth(k, rig); sail(k); point(k, rig);
    for (const f of FINS) fin(k, rig, f);
    GUNS.forEach((g) => turret(k, rig, g));
    flak(k, rig, [0, 4.7, -2.9], 0.85);
    RACKS.forEach((p, i) => rack(k, rig, `rack-${i + 1}`, p, Math.PI / 2, 3));
  },
});
void beam;
