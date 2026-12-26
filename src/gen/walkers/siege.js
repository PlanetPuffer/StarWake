// The siege gun (docs/superpowers/specs/2026-12-24-planet-fights-design.md, section 1): one gun as long as the whole
// machine, slung low in a horseshoe of armour open at the front, six tall legs arching over it. Drawn into the ship kit in
// the body's own frame (../walkerplan.js), UNIT of the world's to one of its lengths.
import { ONE, TAU, beam, block, door, hatch, into, loft, ngon, oct, pipe, run, rungs, solid, stack, stand } from '../shipkit/groundparts.js';
import { WALKERS } from '../walkerplan.js';
import { LOOK, SIDES, UNIT, WALKER_PAINTS, burns, core, funnel, joint, legDesign, lights, mast, missileHatch, plate, rail, turret, units, withFar, world } from './shared.js';

const W = WALKERS.siege, DEG = Math.PI / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const R = 4.3, OPEN = 38, PIECES = 10;
/** The horseshoe's section, [out from its middle line, up], going round: a sloped outer belt, a deck, a dark inner wall. */
const SECTION = [[-0.8, -0.72], [0.45, -0.86], [1.12, -0.2], [0.92, 0.52], [0.42, 0.92], [-0.62, 0.92], [-0.98, 0.3]];
const at = (deg, r, y) => [Math.sin(deg * DEG) * r, y, -Math.cos(deg * DEG) * r];

