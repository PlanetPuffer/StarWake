// The keep (docs/superpowers/specs/2026-12-24-planet-fights-design.md, section 1): a tower on five thick legs, guns round
// its foot, flak on its shoulders, missiles in its crown. It has no front. Drawn into the ship kit in the body's own frame
// (../walkerplan.js), UNIT of the world's to one of its lengths.
import { ONE, TAU, beam, block, door, into, loft, ngon, oct, pipe, rect, rungs, solid, stack, stand } from '../shipkit/groundparts.js';
import { WALKERS } from '../walkerplan.js';
import { LOOK, SIDES, UNIT, WALKER_PAINTS, burns, core, funnel, joint, legDesign, lights, mast, missileHatch, plate, rail, turret, units, withFar, world } from './shared.js';

const W = WALKERS.keep, OFF = 0.3, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
/** Round the tower, `n` times, each facing out along its own -z; its corners stand over its legs. */
const about = (k, n, draw, off = 0) => { for (let i = 0; i < n; i++) stand(k, [0, 0, 0], [0, -(OFF + ((i + off) / n) * TAU), 0], () => draw(i)); };
/** Ten corners `r` round, turned as its legs are. */
const ten = (r) => ngon(10, r).map(([x, z]) => [x * Math.cos(OFF) - z * Math.sin(OFF), x * Math.sin(OFF) + z * Math.cos(OFF)]);

/** Hazard bars across a raised plate on `face`, `rise` off it. */
const bars = (k, face, rise) => k.detail(() => {
  const on = (u, v) => face[0].map((_, i) => { const low = face[0][i] + (face[1][i] - face[0][i]) * u, high = face[3][i] + (face[2][i] - face[3][i]) * u; return low + (high - low) * v; });
  for (let i = 0; i < 4; i++) { const u = 0.13 + i * 0.18; plate(k, [on(u, 0.14), on(u + 0.09, 0.14), on(u + 0.2, 0.86), on(u + 0.11, 0.86)], [0, 1], [0, 1], { paint: 'soot', rise }); }
});

