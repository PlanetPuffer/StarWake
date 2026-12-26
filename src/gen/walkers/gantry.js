// The gantry (docs/superpowers/specs/2026-12-24-planet-fights-design.md, section 1): a long bridge between two pairs of
// legs, a beam gun on a rail under it, a belly that drops fire, a rack of rockets on its brow. Drawn into the ship kit in
// the body's own frame (../walkerplan.js), UNIT of the world's to one of its lengths; its bridge lies along x.
import { ONE, beam, block, door, hatch, into, loft, ngon, oct, pipe, rect, run, rungs, slab, solid, stack, stand } from '../shipkit/groundparts.js';
import { WALKERS, liftOf } from '../walkerplan.js';
import { LOOK, SIDES, UNIT, WALKER_PAINTS, burns, core, funnel, joint, legDesign, lights, mast, missileHatch, plate, rail, turret, units, withFar, world } from './shared.js';

const W = WALKERS.gantry, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
/** `draw` with its z along the bridge, toward side `s`; its x is the bridge's own back (+z). */
const along = (k, s, draw) => k.turned(([x, y, z]) => [s * z, y, -s * x], draw);

/** The bridge between its shoulders: a dark spine, armoured chords over and under it on slant stays, light deep between. */
function bridge(k) {
  block(k, [9.2, 1.9, 1.5], [0, -0.95, 0], { paint: 'dark' });
  for (const s of SIDES) { // its front face and its back
    for (const [y0, y1, z0, z1] of [[0.72, 1.32, 1.02, 0.7], [-1.12, -0.55, 0.78, 1.06]]) {
      const h = solid(k, [-4.7, 4.7].map((x) => [[x, y0, s * 0.5], [x, y0, s * z0], [x, (y0 + y1) / 2, s * Math.max(z0, z1) * 1.04], [x, y1, s * z1], [x, y1, s * 0.4]]), { ends: ['dark', 'dark'] });
      for (let j = 0; j < 5; j++) { const f = h.face(0, j), out = f.reduce((q, p) => q + p[2] * s, 0) / 4; if (out > 0.8) for (let i = 0; i < 4; i++) plate(k, f, [i / 4 + 0.015, (i + 1) / 4 - 0.015], [0.08, 0.92], { paint: (i + j) % 4 === 1 ? 'patch' : 'body', rise: 0.07 }); }
    }
    for (let i = 0; i < 6; i++) { const x = -4.0 + i * 1.6; if (s < 0 && Math.abs(x) < 2.4) continue; beam(k, [[x - 0.4, -0.6, s * 0.92], [x + 0.4, 0.78, s * 0.9]], [[0.24, 0.2]], { paint: 'metal', side: [1, 0, 0] }); }
    k.detail(() => { run(k, [[-4.4, 0.1, s * 0.82], [4.4, 0.1, s * 0.82]], 0.07, { paint: 'metal' }); run(k, [[-4.4, -0.12, s * 0.8], [4.4, -0.12, s * 0.8]], 0.05, { paint: 'dark' }); });
  }
  lights(k, [-4.2, 0.36, 0.76], [4.2, 0.36, 0.76], 15, { w: 0.24, h: 0.13, yaw: Math.PI, skip: (i) => i % 4 === 2 });
  block(k, [9.2, 0.2, 1.5], [0, 1.2, 0], { paint: 'dark' });
  for (const s of SIDES) { hatch(k, [s * 3.7, 1.4, 0.2], 0.22); block(k, [0.7, 0.22, 0.9], [s * 4.35, 1.38, 0], { paint: 'accent', top: [0.8, 0.8] }); }
  rail(k, [[-4.6, 1.38, 0.66], [4.6, 1.38, 0.66]]);
}
/** A shoulder: a deep wedge over a pair of legs, its brow swept out past them, a turret on its back. */
function shoulder(k, s) {
  along(k, s, () => {
    const ring = (z, w, lo, hi, brow) => [[-w * 0.7, lo, z], [w * 0.7, lo, z], [w, (lo + hi) / 2 - 0.2, z], [w * brow, hi, z], [-w * brow, hi, z], [-w, (lo + hi) / 2 - 0.2, z]];
    const h = solid(k, [ring(4.1, 1.1, -1.0, 1.25, 0.8), ring(5.0, 1.62, -1.25, 1.75, 0.76), ring(7.3, 1.62, -1.2, 1.8, 0.72), ring(8.6, 0.7, -0.35, 1.0, 0.6)], { ends: ['dark', 'dark'], paint: (b, j) => (j === 0 ? 'dark' : b === 1 ? 'body' : 'patch') });
    for (let b = 0; b < 3; b++) for (const j of [1, 2, 3, 4, 5]) plate(k, h.face(b, j), [0.08, 0.92], [0.06, 0.94], { paint: b === 2 && j === 3 ? 'accent' : b === 1 && j % 3 === 2 ? 'accent' : 'body', rise: b === 1 ? 0.13 : 0.08 });
    plate(k, h.face(1, 0), [0.1, 0.9], [0.1, 0.9], { paint: 'patch', rise: 0.1 });
    // Its prow: one long blade, a slit of light under it.
    slab(k, [[7.6, 1.0], [8.5, 0.96], [9.6, 0.2], [8.6, -0.3], [7.6, -0.6]], -0.16, 0.16, { paint: 'accent', ends: ['accent', 'accent'] });
    for (const x of [-0.42, 0.42]) block(k, [0.3, 0.12, 0.2], [x, 0.52, 8.58], { paint: 'vein' });
    lights(k, [1.62, 0.62, 5.4], [1.62, 0.62, 7.0], 4, { w: 0.24, h: 0.12, yaw: -Math.PI / 2, skip: (i) => i === 1 });
    k.detail(() => { rungs(k, [-1.5, -0.6, 4.6], 9, 0.2, 0.3, Math.PI / 2); for (const x of [-0.5, 0, 0.5]) block(k, [0.3, 0.1, 1.3], [x, -1.4, 6.1], { paint: 'metal' }); });
  });
  for (const z of SIDES) { // its two balls' sockets
    const [x, y, hz] = units([s * W.legs.hips[0][0], W.legs.hips[0][1], z * Math.abs(W.legs.hips[0][2])]);
    stand(k, [x, y, hz], [-z * Math.PI / 2, 0, 0], () => stack(k, [[-1.0, ngon(10, 1.25)], [0.06, ngon(10, 1.2)], [0.22, ngon(10, 1.04)], [0.22, ngon(10, 0.92)], [-0.3, ngon(10, 0.7)]], { paint: (b) => (b === 1 ? 'accent' : b ? 'metal' : 'dark'), ends: [null, 'soot'], bore: [3], turned: true }));
  }
}