/** The horseshoe: ten blocks, armoured outside, a deck to walk on top, dark ribs within. */
function yoke(k) {
  const step = (360 - 2 * OPEN) / PIECES, ring = (deg, grow = 1) => SECTION.map(([o, y]) => at(deg, R + o * grow, y * grow));
  for (let i = 0; i < PIECES; i++) {
    const a = OPEN + i * step, b = a + step, end = i === 0 || i === PIECES - 1;
    const s = solid(k, [ring(a + 0.6), ring(b - 0.6)], { ends: ['dark', 'dark'], paint: (_, j) => (j === 4 ? 'patch' : j > 4 || j === 0 ? 'dark' : 'body') });
    if (i < PIECES - 1) solid(k, [ring(b - 0.7, 0.93), ring(b + 0.7, 0.93)], { ends: [null, null], paint: 'dark' }); // the joint between two
    plate(k, s.face(0, 2), [0.05, 0.95], [0.1, 0.92], { paint: end ? 'accent' : 'body', rise: 0.12 });
    plate(k, s.face(0, 1), [0.08, 0.92], [0.12, 0.9], { paint: i % 3 === 1 ? 'body' : 'patch', rise: 0.09 });
    plate(k, s.face(0, 3), [0.1, 0.9], [0.1, 0.9], { paint: i % 4 === 2 ? 'accent' : 'body', rise: 0.05 });
    const mid = (a + b) / 2;
    k.detail(() => {
      for (const d of [-9, 0, 9]) stand(k, at(mid + d, R - 0.92, -0.05), [0, -(mid + d) * DEG, 0], () => block(k, [0.16, 0.7, 0.16], [0, -0.3, 0], { paint: 'metal' }));
      lights(k, at(mid - 8, R + 1.18, -0.02), at(mid + 8, R + 1.18, -0.02), 5, { w: 0.2, h: 0.09, yaw: -mid * DEG, skip: (n) => (n * 3 + i) % 4 === 0 });
      stand(k, at(mid, R + 0.94, -0.52), [0, -mid * DEG, 0], () => block(k, [0.9, 0.14, 0.2], [0, 0, 0], { paint: 'dark' }));
    });
  }
  rail(k, Array.from({ length: 11 }, (_, i) => at(96 + i * 16.8, R - 0.5, 0.93)).filter((p) => Math.abs(p[0]) > 2.1));
  k.detail(() => { for (const s of SIDES) { run(k, [54, 80, 106, 132].map((d) => at(s * d, R - 0.72, 0.98)), 0.06, { paint: 'metal' }); run(k, [58, 84, 110].map((d) => at(s * d, R - 0.6, 0.98)), 0.045, { paint: 'dark' }); } });
  for (const s of SIDES) { hatch(k, [s * 4.05, 0.92, -1.2], 0.24); hatch(k, [s * 3.1, 0.92, 2.7], 0.2); }
}
/** The sockets its legs' balls turn in, a horn of armour over each. */
function sockets(k) {
  W.legs.hips.forEach((h) => {
    const [x, y, z] = units(h), deg = Math.atan2(x, -z);
    stand(k, [x, y, z], [0, -deg, 0], () => {
      stack(k, [[-0.62, ngon(10, 1.32)], [-0.06, ngon(10, 1.24)], [0.12, ngon(10, 1.02)], [0.12, ngon(10, 0.9)], [-0.3, ngon(10, 0.72)]], { paint: (b) => (b < 1 ? 'dark' : b === 1 ? 'accent' : 'metal'), ends: [null, 'soot'], bore: [3], turned: true });
      for (const s of SIDES) beam(k, [[s * 1.08, -0.3, 0.7], [s * 1.16, 0.55, 0.42], [s * 1.0, 1.02, 0.06]], [[0.5, 0.2], [0.42, 0.18], [0.2, 0.12]], { paint: 'body', side: [0, 0, 1] });
    });
  });
}
/** The cheeks that carry the gun, from the horseshoe's shoulders in to its trunnions, and the buffers behind them. */
function cradle(k) {
  const [, gy, gz] = units(W.guns[0].at);
  for (const s of SIDES) {
    const h = solid(k, [
      [[s * 1.3, -0.55, -2.9], [s * 1.75, -0.5, -2.7], [s * 1.75, 0.5, -2.7], [s * 1.3, 0.5, -2.9]],
      [[s * 1.22, -0.95, -1.5], [s * 1.95, -0.85, -1.5], [s * 1.95, 0.95, -1.5], [s * 1.22, 1.1, -1.5]],
      [[s * 1.22, -0.8, 0.9], [s * 2.2, -0.7, 1.0], [s * 2.2, 0.75, 1.0], [s * 1.22, 0.9, 0.9]],
      [[s * 1.3, -0.6, 3.4], [s * 2.6, -0.5, 3.2], [s * 2.6, 0.45, 3.2], [s * 1.3, 0.55, 3.4]],
    ], { ends: ['dark', 'dark'], paint: (b) => (b === 1 ? 'body' : 'patch') });
    for (let b = 0; b < 3; b++) for (let j = 0; j < 4; j++) { const f = h.face(b, j), out = f.reduce((q, p) => q + p[0], 0) / 4; if (Math.abs(out) > 1.8 + 0.2 * b) plate(k, f, [0.1, 0.9], [0.12, 0.88], { paint: b === 1 ? 'accent' : 'body', rise: 0.09 }); }
    pipe(k, [s * 1.1, gy, gz], [s * 2.12, gy, gz], 0.62, { n: 12, paint: 'metal', cap: 'dark' });
    pipe(k, [s * 2.1, gy, gz], [s * 2.2, gy, gz], 0.36, { n: 8, paint: 'accent' });
    beam(k, [[s * 1.9, 0, 0.5], [s * 2.9, 0.05, 0.75], [s * 3.6, 0.1, 0.9]], [[0.95, 0.9], [0.7, 0.62], [0.9, 0.85]], { paint: 'dark', side: [0, 0, 1] }); // …and to the horseshoe's flanks
    pipe(k, [s * 1.9, -0.1, -1.8], [s * 3.5, -0.05, -2.3], 0.22, { n: 8, paint: 'metal' });
    k.detail(() => { rungs(k, [s * 2.24, -0.4, 1.5], 6, 0.18, 0.34, -s * Math.PI / 2); for (const y of [0.3, 0.12]) pipe(k, [s * 2.02, y, -1.2], [s * 2.6, y - 0.1, 3.0], 0.045, { n: 4, paint: 'metal' }); });
  }
}