/** Its foot: a drum of ten faces that overhangs its legs, armour lapped round it, its belly full of works. */
function base(k) {
  const g = stack(k, [[-0.8, ten(3.2)], [-0.2, ten(4.0)], [1.0, ten(4.1)], [1.75, ten(3.5)]], { paint: (b) => (b === 0 ? 'dark' : b === 2 ? 'patch' : 'body'), ends: [null, 'dark'] });
  for (let j = 0; j < 10; j++) {
    plate(k, g.face(1, j), [0.05, 0.95], [0.06, 0.94], { paint: j % 5 === 2 ? 'accent' : 'body', rise: 0.16 });
    if (j % 5 === 2) bars(k, g.face(1, j), 0.19);
    plate(k, g.face(2, j), [0.08, 0.92], [0.1, 0.9], { paint: j % 2 ? 'body' : 'patch', rise: 0.08 });
    plate(k, g.face(0, j), [0.12, 0.88], [0.12, 0.7], { paint: 'dark', rise: 0.07 });
  }
  // Under it: a stepped keel, a ring of vents that glow, chains of pipe.
  stack(k, [[-2.0, ten(1.3)], [-1.5, ten(2.2)], [-0.78, ten(2.7)]], { paint: (b) => (b ? 'dark' : 'patch'), ends: ['soot', null] });
  about(k, 5, () => {
    block(k, [0.9, 0.2, 0.34], [0, -1.5, -2.35], { paint: 'dark' });
    block(k, [0.7, 0.08, 0.06], [0, -1.42, -2.54], { paint: 'vein' });
    pipe(k, [0.5, -1.7, -1.4], [0.7, -0.5, -3.1], 0.13, { n: 6, paint: 'metal' });
    pipe(k, [-0.5, -1.7, -1.4], [-0.7, -0.5, -3.1], 0.13, { n: 6, paint: 'metal' });
  }, 0.5);
  // The sockets its legs' balls turn in.
  about(k, 5, () => {
    stack(k, [[-1.2, rect(3.0, 1.9, 0.4, 0, -3.45)], [0.95, rect(2.7, 1.9, 0.4, 0, -3.5)], [1.25, rect(2.2, 1.3, 0.3, 0, -3.4)]], { paint: 'patch', ends: ['dark', 'body'] });
    for (const s of SIDES) { beam(k, [[s * 1.45, -1.0, -3.2], [s * 1.52, 0.0, -4.3], [s * 1.32, 0.95, -4.35], [s * 1.2, 1.35, -3.5]], [[0.7, 0.3], [0.8, 0.34], [0.6, 0.3], [0.4, 0.2]], { paint: 'body', side: [0, 0.2, 1] }); }
    block(k, [1.7, 0.14, 0.1], [0, 1.02, -4.42], { paint: 'accent' });
  });
  // What its guns stand on: a pier out of its foot under each.
  about(k, 5, () => {
    const g = solid(k, [[[-1.1, -0.3, -3.4], [1.1, -0.3, -3.4], [0.8, 0.1, -4.4], [-0.8, 0.1, -4.4]], [[-1.4, 0.8, -2.9], [1.4, 0.8, -2.9], [1.2, 0.8, -5.6], [-1.2, 0.8, -5.6]], [[-1.4, 1.55, -2.8], [1.4, 1.55, -2.8], [1.2, 1.55, -5.7], [-1.2, 1.55, -5.7]]], { paint: (b) => (b ? 'body' : 'dark'), ends: ['dark', 'patch'] });
    plate(k, g.face(1, 2), [0.08, 0.92], [0.1, 0.9], { paint: 'accent', rise: 0.09 });
    bars(k, g.face(1, 2), 0.11);
    for (const s of SIDES) pipe(k, [s * 0.9, 0.5, -4.7], [s * 0.7, -0.55, -3.7], 0.12, { n: 6, paint: 'metal' });
  }, 0.5);
  rail(k, Array.from({ length: 20 }, (_, i) => { const a = (i / 20) * TAU; return [Math.sin(a) * 3.32, 1.76, -Math.cos(a) * 3.32]; }), 0.26);
}
/** The tower: ten buttresses that lean in to a gallery, windows between them in rows, a crown on top. */
function tower(k) {
  stack(k, [[1.7, ten(2.95)], [5.4, ten(2.35)]], { paint: 'dark', ends: [null, null] });
  about(k, 10, (i) => {
    const h = solid(k, [ // a buttress, deep at its foot
      [[-0.56, 1.7, -2.6], [0.56, 1.7, -2.6], [0.44, 1.7, -3.3], [-0.44, 1.7, -3.3]],
      [[-0.5, 3.4, -2.34], [0.5, 3.4, -2.34], [0.38, 3.4, -2.96], [-0.38, 3.4, -2.96]],
      [[-0.46, 5.3, -2.15], [0.46, 5.3, -2.15], [0.36, 5.5, -3.02], [-0.36, 5.5, -3.02]],
    ], { paint: i % 2 ? 'body' : 'patch', ends: [null, 'dark'] });
    for (const b of [0, 1]) plate(k, h.face(b, 2), [0.14, 0.86], [0.08, 0.92], { paint: b === 0 && i % 2 === 0 ? 'accent' : 'body', rise: 0.09 });
  }, 0.5);
  about(k, 10, (i) => {
    lights(k, [0, 2.55, -2.7], [0, 4.75, -2.35], 5, { w: 0.26, h: 0.13, skip: (n) => (n * 5 + i * 3) % 4 === 0 });
    k.detail(() => { if (i % 5 === 1) { door(k, [0, 1.72, -2.82], 0.7, 0); } if (i % 5 === 3) rungs(k, [0, 1.8, -2.82], 17, 0.2, 0.3, 0, 0.16); });
  });
  // The gallery the flak rides round, and the works over it.
  const g = stack(k, [[5.2, ten(2.4)], [5.72, ten(3.3)], [5.95, ten(3.3)], [6.0, ten(2.6)]], { paint: (b) => (b === 1 ? 'accent' : 'dark'), ends: ['dark', 'metal'] });
  for (let j = 0; j < 10; j++) plate(k, g.face(0, j), [0.14, 0.86], [0.2, 0.84], { paint: 'patch', rise: 0.06 });
  // (6.0 to 6.7: the turning ring, below.)
  const h = stack(k, [[5.98, ten(1.95)], [7.0, ten(1.95)], [7.5, ten(2.6)], [8.4, ten(2.62)], [8.9, ten(2.1)]], { paint: (b) => (b === 2 ? 'body' : b === 3 ? 'patch' : 'dark'), ends: [null, 'dark'] });
  for (let j = 0; j < 10; j++) plate(k, h.face(1, j), [0.16, 0.84], [0.14, 0.86], { paint: 'patch', rise: 0.07 }); // corbels under the shoulders
  about(k, 5, (i) => { block(k, [0.62, 1.12, 0.3], [0, 7.42, -2.5], { paint: i % 2 ? 'accent' : 'patch', top: [0.8, 0.7] }); }, 0.5);
  about(k, 10, (i) => { if (i % 3) lights(k, [-0.3, 7.95, -2.48], [0.3, 7.95, -2.48], 2, { w: 0.28, h: 0.14 }); });
  for (const [a, h] of [[OFF, 3.4], [OFF + 0.4 * TAU, 2.5]]) mast(k, [Math.sin(a) * 3.5, 1.7, -Math.cos(a) * 3.5], h + 1); // on its foot's deck, clear of what turns and falls open above
  funnel(k, [Math.sin(OFF - 0.2 * TAU) * 3.36, 1.6, -Math.cos(OFF - 0.2 * TAU) * 3.36], 2.5, 0.32);
}