const SLIDE = { turn: [0, 0, 0], slide: [0, 0, 0] }, LAY = { turn: [0, 0, 0], slide: [0, 0, 0] };
/** The beam gun: a carriage on two rails, a yoke under it, and slung in that a long lance of four vanes round a lens. `run` (-1 to 1) is how far along its rail. */
function beamGun(k, rig) {
  const g = W.guns[0], [, y] = units(g.at), L = -g.mouths[0][2] / UNIT;
  for (const z of [-0.62, 0.62]) { slab(k, [[z - 0.12, -1.42], [z + 0.12, -1.42], [z + 0.12, -1.0], [z - 0.12, -1.0]], -4.3, 4.3, { paint: 'metal', ends: ['dark', 'dark'] }); block(k, [8.4, 0.1, 0.44], [0, -1.5, z], { paint: 'dark' }); }
  rig.act('beam', {}, () => joint(k, [0, y, 0], ({ fittings }) => { SLIDE.slide[0] = (clamp(fittings.beam.run ?? 0, -1, 1) * g.rail) / UNIT; return SLIDE; }, () => {
    block(k, [1.9, 0.34, 1.9], [0, -1.8, 0], { paint: 'dark', top: [1.1, 1] });
    stack(k, [[-1.94, ngon(10, 0.98)], [-1.7, ngon(10, 0.98)]], { paint: 'dark', ends: ['dark', 'dark'] }); // the race it turns in
    for (const x of SIDES) block(k, [0.2, 0.5, 1.5], [x * 0.98, -1.86, 0], { paint: 'accent' });
    joint(k, [0, y, 0], ({ fittings }) => { SPUN.turn[1] = fittings.beam.yaw; return SPUN; }, () => {
      stack(k, [[-2.02, ngon(10, 0.86)], [-1.76, ngon(10, 0.8)]], { paint: 'metal', ends: ['dark', null] });
      for (const s of SIDES) { // the yoke's two arms
        const h = slab(k, [[-0.62, -1.96], [0.7, -1.96], [0.56, y - 0.5], [-0.3, y - 0.62], [-0.6, y - 0.1]], s * 0.62, s * 0.98, { ends: ['body', 'body'] });
        plate(k, h.face(0, 1), [0.1, 0.9], [0.1, 0.9], { paint: 'patch' });
        pipe(k, [s * 0.9, y, 0], [s * 1.14, y, 0], 0.4, { n: 10, paint: 'accent' });
      }
      joint(k, [0, y, 0], ({ fittings }) => { LAY.turn[0] = clamp(fittings.beam.pitch, -g.dip * (0.55 + 0.45 * Math.cos(fittings.beam.yaw) ** 2), liftOf(g, fittings.beam.yaw)); LAY.slide[2] = 0.3 * fittings.beam.kick; return LAY; }, () => into(k, [0, y, 0], ONE, () => {
        // Its body: a wedge, cooling fins down its back.
        const h = loft(k, [[-2.1, oct(0, 0, 0.5, 6)], [-1.2, oct(0, 0, 0.72, 6)], [0.7, oct(0, 0, 0.7, 6)], [1.5, oct(0, 0, 0.36, 6)]], { ends: ['dark', 'dark'], paint: (b) => (b === 1 ? 'body' : 'patch') });
        for (let j = 0; j < 6; j++) plate(k, h.face(1, j), [0.1, 0.9], [0.12, 0.88], { paint: j % 3 === 1 ? 'accent' : 'body', rise: 0.07 });
        k.detail(() => { for (let i = 0; i < 5; i++) block(k, [0.5, 0.34, 0.07], [0, 0.45, -0.5 + i * 0.22], { paint: 'metal' }); });
        pipe(k, [-0.94, 0, 0], [0.94, 0, 0], 0.26, { n: 8, paint: 'metal', ends: [true, true] }); // its trunnions
        pipe(k, [0, 0, 1.4], [0, 0, 1.75], 0.26, { n: 8, paint: 'metal' });
        // Four vanes about a bright throat, out to the lens.
        loft(k, [[-L + 0.5, oct(0, 0, 0.16, 8)], [-2.0, oct(0, 0, 0.26, 8)]], { paint: 'metal', ends: ['dark', null] });
        for (const [x, up] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
          const at = (r, w, z) => [[r - w, r], [r, r - w], [r + 0.1, r + 0.02], [r + 0.02, r + 0.1]].map(([a, b]) => [x * a, up * b * 0.9, z]);
          solid(k, [at(0.16, 0.05, -L + 0.12), at(0.24, 0.09, -L + 1.4), at(0.36, 0.16, -2.7), at(0.36, 0.16, -1.6)], { paint: (b) => (b === 0 ? 'accent' : b === 1 ? 'body' : 'patch'), ends: ['dark', 'dark'] });
        }
        loft(k, [[-L + 0.9, oct(0, 0, 0.36, 8)], [-L + 1.15, oct(0, 0, 0.42, 8)], [-L + 1.35, oct(0, 0, 0.36, 8)]], { paint: 'dark', ends: ['dark', 'dark'] });
        loft(k, [[-L + 2.9, oct(0, 0, 0.44, 8)], [-L + 3.15, oct(0, 0, 0.5, 8)], [-L + 3.35, oct(0, 0, 0.44, 8)]], { paint: 'dark', ends: ['dark', 'dark'] });
        loft(k, [[-L + 0.04, oct(0, 0, 0.05, 8)], [-L + 0.2, oct(0, 0, 0.2, 8)], [-L + 0.52, oct(0, 0, 0.2, 8)]], { paint: 'lamp', ends: ['lamp', 'lamp'] });
        for (let i = 0; i < 3; i++) for (const s of SIDES) block(k, [0.1, 0.1, 0.8], [s * 0.27, -0.05, -2.8 - i * 1.15], { paint: 'lamp' }); // between the vanes
      }));
    });
  }));
  rig.act('beam', { when: 'gone' }, () => { for (const s of SIDES) { beam(k, [[s * 0.7, -1.4, 0.1], [s * 0.9, -2.0, 0.3], [s * 0.6, -2.6, 0.7]], [[0.4, 0.2], [0.2, 0.12]], { paint: 'dark', side: [0, 0, 1] }); pipe(k, [s * 0.3, -1.4, -0.3], [s * 0.5, -2.3, -0.7], 0.07, { n: 5, paint: 'metal' }); } });
  // The way it will sweep: lamps out along its rail, one after another, to the right or to the left.
  for (const [s, name] of [[1, 'sweep-right'], [-1, 'sweep-left']]) for (let i = 0; i < 6; i++) rig.act(name, { delay: i / 7 }, () => { for (const z of [-0.88, 0.88]) block(k, [0.44, 0.13, 0.1], [s * (0.6 + i * 0.68), -1.5, z], { paint: 'lamp' }); });
}
const SPUN = { turn: [0, 0, 0] };
/** Its belly: two rows of mouths from one end of the bridge to the other, that light one after another before they pour. */
function curtain(k, rig) {
  const { from, to } = W.curtain, n = 9;
  for (let i = 0; i < n; i++) {
    const x = (from + ((to - from) * i) / (n - 1)) / UNIT;
    for (const s of SIDES) {
      stack(k, [[-1.42, rect(0.62, 0.46, 0, x, s * 1.24)], [-1.0, rect(0.42, 0.4, 0, x, s * 1.12)]], { paint: 'dark', ends: ['soot', 'dark'] });
      rig.act('curtain', { delay: i / (n + 1) }, () => block(k, [0.46, 0.05, 0.28], [x, -1.46, s * 1.24], { paint: 'lamp' }));
      rig.act('curtain', { delay: i / (n + 1) }, () => block(k, [0.36, 0.08, 0.06], [x, -1.14, s * 1.38], { paint: 'lamp' }));
    }
  }
}
/** The rack on its brow: ten rockets in two rows, a door over each row that lifts. */
function rack(k, rig) {
  const z = -1.5;
  solid(k, [[[-2.15, -0.62, -0.7], [2.15, -0.62, -0.7], [2.15, 0.98, -0.7], [-2.15, 0.98, -0.7]], [[-2.15, -0.62, z + 0.1], [2.15, -0.62, z + 0.1], [2.15, 0.98, z + 0.1], [-2.15, 0.98, z + 0.1]]], { paint: 'body', ends: ['dark', 'soot'] });
  for (const s of SIDES) block(k, [0.24, 1.74, 0.9], [s * 2.2, -0.68, -1.2], { paint: 'accent', top: [1, 0.8] });
  for (const y of [-0.62, 0.14, 0.94]) block(k, [4.3, 0.1, 0.3], [0, y - 0.03, z + 0.04], { paint: 'dark' });
  W.rockets.forEach((p, i) => { const [x, y] = units(p); rig.act('rockets', { how: 'round', way: [0, 0, -0.16], delay: ((i * 7) % 10) / 10 }, () => loft(k, [[z - 0.02, oct(x, y, 0.05, 6)], [z + 0.12, oct(x, y, 0.19, 6)], [z + 0.34, oct(x, y, 0.19, 6)]], { paint: (b) => (b ? 'flesh' : 'accent'), ends: ['accent', null] })); });
  for (const y of [0.92, 0.16]) rig.act('rockets', { how: 'turn', hinge: [0, y, z - 0.1], axis: [1, 0, 0], turn: 1.75 }, () => {
    const h = solid(k, [[[-2.05, y - 0.7, z - 0.04], [2.05, y - 0.7, z - 0.04], [2.05, y, z - 0.04], [-2.05, y, z - 0.04]], [[-1.95, y - 0.64, z - 0.2], [1.95, y - 0.64, z - 0.2], [1.95, y - 0.04, z - 0.2], [-1.95, y - 0.04, z - 0.2]]], { paint: 'patch', ends: ['dark', 'patch'] });
    for (let i = 0; i < 5; i++) block(k, [0.56, 0.44, 0.06], [-1.52 + i * 0.76, y - 0.56, z - 0.21], { paint: i % 2 ? 'patch' : 'body' });
    block(k, [2.6, 0.07, 0.06], [0, y - 0.62, z - 0.22], { paint: 'lamp' });
    return h;
  });
}
/** The house over its core: two halves on the bridge's crown that slide apart and tip. */
function house(k, rig) {
  stack(k, [[1.2, rect(3.5, 1.9, 0.4)], [1.5, rect(3.2, 1.7, 0.4)]], { paint: 'dark', ends: [null, 'metal'] });
  into(k, [0, 1.42, 0], ONE, () => core(k, rig, 'core', 0.84, 1.25));
  for (const s of SIDES) {
    pipe(k, [s * 1.74, 1.56, -0.7], [s * 1.74, 1.56, 0.7], 0.12, { n: 7, paint: 'metal', ends: [true, true] });
    rig.act('house', { how: 'turn', hinge: [s * 1.74, 1.56, 0], axis: [0, 0, -s], turn: 1.75 }, () => {
      const h = solid(k, [[[0, 1.52, -0.98], [s * 1.7, 1.52, -0.98], [s * 1.7, 1.52, 0.98], [0, 1.52, 0.98]], [[0, 2.3, -0.92], [s * 1.5, 2.1, -0.92], [s * 1.5, 2.1, 0.92], [0, 2.3, 0.92]], [[0, 3.0, -0.5], [s * 0.7, 2.8, -0.5], [s * 0.7, 2.8, 0.5], [0, 3.0, 0.5]]], { ends: ['dark', 'accent'], paint: (b) => (b ? 'accent' : 'body') });
      for (let b = 0; b < 2; b++) for (let j = 0; j < 4; j++) { const f = h.face(b, j); if (Math.abs(f.reduce((q, p) => q + p[0], 0)) > 0.4) plate(k, f, [0.1, 0.9], [0.1, 0.9], { paint: b ? 'body' : 'patch', rise: 0.07 }); }
      block(k, [0.08, 1.0, 1.2], [s * 0.05, 1.6, 0], { paint: 'dark' });
      lights(k, [s * 0.4, 1.86, -1.0], [s * 1.2, 1.86, -1.0], 3, { w: 0.2, h: 0.12 });
    });
  }
}