const AIM = { turn: [0, 0, 0] }, LAY = { turn: [0, 0, 0] }, BACK = { slide: [0, 0, 0] };
const EIGHT = (r, flat = 1) => oct(0, 0, r, 8).map(([x, y]) => [x, y * flat]);
/** The gun: a breech in armour lames, a barrel between two long rails that light as it charges, a brake with shutters. */
function greatGun(k, rig) {
  const g = W.guns[0], L = -g.mouths[0][2] / UNIT; // from its trunnion to its mouth
  joint(k, units(g.at), ({ fittings }) => { AIM.turn[1] = clamp(fittings.gun.yaw, -g.arc, g.arc); return AIM; }, () => joint(k, units(g.at), ({ fittings }) => { LAY.turn[0] = clamp(fittings.gun.pitch, -g.dip, g.lift); return LAY; }, () => into(k, units(g.at), ONE, () => {
    // The sleeve it slides in, and its recuperators.
    loft(k, [[-3.7, EIGHT(0.98)], [-3.3, EIGHT(1.08)], [0.8, EIGHT(1.1)], [1.3, EIGHT(0.96)]], { paint: (b) => (b === 1 ? 'body' : 'accent'), ends: ['dark', 'dark'] });
    for (const [z0, z1] of [[-3.15, -2.0], [-1.85, -0.7], [-0.55, 0.65]]) loft(k, [[z0, EIGHT(1.1)], [z0 + 0.12, EIGHT(1.19)], [z1 - 0.08, EIGHT(1.15)], [z1, EIGHT(1.08)]], { paint: 'patch', ends: ['dark', 'dark'] });
    for (const s of SIDES) {
      pipe(k, [s * 0.62, 1.02, 1.1], [s * 0.62, 1.02, -5.4], 0.24, { n: 9, paint: 'dark', ends: [true, true] });
      pipe(k, [s * 0.62, 1.02, -4.9], [s * 0.62, 1.02, -5.2], 0.31, { n: 9, paint: 'accent', ends: [true, true] });
    }
    block(k, [0.9, 0.42, 1.5], [0, 0.98, -0.4], { paint: 'body', top: [0.7, 0.86], cut: 0.08 }); // its sight's hood
    block(k, [0.4, 0.12, 0.06], [0, 1.16, -1.16], { paint: 'vein' });
    joint(k, [0, 0, 0], ({ fittings }) => { BACK.slide[2] = 1.5 * fittings.gun.kick; return BACK; }, () => {
      // The breech.
      loft(k, [[1.25, EIGHT(0.8)], [2.1, EIGHT(0.84)], [2.7, EIGHT(0.7)]], { paint: 'dark', ends: ['dark', 'metal'] });
      stand(k, [0, 0, 2.6], [Math.PI / 2, 0, 0], () => { stack(k, [[0, ngon(8, 0.5)], [0.34, ngon(8, 0.42)]], { paint: 'accent' }); });
      for (const s of SIDES) pipe(k, [s * 0.52, 0, 1.2], [s * 0.52, 0, 2.9], 0.13, { n: 7, paint: 'metal', ends: [true, true] });
      // The barrel, stepped down twice, its steps cut slantwise.
      loft(k, [[-7.4, EIGHT(0.66)], [-6.9, EIGHT(0.8)], [-3.6, EIGHT(0.84)]], { paint: 'body', ends: ['dark', 'dark'] });
      loft(k, [[-L + 1.7, oct(0, 0, 0.5, 12)], [-7.2, oct(0, 0, 0.6, 12)]], { paint: 'metal', ends: [null, null] });
      // Two rails either side of it, on stays, out to the brake: between them and the barrel its charge runs.
      for (const s of SIDES) {
        const h = loft(k, [[-L + 1.5, [[s * 0.62, -0.18], [s * 0.86, -0.12], [s * 0.86, 0.22], [s * 0.62, 0.3]]], [-6.6, [[s * 0.76, -0.3], [s * 1.12, -0.2], [s * 1.12, 0.36], [s * 0.76, 0.5]]], [-3.2, [[s * 0.84, -0.34], [s * 1.22, -0.24], [s * 1.22, 0.42], [s * 0.84, 0.56]]]], { paint: (b) => (b ? 'body' : 'patch'), ends: ['dark', 'dark'] });
        for (const b of [0, 1]) for (let j = 0; j < 4; j++) { const f = h.face(b, j); if (Math.min(...f.map((p) => Math.abs(p[0]))) > (b ? 1.0 : 0.8)) plate(k, f, b ? [0.12, 0.9] : [0.06, 0.4], [0.14, 0.86], { paint: 'accent', rise: 0.05 }); }
        for (let i = 0; i < 6; i++) { const z = -7.6 - i * 1.02; block(k, [0.34, 0.16, 0.2], [s * 0.6, -0.04, z], { paint: 'dark' }); }
      }
      for (let i = 0; i < 8; i++) rig.act('gun', { delay: i / 9 }, () => { // the charge, bank by bank from breech to brake
        const z = -4.2 - i * 1.2, r = i < 3 ? 0.76 : 0.55;
        for (const s of SIDES) block(k, [0.12, 0.1, 0.74], [s * r * 0.62, r * 0.74, z], { paint: 'lamp' });
        block(k, [0.16, 0.12, 0.74], [0, r * 0.92, z], { paint: 'lamp' });
        block(k, [0.2, 0.1, 0.6], [0, -r - 0.02, z], { paint: 'lamp' });
      });
      brake(k, rig, L);
    });
  })));
}
/** Its brake: a wedge of a muzzle, ports through its flanks, and four shutters round its mouth that open for the cone. */
function brake(k, rig, L) {
  const six = (r, up = 1) => [[-r, -0.45 * r], [-0.55 * r, -0.92 * r], [0.55 * r, -0.92 * r], [r, -0.45 * r], [0.86 * r, 0.6 * r * up], [0.4 * r, 0.96 * r * up], [-0.4 * r, 0.96 * r * up], [-0.86 * r, 0.6 * r * up]];
  const face = (r) => ngon(8, r).map(([x, z]) => [x, z]);
  loft(k, [[-L + 0.95, six(1.02)], [-L + 1.35, six(1.12)], [-L + 2.2, six(0.8)]], { paint: (b) => (b ? 'accent' : 'body'), ends: ['dark', 'dark'] });
  loft(k, [[-L + 0.5, six(0.72)], [-L + 1.0, six(0.76)]], { paint: 'soot', ends: [null, null] }); // the port that runs right through
  for (const s of SIDES) for (const [x, y] of [[0.78, -0.36], [0.62, 0.62]]) block(k, [0.16, 0.2, 0.56], [s * x, y - 0.1, -L + 0.75], { paint: 'metal' });
  stand(k, [0, 0, -L + 0.55], [-Math.PI / 2, 0, 0], () => stack(k, [[0, face(1.02)], [0.3, face(1.06)], [0.55, face(0.88)], [0.55, face(0.56)], [0.12, face(0.5)]], { paint: (b) => (b === 3 ? 'soot' : b === 2 ? 'dark' : 'body'), ends: ['dark', 'soot'], bore: [3], turned: true }));
  rig.act('gun', { delay: 0.95 }, () => stand(k, [0, 0, -L + 0.42], [-Math.PI / 2, 0, 0], () => stack(k, [[0.02, ngon(8, 0.44)], [0.06, ngon(8, 0.3)]], { paint: 'lamp', ends: [null, 'lamp'] }))); // fire down its throat
  for (let i = 0; i < 4; i++) { // the shutters, laid back along its cheeks from its lip
    const a = (i / 4) * TAU + TAU / 8, c = Math.cos(a), s = Math.sin(a), r = 0.97, hinge = units(W.guns[0].at).map((v, j) => v + [c * r, s * r, -L + 0.42][j]);
    rig.act('shutter', { how: 'turn', hinge, axis: [s, -c, 0], turn: -0.85 }, () => k.turned(([x, y, z]) => [c * x - s * y, s * x + c * y, z], () => {
      solid(k, [[[r - 0.03, -0.4, -L + 0.42], [r + 0.12, -0.4, -L + 0.42], [r + 0.12, 0.4, -L + 0.42], [r - 0.03, 0.4, -L + 0.42]], [[r + 0.02, -0.34, -L + 1.3], [r + 0.2, -0.34, -L + 1.3], [r + 0.2, 0.34, -L + 1.3], [r + 0.02, 0.34, -L + 1.3]]], { paint: 'accent', ends: ['dark', 'dark'] });
    }));
    rig.act('shutter', {}, () => k.turned(([x, y, z]) => [c * x - s * y, s * x + c * y, z], () => block(k, [0.08, 0.42, 0.2], [0.93, -0.21, -L + 0.82], { paint: 'lamp' }))); // what they bare
  }
}