const SPIN = { turn: [0, 0, 0] }, LAY = { turn: [0, 0, 0], slide: [0, 0, 0] };
/** The flak: a ring that turns round its shoulders, a nest of two short fat barrels on either side. */
function flak(k, rig) {
  const g = W.guns.find((o) => o.name === 'flak'), [, y] = units(g.at);
  rig.act('flak', {}, () => joint(k, [0, y, 0], ({ fittings }) => { SPIN.turn[1] = fittings.flak.yaw; return SPIN; }, () => {
    stack(k, [[y - 0.27, ngon(14, 2.5)], [y + 0.22, ngon(14, 2.38)]], { paint: 'metal', ends: ['dark', 'dark'] });
    for (const s of SIDES) {
      stand(k, [s * 2.75, y, 0], [0, 0, 0], () => {
        solid(k, [[[-0.6, -0.25, -1.1], [0.6, -0.25, -1.1], [0.5, 0.34, -0.8], [-0.5, 0.34, -0.8]], [[-0.7, -0.25, 0.35], [0.7, -0.25, 0.35], [0.56, 0.7, 0.35], [-0.56, 0.7, 0.35]], [[-0.5, -0.2, 1.2], [0.5, -0.2, 1.2], [0.4, 0.46, 1.1], [-0.4, 0.46, 1.1]]], { ends: ['dark', 'dark'], paint: (b) => (b ? 'patch' : 'body') });
        block(k, [0.14, 0.62, 1.5], [s * 0.7, -0.12, 0.1], { paint: 'accent', top: [1, 0.6] });
        block(k, [0.3, 0.1, 0.3], [0, 0.64, 0.4], { paint: 'lamp' });
      });
      joint(k, [s * 2.75, y, -0.3], ({ fittings }) => { LAY.turn[0] = clamp(fittings.flak.pitch, -g.dip, g.lift); LAY.slide[2] = 0.3 * fittings.flak.kick; return LAY; }, () => into(k, [s * 2.75, y, -0.3], ONE, () => {
        for (const x of [-0.24, 0.24]) {
          pipe(k, [x, 0, 0.2], [x, 0, -1.4], 0.21, { n: 8, paint: 'dark' });
          pipe(k, [x, 0, -1.3], [x, 0, -2.5], 0.14, { n: 8, paint: 'metal' });
          loft(k, [[-2.8, oct(x, 0, 0.18, 8)], [-2.3, oct(x, 0, 0.27, 8)], [-2.2, oct(x, 0, 0.15, 8)]], { paint: 'accent', ends: ['lamp', 'dark'] });
        }
        block(k, [0.86, 0.4, 0.5], [0, -0.2, -0.4], { paint: 'dark', top: [0.9, 0.7] });
      }));
    }
  }));
  rig.act('flak', { when: 'gone' }, () => { for (const s of SIDES) for (let i = 0; i < 4; i++) stand(k, [s * (2.5 + 0.12 * i), y - 0.32, -0.7 + i * 0.45], [0.5 - i * 0.3, i, s * 0.5], () => block(k, [0.4, 0.5, 0.1], [0, 0, 0], { paint: i % 2 ? 'dark' : 'patch', top: [0.4, 1] })); });
}
/** Its crown: five horned plates round its shoulders, a leaf of each shut over its core. They part to let a missile up between them, and fall right back when its house falls open. */
function crown(k, rig) {
  into(k, [0, 8.86, 0], ONE, () => core(k, rig, 'core', 1.0, 1.75));
  for (let i = 0; i < 5; i++) {
    const a = OFF + (i / 5) * TAU, out = [Math.sin(a), 0, -Math.cos(a)], hinge = [out[0] * RIM, 8.86, out[2] * RIM], axis = [Math.cos(a), 0, Math.sin(a)];
    const petal = () => stand(k, [0, 0, 0], [0, -a, 0], () => {
      const row = ([y, r, h, t]) => [[-h, y, -r + t], [h, y, -r + t], [h * 0.72, y, -r - t * 0.5], [-h * 0.72, y, -r - t * 0.5]];
      const g = solid(k, [[8.84, RIM, 1.24, 0.2], [9.8, 2.34, 1.34, 0.24], [11.1, 2.06, 0.86, 0.24], [12.6, 1.5, 0.34, 0.16], [13.7, 1.34, 0.06, 0.06]].map(row), { paint: (b) => (b === 3 ? 'accent' : b === 1 ? 'body' : 'patch'), ends: ['dark', 'accent'] });
      plate(k, g.face(0, 2), [0.08, 0.92], [0.12, 0.9], { paint: 'accent', rise: 0.09 });
      bars(k, g.face(0, 2), 0.11);
      for (const [v0, v1] of [[0.05, 0.48], [0.53, 0.95]]) plate(k, g.face(1, 2), [0.1, 0.9], [v0, v1], { paint: 'body', rise: 0.1 });
      plate(k, g.face(2, 2), [0.14, 0.86], [0.06, 0.8], { paint: 'body', rise: 0.07 });
      solid(k, [[[-1.2, 10.2, -1.98], [1.2, 10.2, -1.98], [1.08, 10.42, -2.0], [-1.08, 10.42, -2.0]], [[-0.62, 10.95, -1.0], [0.62, 10.95, -1.0], [0.56, 11.12, -1.06], [-0.56, 11.12, -1.06]], [[-0.04, 11.2, -0.06], [0.04, 11.2, -0.06], [0.04, 11.32, -0.08], [-0.04, 11.32, -0.08]]], { paint: (b) => (b ? 'patch' : 'dark'), ends: ['dark', 'dark'] }); // its leaf over the core
      k.detail(() => { for (const s of SIDES) pipe(k, [s * 0.5, 8.95, -1.86], [s * 0.42, 10.9, -1.82], 0.07, { n: 5, paint: 'metal' }); });
    });
    stand(k, [0, 0, 0], [0, -a, 0], () => block(k, [0.9, 0.44, 0.34], [0, 8.5, -RIM - 0.08], { paint: 'metal' })); // its hinge
    rig.act('house', { how: 'turn', hinge, axis: axis.map((v) => -v), turn: 1.95 }, petal);
  }
  // Between the plates, the missiles, in their tubes: a lamp under each nose.
  about(k, 5, (i) => {
    pipe(k, [0, 8.4, -TUBE], [0, 9.55, -TUBE], 0.32, { n: 8, paint: 'dark', cap: 'soot' });
    rig.act('missiles', { how: 'round', way: turnedBy(OFF + ((i + 0.5) / 5) * TAU, [0, 0.65, 0]), delay: i / 5 }, () => stack(k, [[8.85, moved(0.2)], [9.95, moved(0.2)], [10.35, moved(0.05)]], { paint: (b) => (b ? 'accent' : 'flesh'), ends: [null, 'accent'] }));
    rig.act('missiles', {}, () => stack(k, [[9.5, moved(0.36)], [9.62, moved(0.36)]], { paint: 'lamp', ends: ['dark', 'dark'] }));
  }, 0.5);
}
const RIM = 2.1, TUBE = 1.55;
const moved = (r) => ngon(8, r).map(([x, z]) => [x, z - TUBE]);
const turnedBy = (a, [x, y, z]) => [x * Math.cos(a) - z * Math.sin(a), y, x * Math.sin(a) + z * Math.cos(a)];