const FITTINGS = [
  { name: 'beam', kind: 'gun', at: W.guns[0].at, normal: [0, -1, 0], size: [22, 40], wound: burns([0, -1.5, 0], [0, -1, 0], 15, 20) },
  { name: 'core', kind: 'core', at: W.core.at, normal: [0, 1, 0], size: [26, 26], wound: burns([0, 1.6, 0], [0, 1, 0], 17, 34, 220) },
  { name: 'house', kind: 'house', at: [0, 22, 0], normal: [0, 1, 0], size: [34, 20], wound: null },
  ...['curtain', 'sweep-right', 'sweep-left'].map((name) => ({ name, kind: 'lamps', at: [0, -12, 0], normal: [0, -1, 0], size: [80, 26], wound: null })),
  { name: 'rockets', kind: 'rockets', at: [0, 2, -15], normal: [0, 0, -1], size: [42, 16], wound: null },
  ...W.hatches.map((at, i) => ({ name: `hatch-${i + 1}`, kind: 'hatch', at, normal: [0, 1, 0], size: [16, 16], wound: null })),
  ...W.guns.slice(1).map((g) => ({ name: g.name, kind: 'turret', at: g.at, normal: [0, 1, 0], size: [18, 18], yaw: g.rest, wound: burns(units(g.at), [0, 1, 0], 12, 14) })),
];
export const GANTRY = withFar({
  id: 'walker-gantry', name: W.name, unit: UNIT, length: 192, engined: false, fittings: FITTINGS,
  scars: [[[3.2, 0.9, 1.0], [0, 0.2, 1], 'bridge'], [[-6.4, 0.6, -1.6], [0, 0.2, -1], 'port'], [[6.4, 0.6, 1.6], [0, 0.2, 1], 'starboard']].map(([at, out, name]) => ({ name, wound: burns(at, out, 14, 17, 90) })),
  soot: [{ at: [0, 9, -17], r: 12, along: [0, 1, 0.2], long: 20, dark: 0.7 }, { at: [62, 18, 0], r: 16, scuff: 1 }, { at: [30, 14, 4], r: 12, scuff: 1 }],
  look: { ...LOOK, paints: WALKER_PAINTS[W.side] },
  draw(k, rig) {
    bridge(k); for (const s of SIDES) shoulder(k, s);
    house(k, rig); beamGun(k, rig); curtain(k, rig); rack(k, rig);
    W.guns.slice(1).forEach((g) => turret(k, rig, g));
    W.hatches.forEach((h, i) => missileHatch(k, rig, `hatch-${i + 1}`, units(h), 0.5));
    for (const s of SIDES) { mast(k, [s * 7.6, 1.6, 0.4], s > 0 ? 2.8 : 2.1); funnel(k, [s * 4.6, 1.3, 0.9], 1.0, 0.22, 0.2); }
    k.detail(() => door(k, [4.0, -0.5, 0.9], 0.7, Math.PI));
  },
});
export const GANTRY_LEG = legDesign(W, 'blade');