/** The house over its core, two halves shut like hands: a bridge's slit under each brow, funnels behind. */
function house(k, rig) {
  const z0 = 1.85, z1 = 6.35;
  block(k, [3.7, 1.42, 4.5], [0, -0.5, 4.15], { paint: 'dark', top: [0.94, 0.94] }); // the well it stands over
  for (let i = 0; i < 5; i++) block(k, [2.5, 0.1, 0.12], [0, -0.32 + i * 0.2, 6.36 - i * 0.012], { paint: i % 2 ? 'vein' : 'metal' }); // its furnace's grate, astern
  for (const s of SIDES) { block(k, [0.34, 1.3, 0.24], [s * 1.52, -0.44, 6.32], { paint: 'accent', top: [0.8, 0.8] }); for (const z of [3.0, 4.2, 5.4]) block(k, [0.16, 1.1, 0.8], [s * 1.83, -0.4, z], { paint: z === 4.2 ? 'patch' : 'body', top: [1, 0.8] }); }
  into(k, [0, 0.96, W.core.at[2] / UNIT], ONE, () => core(k, rig, 'core', 1.08, 1.85));
  for (const s of SIDES) for (const z of [2.75, 4.1, 5.45]) { beam(k, [[s * 2.2, 0.7, z], [s * 2.06, 1.1, z]], [[0.34, 0.3], [0.28, 0.24]], { paint: 'dark' }); pipe(k, [s * 1.98, 1.02, z - 0.24], [s * 1.98, 1.02, z + 0.24], 0.13, { n: 7, paint: 'metal', ends: [true, true] }); }
  for (const s of SIDES) rig.act('house', { how: 'turn', hinge: [s * 1.96, 1.02, 4.1], axis: [0, 0, -s], turn: 1.45 }, () => {
    const h = solid(k, [
      [[0, 0.98, z0 - 0.2], [s * 1.0, 0.98, z0 - 0.2], [s * 0.85, 1.35, z0 + 0.05], [0, 1.5, z0 + 0.05]],
      [[0, 0.98, z0 + 0.7], [s * 1.86, 0.98, z0 + 0.7], [s * 1.5, 2.1, z0 + 0.85], [0, 2.75, z0 + 0.85]],
      [[0, 0.98, z1 - 1.3], [s * 1.86, 0.98, z1 - 1.3], [s * 1.5, 2.2, z1 - 1.5], [0, 2.9, z1 - 1.5]],
      [[0, 0.98, z1], [s * 1.2, 0.98, z1], [s * 0.95, 1.4, z1 - 0.35], [0, 1.6, z1 - 0.35]],
    ], { ends: ['dark', 'dark'], paint: (b, j) => (b === 1 && j === 1 ? 'body' : 'patch') });
    for (let b = 0; b < 3; b++) for (let j = 0; j < 4; j++) {
      const f = h.face(b, j), mid = [0, 1].map((c) => f.reduce((q, p) => q + p[c], 0) / 4);
      if (Math.abs(mid[0]) < 0.1 || mid[1] < 1.0) continue; // the seam, its foot
      if (mid[1] > 1.9) { for (const [v0, v1] of [[0.04, 0.48], [0.52, 0.96]]) plate(k, f, [0.06, 0.94], [v0, v1], { paint: b === 1 ? 'accent' : 'body', rise: 0.09 }); } else plate(k, f, [0.07, 0.93], [0.08, 0.92], { paint: 'body', rise: 0.09 });
    }
    lights(k, [s * 0.3, 1.72, z0 + 0.22], [s * 1.0, 1.6, z0 + 0.4], 3, { w: 0.26, h: 0.1, yaw: -s * 0.3 });
    lights(k, [s * 1.78, 1.55, z0 + 1.4], [s * 1.8, 1.55, z1 - 2.0], 6, { w: 0.2, h: 0.1, yaw: -s * Math.PI / 2, skip: (i) => i === 3 });
    k.detail(() => { rungs(k, [s * 1.88, 1.05, 5.0], 5, 0.2, 0.32, -s * Math.PI / 2, -0.2); door(k, [s * 1.93, 0.98, 3.4], 0.62, -s * Math.PI / 2, { lean: -0.2 }); });
    funnel(k, [s * 0.62, 2.1, 5.0], 1.5, 0.32, 0.22);
    block(k, [0.1, 1.4, 3.0], [s * 0.06, 1.05, 4.0], { paint: 'dark' });
  });
  rig.act('house', { when: 'gone' }, () => { for (const s of SIDES) for (const z of [2.6, 4.2, 5.6]) stand(k, [s * 1.7, 0.9, z], [0, s * 0.3, -s * 0.6], () => block(k, [0.12, 0.8, 0.8], [0, 0, 0], { paint: 'dark', top: [1, 0.4] })); });
}