const FITTINGS = [
  { name: 'core', kind: 'core', at: W.core.at, normal: [0, 1, 0], size: [30, 30], wound: burns([0, 9.0, 0], [0, 1, 0], 17, 34, 220) },
  { name: 'house', kind: 'house', at: [0, 105, 0], normal: [0, 1, 0], size: [36, 36], wound: null },
  { name: 'missiles', kind: 'missiles', at: [0, 95, 0], normal: [0, 1, 0], size: [36, 36], wound: null },
  { name: 'flak', kind: 'flak', at: [0, 63, 0], normal: [0, 1, 0], size: [60, 22], wound: burns([2.75, 6.3, 0], [1, 0, 0], 10, 14) },
  ...W.hatches.map((at, i) => ({ name: `hatch-${i + 1}`, kind: 'hatch', at, normal: [0, 1, 0], size: [16, 16], wound: null })),
  ...W.guns.filter((g) => g.kind === 'turret').map((g) => ({ name: g.name, kind: 'turret', at: g.at, normal: [0, 1, 0], size: [18, 18], yaw: g.rest, wound: burns(units(g.at), [0, 1, 0], 14, 17) })),
];
export const KEEP = withFar({
  id: 'walker-keep', name: W.name, unit: UNIT, length: 190, engined: false, fittings: FITTINGS,
  scars: [[0.9, 0.4, 4.1, 'foot'], [2.9, 3.6, 2.9, 'tower'], [5.2, 7.9, 2.6, 'crown']].map(([a, y, r, name]) => ({ name, wound: burns([Math.sin(a) * r, y, -Math.cos(a) * r], [Math.sin(a), 0, -Math.cos(a)], 14, 17, 90) })),
  soot: [{ at: [13, 92, 12], r: 5, along: [0.3, -0.9, 0.2], long: 34, dark: 0.8 }, ...[0.8, 2.2].map((a) => ({ at: world([Math.sin(a) * 3.6, 1.75, -Math.cos(a) * 3.6]), r: 14, scuff: 1 }))],
  look: { ...LOOK, paints: WALKER_PAINTS[W.side] },
  draw(k, rig) {
    base(k); tower(k); flak(k, rig); crown(k, rig);
    W.guns.filter((g) => g.kind === 'turret').forEach((g) => turret(k, rig, g));
    W.hatches.forEach((h, i) => missileHatch(k, rig, `hatch-${i + 1}`, units(h), 0.5));
  },
});
export const KEEP_LEG = legDesign(W, 'greave');