/** Its fittings, in the order of their dials. */
const FITTINGS = [
  { name: 'gun', kind: 'gun', at: W.guns[0].at, normal: [0, 1, 0], size: [22, 60], wound: burns([0, 1.0, 0.2], [0, 1, 0], 15, 20) },
  { name: 'shutter', kind: 'shutter', at: [0, 1, -170], normal: [0, 0, -1], size: [22, 22], wound: null },
  { name: 'core', kind: 'core', at: W.core.at, normal: [0, 1, 0], size: [30, 30], wound: burns([0, 0.6, 4.1], [0, 1, 0], 17, 34, 220) },
  { name: 'house', kind: 'house', at: [0, 15, 41], normal: [0, 1, 0], size: [36, 45], wound: null },
  ...W.hatches.map((at, i) => ({ name: `hatch-${i + 1}`, kind: 'hatch', at, normal: [0, 1, 0], size: [16, 16], wound: null })),
  ...W.guns.slice(1).map((g) => ({ name: g.name, kind: 'turret', at: g.at, normal: [0, 1, 0], size: [18, 18], yaw: g.rest, wound: burns(units(g.at), [0, 1, 0], 11, 14) })),
];
export const SIEGE = withFar({
  id: 'walker-siege', name: W.name, unit: UNIT, length: 220, engined: false, fittings: FITTINGS,
  scars: [[112, 'flank'], [-60, 'bow'], [165, 'stern']].map(([deg, name]) => ({ name, wound: burns(at(deg, R + 0.9, 0.3), [Math.sin(deg * DEG), 0, -Math.cos(deg * DEG)], 13, 17, 90) })), // one opens with each knee
  soot: [{ at: [0, 1, -171], r: 9, along: [0, 0, 1], long: 40, dark: 0.9 }, { at: [6, 38, 52], r: 5, along: [0.2, -0.4, 0.9], long: 26, dark: 0.8 }, ...[46, 98, 154].map((d) => ({ at: world(at(d, R, 0.92)), r: 12, scuff: 1 }))],
  look: { ...LOOK, paints: WALKER_PAINTS[W.side] },
  draw(k, rig) {
    yoke(k); sockets(k); cradle(k); greatGun(k, rig); house(k, rig);
    W.guns.slice(1).forEach((g) => turret(k, rig, g));
    W.hatches.forEach((h, i) => missileHatch(k, rig, `hatch-${i + 1}`, units(h), 0.62));
    mast(k, at(172, R + 0.3, 0.9), 4.2); mast(k, at(-150, R + 0.5, 0.9), 2.6);
  },
});
export const SIEGE_LEG = legDesign(W, 'arch');
