// The ships the raiders fly (docs/superpowers/specs/2026-12-23-enemy-looks-design.md), drawn with the ships' kit
// (kit.js): the common fighters here, the odd ones in oddraiders.js, each role as each of its three builders makes it, at the middle of its ROLE_RADIUS. A role is told by its
// outline; a builder by how it is put together: the Compact turns and tapers (round bells, blades, hoops), the Hegemony
// cuts slabs (square bells, lapped armour, forks), a rogue bolts what it found to a frame (girders, one of each, nothing
// matching left to right). `state.act` is how near it is to attacking, 0 to 1 (its tell: render/raidertells.js). A part
// with a `name` can come off.
import { landingLeg, roundLiftPod, squareLiftPod } from './shelf.js';
import { BOSS_DRAW, BOSS_MOUNTS } from './bosses.js';
import { FREIGHTERS, FREIGHTER_LOOKS } from './freighters.js';
import { MOUTH, drawOldGuard } from './oldguard.js';
import { CRADLE, grazer } from './grazer.js';
import { DECK, warden } from './warden.js';
import { FLYERS, GUNNER_GUNS, STRIKER_MOUTH } from './bloomflyers.js';
import { DROPSHIPS, UNIT } from './dropships.js';
import { ODD, ODD_PARTS } from './oddraiders.js';
import { accentBand, ball, bounty, engine, hoop, mine, spar, truss, turret, wanted } from './raiderparts.js';

// ---------- the dart: a small arrowhead ----------
// Its wings stand out wide as it breaks off and lie back along it as it comes at you.

function dart(k, side) {
  const fold = (s) => ({ turn: [-0.25 * s.roll, 0.3 - 0.55 * s.act, 0] });
  if (side === 'compact') {
    const h = k.hull([[-1.92, 0.012, 0.012, 0.012], [-1.3, 0.1, 0.08, 0.08], [-0.4, 0.21, 0.19, 0.15], [0.6, 0.27, 0.23, 0.2], [1.3, 0.25, 0.19, 0.18]], { section: 'fold', smooth: true, steps: 3, paint: (z, s) => (s > 4 ? 'dark' : 'body'), ends: [null, 'dark'] });
    accentBand(k, h, -1.02, 0.12);
    k.box([0.2, 0.07, 0.16], [0, 0.14, -0.72], { paint: 'lamp', rot: [0.18, 0, 0] });
    k.fin([[0, 0], [0.42, 0.55], [0.42, 0.75], [0, 0.72]], 0.05, [0, 0.17, 0.5], 0, { both: false, paint: 'accent' });
    k.move([0.2, -0.02, 0.2], fold, () => k.wing([[0.17, 0, -0.35, 0.85, 0.1], [1.12, -0.2, 0.85, 1.32, 0.05], [1.42, -0.27, 1.22, 1.44, 0.03]], { paint: (i, c) => (i ? 'accent' : c < 0.16 ? 'accent' : 'body') }), { far: true });
    k.hull([[-0.42, 0.05, 0.05, 0.05, 0.15, -0.17], [-0.1, 0.08, 0.1, 0.07, 0.15, -0.16], [0.95, 0.03, 0.05, 0.02, 0.15, -0.14]], { section: 'round', smooth: true, paint: 'dark', both: true, ends: ['soot', null] }); // each gun lies in a fairing under the wing root
    k.rod([0.15, -0.18, 0.0], [0.15, -0.18, -0.6], 0.032, { paint: 'metal', both: true });
    engine(k, [0.14, 0, 1.72], 0.14, 0.14, 1.1, { long: 1.3, seg: 12 });
  } else if (side === 'hegemony') {
    const h = k.hull([[-1.15, 0.2, 0.1, 0.12], [-0.7, 0.31, 0.19, 0.18], [0.9, 0.37, 0.24, 0.2], [1.25, 0.34, 0.2, 0.18]], { section: 'belt', paint: (z, s) => (s > 4 ? 'dark' : 'body') });
    k.box([0.13, 0.17, 1.25], [0.25, -0.03, -1.28], { nose: [0.35, 0.5] }); // the fork
    k.box([0.08, 0.1, 0.34], [0.23, -0.03, -1.72], { paint: 'accent', nose: [0.3, 0.4] });
    k.box([0.2, 0.08, 0.1], [0, 0.07, -1.13], { paint: 'lamp' });
    k.plate(h, [-0.55, 0.05], [1.2, 3], { rise: 0.03, lift: 0.07, both: true });
    k.plate(h, [0.1, 0.8], [1.2, 3], { rise: 0.03, lift: 0.07, both: true });
    k.box([0.3, 0.14, 0.7], [0, 0.29, 0.55], { nose: [0.7, 0.5] });
    k.box([0.24, 0.03, 0.5], [0, 0.37, 0.6], { paint: 'accent' });
    k.move([0.34, 0, 0.35], fold, () => {
      k.wing([[0.3, 0, -0.35, 1.05, 0.2], [1.1, -0.03, 0.55, 1.2, 0.15]], { section: [[0, 0.25], [0.1, 1], [0.92, 1], [1, 0.6], [1, -0.6], [0.92, -1], [0.1, -1], [0, -0.25], [0, 0.25]] });
      k.box([0.12, 0.28, 0.85], [1.16, -0.03, 0.9], { paint: 'accent', nose: [0.7, 0.4] });
    }, { far: true });
    k.box([0.16, 0.16, 1.0], [0.17, -0.17, 0.05], { paint: 'dark', nose: [0.8, 0.8], tail: [0.7, 0.3], cut: 0.03 });
    k.rod([0.16, -0.2, 0.0], [0.16, -0.2, -0.65], 0.04, { paint: 'metal', both: true });
    engine(k, [0, 0.01, 1.76], 0.31, 0.15, 1.1, { ring: 'square', collar: 'accent', long: 1.6 });
  } else {
    // One big engine off something larger, a sensor block on a stick ahead of it, one good wing and one made up.
    const h = k.hull([[-0.3, 0.17, 0.17, 0.17], [-0.1, 0.3, 0.3, 0.3], [0.9, 0.34, 0.34, 0.34], [1.15, 0.28, 0.28, 0.28]], { section: 'facet', ends: ['dark', 'dark'] });
    k.hull([[-1.9, 0.05, 0.04, 0.06], [-1.7, 0.13, 0.1, 0.12], [-1.1, 0.17, 0.14, 0.13]], { section: 'block', paint: 'patch', ends: ['dark', 'dark'] });
    k.box([0.18, 0.07, 0.05], [0, 0.05, -1.72], { paint: 'lamp', cut: 0 });
    truss(k, [0, 0], -1.15, -0.1, 0.13, { bars: 4, t: 0.025, n: 3 });
    wanted(k, h, [[0.15, 0.07], [0.3, 0.07]], 0.62, 0.17);
    k.move([0.25, 0, 0.35], fold, () => k.wing([[0.22, 0, -0.1, 0.95, 0.09], [1.2, -0.2, 0.85, 1.25, 0.05], [1.42, -0.25, 1.15, 1.35, 0.03]], { both: false, paint: (i) => (i ? 'dark' : 'patch') }), { far: true });
    k.move([-0.25, 0, 0.35], (s) => ({ turn: [0.25 * s.roll, -0.3 + 0.55 * s.act, 0] }), () => {
      k.sheet([[-0.25, 0.1], [-1.25, 0.75], [-1.25, 1.15], [-0.25, 0.95]], -0.02, 0.07, { paint: 'body', edge: 'dark' });
      k.rod([-0.25, 0.26, 0.4], [-1.0, 0.03, 0.85], 0.025, { paint: 'metal', seg: 5 });
    }, { far: true });
    k.box([0.15, 0.2, 0.8], [0.16, -0.2, 0.3], { paint: 'patch', nose: [0.8, 0.8], cut: 0.03 });
    k.rod([0.15, -0.2, 0.1], [0.15, -0.2, -0.62], 0.036, { paint: 'metal', both: true });
    engine(k, [0, 0, 1.78], 0.3, 0.3, 1.0, { long: 1 });
  }
}

// ---------- the strafer: a wide wing with a gun at each end ----------
// Its guns run out and spin up as it turns in for its run, and stand back as it circles.

function strafer(k, side) {
  const gx = 3.05;
  /** What a gun carries inside its pod: three barrels that turn, on a cradle that runs out. */
  const barrels = (z, r, both, x = gx) => k.move([x, 0, z], (s) => ({ turn: [0, 0, s.spin], slide: [0, 0, 0.32 * (1 - s.act) + 0.12 * s.kick] }), () => {
    for (let i = 0; i < 3; i++) { const a = (i * 2 * Math.PI) / 3; k.rod([x + Math.sin(a) * r, Math.cos(a) * r, z + 0.5], [x + Math.sin(a) * r, Math.cos(a) * r, z - 0.6], r * 0.42, { paint: 'metal', seg: 6, both }); }
    k.drum([x, 0], [[z - 0.34, r * 0.4, r * 0.4, 'dark'], [z - 0.34, r * 1.6, r * 1.6, 'dark'], [z - 0.24, r * 1.6, r * 1.6, 'dark'], [z - 0.24, r * 0.4, r * 0.4]], { seg: 10, both });
  }, { far: true });
  if (side === 'compact') {
    const h = k.hull([[-2.3, 0.02, 0.02, 0.02], [-1.6, 0.2, 0.16, 0.16], [-0.4, 0.42, 0.38, 0.32], [0.8, 0.42, 0.36, 0.32], [1.6, 0.36, 0.27, 0.26]], { section: 'fold', smooth: true, steps: 3, paint: (z, s) => (s > 4 ? 'dark' : 'body'), ends: [null, 'dark'] });
    accentBand(k, h, -1.5, 0.14);
    k.box([0.3, 0.09, 0.3], [0, 0.3, -0.95], { paint: 'lamp', rot: [0.2, 0, 0] });
    k.wing([[0.34, -0.02, -0.6, 0.9, 0.2], [1.5, 0.16, -0.25, 0.75, 0.13], [2.8, 0.0, 0.1, 0.8, 0.1]], { paint: (i, c) => (c < 0.16 ? 'accent' : 'body') });
    k.fin([[0, 0], [0.55, 0.65], [0.55, 0.9], [0, 0.9]], 0.06, [0, 0.33, 0.7], 0, { both: false, paint: 'accent' });
    k.move([2.75, 0, 0.45], (s) => ({ turn: [0, 0.05 * s.act, 0] }), () => {
      const p = k.hull([[-0.5, 0.2, 0.2, 0.2, gx, 0], [-0.3, 0.27, 0.27, 0.27, gx, 0], [0.9, 0.24, 0.24, 0.24, gx, 0], [1.5, 0.05, 0.05, 0.05, gx, 0]], { section: 'round', smooth: true, steps: 2, both: true, ends: ['soot', 'dark'] });
      k.plate(p, [0.55, 0.65], [0, 8], { rise: 0.012, paint: 'dark', both: true });
      hoop(k, [gx, 0], 0.0, 0.16, 0.42, 0.5, 'accent');
      k.detail(() => { for (const a of [0.8, 2.35, 3.95, 5.5]) k.box([0.24, 0.05, 0.12], [gx + Math.cos(a) * 0.35, Math.sin(a) * 0.35, 0.08], { paint: 'dark', rot: [0, 0, a], cut: 0 }); });
      k.fin([[0, 0], [0.55, 0.42], [0.55, 0.7], [0, 0.62]], 0.05, [gx, 0.22, 0.5], 0);
      k.fin([[0, 0], [0.55, 0.42], [0.55, 0.7], [0, 0.62]], 0.05, [gx, -0.22, 0.5], Math.PI);
      barrels(-0.1, 0.1, true);
    }, { name: 'gun', far: true });
    engine(k, [0.25, 0, 2.1], 0.21, 0.21, 1.3, { long: 1.3 });
  } else if (side === 'hegemony') {
    const h = k.hull([[-1.9, 0.4, 0.1, 0.2], [-1.3, 0.62, 0.32, 0.3], [1.3, 0.68, 0.36, 0.32], [1.65, 0.6, 0.28, 0.28]], { section: 'belt', paint: (z, s) => (s > 4 ? 'dark' : 'body') });
    k.box([0.16, 0.24, 0.9], [0.34, -0.06, -2.0], { nose: [0.5, 0.5], paint: 'accent' });
    k.box([0.5, 0.09, 0.08], [0, 0.15, -1.72], { paint: 'lamp', rot: [0.4, 0, 0] });
    for (const z of [-1.1, -0.3, 0.5]) k.plate(h, [z, z + 0.74], [1.2, 3], { rise: 0.04, lift: 0.09, both: true });
    k.box([0.7, 0.24, 1.3], [0, 0.44, 0.6], { nose: [0.75, 0.5] });
    k.box([0.5, 0.05, 0.9], [0, 0.57, 0.68], { paint: 'accent' });
    // The wing: two slabs, a step down between them, armoured in front.
    k.box([1.2, 0.42, 1.35], [1.15, 0.0, 0.1], { cut: 0.09 });
    k.box([1.1, 0.32, 1.1], [2.15, 0.0, 0.1], { cut: 0.08, paint: 'dark' });
    k.box([1.7, 0.36, 0.14], [1.6, 0.02, -0.62], { paint: 'accent', cut: 0.04 });
    k.move([2.65, 0, 0.1], (s) => ({ slide: [0, 0, 0.06 * s.kick] }), () => {
      k.box([0.74, 0.84, 1.75], [gx, 0, 0.42], { cut: 0.12, nose: [0.86, 0.86], tail: [0.8, 0.7] });
      k.box([0.8, 0.9, 0.24], [gx, 0, 0.1], { paint: 'accent', cut: 0.1 });
      k.box([0.44, 0.44, 0.06], [gx, 0, -0.47], { paint: 'soot' });
      barrels(-0.1, 0.14, true);
    }, { name: 'gun', far: true });
    engine(k, [0.3, 0, 2.15], 0.24, 0.22, 1.4, { ring: 'square', long: 1.3 });
  } else {
    // A cab and an engine joined by a girder, two bare spars out to two guns off two other ships.
    const h = k.hull([[-1.7, 0.2, 0.12, 0.2], [-1.3, 0.42, 0.34, 0.32], [-0.4, 0.46, 0.4, 0.34], [-0.1, 0.36, 0.3, 0.3]], { section: 'block', paint: (z, s) => (s > 3 ? 'dark' : 'patch'), ends: ['dark', 'dark'] });
    k.box([0.5, 0.12, 0.08], [0, 0.16, -1.58], { paint: 'lamp', rot: [0.5, 0, 0] });
    const e = k.hull([[0.35, 0.36, 0.36, 0.36], [0.55, 0.46, 0.46, 0.46], [1.5, 0.44, 0.44, 0.44]], { section: 'facet', ends: ['dark', 'dark'] });
    truss(k, [0, 0], -0.2, 0.45, 0.28, { bars: 4, t: 0.05, n: 1 });
    wanted(k, e, [[0.66, 0.09], [0.84, 0.09]], 1.08, 0.15);
    for (const s of [1, -1]) spar(k, [0.3 * s, 0.05, 0.15], [2.75 * s, 0, 0.25], 0.32, 0.05, { n: 5 });
    k.sheet([[0.5, -0.2], [1.5, -0.12], [1.5, 0.6], [0.5, 0.5]], 0.08, 0.05, { paint: 'body', edge: 'dark' });
    k.sheet([[-1.3, -0.15], [-2.3, -0.08], [-2.3, 0.55], [-1.3, 0.55]], 0.08, 0.05, { paint: 'patch', edge: 'dark' });
    k.move([2.75, 0, 0.3], (s) => ({ slide: [0, 0, 0.06 * s.kick] }), () => {
      k.box([0.6, 0.66, 1.5], [gx, 0, 0.35], { both: false, cut: 0.1, nose: [0.8, 0.8] });
      k.box([0.64, 0.7, 0.12], [gx, 0, 0.5], { both: false, paint: 'accent' });
      barrels(-0.1, 0.13, false);
    }, { name: 'gun', far: true });
    k.move([-2.75, 0, 0.3], (s) => ({ slide: [0, 0, 0.06 * s.kick] }), () => {
      k.hull([[-0.3, 0.24, 0.24, 0.24, -gx, 0], [0.7, 0.24, 0.24, 0.24, -gx, 0], [1.2, 0.1, 0.1, 0.1, -gx, 0]], { section: 'round', paint: 'patch', ends: ['soot', 'dark'] });
      hoop(k, [-gx, 0], 0.02, 0.16, 0.36, 0.44, 'body', { both: false });
      k.fin([[0, 0], [0.75, 0.3], [0.75, 0.6], [0, 0.55]], 0.05, [-gx, 0.2, 0.35], 0, { both: false, paint: 'dark' });
      barrels(-0.1, 0.1, false, -gx);
    }, { name: 'gun-left', far: true });
    engine(k, [0, 0, 2.14], 0.4, 0.4, 1.3, { long: 0.95 });
  }
}

// ---------- the rammer: all prow ----------
// Its prow locks as it closes on you: what stood open shuts, and it is driven out ahead of the hull.

function rammer(k, side) {
  if (side === 'compact') {
    // A spearhead: a facetted point as wide and as tall as the ship, four barbs that fold in against it.
    k.move([0, 0, -0.4], (s) => ({ slide: [0, 0, 0.26 * (1 - s.act)] }), () => {
      const h = k.hull([[-2.44, 0.015, 0.015, 0.015], [-1.7, 0.42, 0.36, 0.36], [-0.62, 1.2, 1.0, 1.0], [-0.42, 1.14, 0.95, 0.95], [-0.32, 0.55, 0.46, 0.46]], { section: 'facet', paint: (z) => (z < -1.7 ? 'accent' : z > -0.52 ? 'dark' : 'body'), ends: [null, 'dark'] });
      k.plate(h, [-1.5, -0.72], [0.3, 1.7], { rise: 0.03, lift: 0.05, both: true });
      k.plate(h, [-1.5, -0.72], [2.3, 3.7], { rise: 0.03, lift: 0.05, both: true });
    }, { far: true });
    k.drum([0, 0], [[-0.5, 0.4, 0.4, 'lamp'], [-0.16, 0.44, 0.44, 'lamp'], [-0.1, 0.44, 0.44]], { seg: 14 });
    k.hull([[-0.2, 0.44, 0.42, 0.42], [0.1, 0.52, 0.48, 0.48], [1.0, 0.42, 0.36, 0.36]], { section: 'round', smooth: true, steps: 2, ends: ['dark', 'dark'] });
    for (const up of [1, -1]) k.move([0.4, up * 0.34, 0.5], (s) => ({ turn: [up * 0.42 * (1 - s.act), -0.36 * (1 - s.act), 0] }), () => {
      k.fin([[0, -0.1], [0.5, -0.8], [0.72, -0.78], [0.62, 0.3], [0.2, 0.75], [0, 0.7]], 0.1, [0.36, up * 0.32, 0.35], up > 0 ? 0.85 : Math.PI - 0.85, { paint: 'body', edge: 'accent' });
    }, { far: true });
    engine(k, [0.27, 0, 1.68], 0.27, 0.27, 0.8, { long: 1.2 });
  } else if (side === 'hegemony') {
    // A pair of jaws like an anvil, an edge of trim on each, standing open until it closes on you.
    const core = k.hull([[-1.0, 0.7, 0.4, 0.4], [0.2, 0.8, 0.5, 0.48], [1.05, 0.68, 0.4, 0.4]], { section: 'belt', paint: (z, s) => (s > 4 ? 'dark' : 'body'), ends: ['lamp', 'dark'] });
    for (const up of [1, -1]) k.move([0, up * 0.42, -0.1], (s) => ({ turn: [up * 0.26 * (1 - s.act), 0, 0] }), () => {
      const t = (a, b) => (up > 0 ? [a, b] : [b, a]);
      k.hull([[-2.32, 1.05, ...t(0.1, 0.0), 0, 0], [-1.9, 1.2, ...t(0.34, 0.0), 0, 0], [-0.9, 1.2, ...t(0.76, -0.2), 0, 0], [0.1, 0.85, ...t(0.66, -0.3), 0, 0]], { section: [[0, 1], [0.8, 1], [1, 0.72], [1, 0], [1, -1], [0, -1]], ends: ['accent', 'dark'], paint: (z) => (z < -1.9 ? 'accent' : 'body') });
      k.box([0.18, 0.2, 0.9], [1.2, up * 0.32, -1.05], { paint: 'dark' });
      k.detail(() => { for (const x of [0.25, 0.75]) k.box([0.26, 0.12, 0.3], [x, up * 0.12, -2.24], { paint: 'accent', nose: [0.5, 0.3] }); });
    }, { far: true });
    k.plate(core, [-0.1, 0.75], [1.2, 3], { rise: 0.05, lift: 0.12, both: true });
    k.box([0.5, 0.16, 0.7], [0, 0.55, 0.55], { paint: 'dark' });
    engine(k, [0.36, 0, 1.66], 0.29, 0.27, 0.8, { ring: 'square', long: 1.15 });
  } else {
    // A tug pushing a slab of somebody's hull with spikes welded on, on two pistons.
    const h = k.hull([[-0.1, 0.42, 0.4, 0.4], [0.2, 0.52, 0.5, 0.46], [1.05, 0.42, 0.4, 0.4]], { section: 'block', ends: ['lamp', 'dark'] });
    wanted(k, h, [[0.3, 0.08], [0.46, 0.08]], 0.66, 0.13);
    k.box([0.3, 0.26, 0.42], [-0.3, 0.58, 0.45], { both: false, paint: 'patch' });
    k.rod([0.34, 0.0, 0.1], [0.34, 0.0, -0.7], 0.11, { paint: 'dark', both: true });
    k.move([0, 0, -0.8], (s) => ({ slide: [0, 0, 0.36 * (1 - s.act)] }), () => {
      k.rod([0.34, 0, 0.0], [0.34, 0, -0.95], 0.065, { paint: 'metal', both: true });
      k.sheet([[-1.2, -0.62], [-0.72, -1.05], [0.6, -1.12], [1.3, -0.5], [1.12, 0.62], [0.35, 1.02], [-0.85, 0.85], [-1.3, 0.15]], -0.9, 0.2, { paint: 'patch', edge: 'dark', rot: [Math.PI / 2, 0, 0] });
    }, { far: true });
    k.move([0, 0, -0.8], (s) => ({ slide: [0, 0, 0.36 * (1 - s.act)] }), () => {
      for (const [x, y, l, r] of [[0, 0, 1.5, 0.26], [0.72, 0.4, 0.95, 0.17], [-0.78, 0.36, 1.05, 0.17], [0.55, -0.6, 0.85, 0.16], [-0.6, -0.5, 0.9, 0.18]]) k.rod([x, y, -0.86], [x * 1.12, y * 1.12, -0.92 - l], r, { r1: 0.012, paint: x ? 'metal' : 'accent', seg: 6 });
    }, { far: true });
    engine(k, [0.27, 0, 1.68], 0.27, 0.27, 0.8, { seg: 12, long: 1.2 });
  }
}

// ---------- the sniper: all barrel ----------
// Its barrel is run out and its vanes spread as it takes aim; at rest it is drawn back into the hull.

function sniper(k, side) {
  const y = -0.26, runs = (s) => ({ slide: [0, 0, 0.8 * (1 - s.act) + 0.25 * s.kick] });
  if (side === 'compact') {
    k.move([0, y, 0], runs, () => {
      k.rod([0, y, 0.3], [0, y, -2.8], 0.1, { r1: 0.075, paint: 'metal', seg: 10 });
      for (const [z, r] of [[-2.8, 0.26], [-2.0, 0.2], [-1.3, 0.2]]) hoop(k, [0, y], z, z + 0.12, 0.08, r, z < -2.5 ? 'dark' : 'accent', { both: false, seg: 12 });
      k.rod([0, y, -2.72], [0, y, -2.9], 0.12, { paint: 'lamp', seg: 10 });
    }, { far: true });
    k.rod([0, y, 0.2], [0, y, -0.95], 0.17, { paint: 'dark', seg: 10 });
    const h = k.hull([[-0.75, 0.1, 0.05, 0.12, 0, 0], [-0.1, 0.25, 0.3, 0.34, 0, -0.02], [0.8, 0.27, 0.34, 0.34, 0, 0], [1.4, 0.24, 0.26, 0.26, 0, 0]], { section: 'fold', smooth: true, steps: 3, ends: ['dark', 'dark'] });
    k.box([0.18, 0.08, 0.24], [0, 0.24, -0.22], { paint: 'lamp', rot: [0.4, 0, 0] });
    accentBand(k, h, 0.35, 0.12);
    // Two tall blades, up and down: from ahead it is a line.
    k.fin([[0, 0], [1.45, 0.95], [1.45, 1.25], [0, 0.95]], 0.07, [0, 0.25, 0.4], 0, { both: false, paint: 'body', edge: 'accent' });
    k.fin([[0, 0], [1.05, 0.75], [1.05, 1.02], [0, 0.85]], 0.07, [0, -0.28, 0.5], Math.PI, { both: false, paint: 'body', edge: 'accent' });
    k.move([0.2, 0, 0.7], (s) => ({ turn: [0, 0.95 * (1 - s.act), 0] }), () => k.wing([[0.2, 0, 0.55, 1.05, 0.07], [0.95, 0, 0.75, 1.0, 0.03]], { paint: 'accent' }), { far: true });
    engine(k, [0, 0, 1.95], 0.25, 0.25, 1.2, { long: 1.3 });
  } else if (side === 'hegemony') {
    k.move([0, y, 0], runs, () => { // two rails, clamps in its trim, the charge in the slot between them
      for (const dy of [0.15, -0.15]) k.box([0.17, 0.13, 3.2], [0, y + dy, -1.28], { cut: 0.03, paint: 'metal' });
      k.box([0.06, 0.12, 2.9], [0, y, -1.3], { paint: 'lamp', cut: 0 });
      for (const z of [-2.55, -1.85, -1.15]) k.box([0.3, 0.5, 0.17], [0, y, z], { paint: 'accent', cut: 0.04 });
    }, { far: true });
    k.box([0.46, 0.72, 1.3], [0, y, -0.25], { paint: 'dark', nose: [0.9, 0.85] });
    const h = k.hull([[-0.55, 0.28, 0.08, 0.2, 0, 0.12], [-0.1, 0.36, 0.38, 0.3, 0, 0.08], [1.2, 0.38, 0.4, 0.42, 0, 0.02], [1.5, 0.3, 0.3, 0.32, 0, 0]], { section: 'belt', paint: (z, s) => (s > 4 ? 'dark' : 'body') });
    k.plate(h, [0.05, 0.6], [1.2, 3], { rise: 0.04, lift: 0.09, both: true });
    k.plate(h, [0.65, 1.15], [1.2, 3], { rise: 0.04, lift: 0.09, both: true });
    k.box([0.22, 0.1, 0.06], [0, 0.34, -0.36], { paint: 'lamp', rot: [0.6, 0, 0] });
    k.box([0.2, 1.05, 0.7], [0, 0.85, 1.05], { nose: [1, 0.8], tail: [0.7, 0.9], cut: 0.06 }); // a slab of a fin over it, another under it
    k.box([0.24, 0.12, 0.6], [0, 1.4, 1.1], { paint: 'accent' });
    k.box([0.2, 0.7, 0.6], [0, -0.7, 1.05], { tail: [0.7, 0.9], cut: 0.06 });
    k.move([0.34, 0.05, 0.8], (s) => ({ turn: [0, 0, -0.95 * (1 - s.act)] }), () => k.box([0.6, 0.12, 0.6], [0.68, 0.05, 0.85], { paint: 'accent', cut: 0.04 }), { far: true });
    engine(k, [0, 0, 1.98], 0.3, 0.24, 1.3, { ring: 'square', long: 1.2 });
  } else {
    // A capital's gun on a cradle, with a cab hung on one side of it and a tank on the other to balance.
    k.move([0, y, 0], runs, () => {
      k.rod([0, y, 0.6], [0, y, -2.5], 0.16, { r1: 0.13, paint: 'metal', seg: 9 });
      k.box([0.42, 0.34, 0.42], [0, y, -2.68], { paint: 'dark', cut: 0.07 });
      k.box([0.44, 0.1, 0.1], [0, y, -2.66], { paint: 'lamp', cut: 0 });
      for (const z of [-1.9, -1.7]) k.drum([0, y], [[z, 0.15, 0.15, 'accent'], [z, 0.175, 0.175, 'accent'], [z + 0.1, 0.175, 0.175, 'accent'], [z + 0.1, 0.15, 0.15]], { seg: 9 });
    }, { far: true });
    truss(k, [0, y], -1.0, 1.4, 0.3, { bars: 4, t: 0.045, n: 3 });
    const cab = k.hull([[-0.35, 0.16, 0.06, 0.2, -0.52, 0.1], [0.0, 0.24, 0.26, 0.26, -0.52, 0.1], [0.9, 0.24, 0.26, 0.26, -0.52, 0.1]], { section: 'block', paint: 'patch', ends: ['dark', 'dark'] });
    bounty(k, cab, 0.4, 0.16, { rise: 0.02 });
    k.box([0.26, 0.1, 0.05], [-0.52, 0.22, -0.24], { paint: 'lamp', both: false, rot: [0.5, 0, 0] });
    k.hull([[0.1, 0.1, 0.1, 0.1, 0.48, -0.15], [0.25, 0.21, 0.21, 0.21, 0.48, -0.15], [1.15, 0.21, 0.21, 0.21, 0.48, -0.15], [1.3, 0.1, 0.1, 0.1, 0.48, -0.15]], { section: 'round', paint: (z) => (z < 0.5 ? 'body' : 'dark') });
    k.fin([[0, 0], [1.5, 0.35], [1.5, 0.75], [0, 0.95]], 0.06, [0.05, 0.0, 0.5], 0.12, { both: false, paint: 'patch', edge: 'dark' });
    k.fin([[0, 0], [0.95, 0.3], [0.95, 0.6], [0, 0.8]], 0.06, [0, -0.5, 0.5], Math.PI - 0.1, { both: false, paint: 'body', edge: 'dark' });
    k.box([0.5, 0.5, 0.6], [0, y + 0.18, 1.35], { paint: 'body' });
    engine(k, [0, -0.05, 2.0], 0.27, 0.27, 1.4, { seg: 12, long: 1.1 });
  }
}

// ---------- the minelayer: a hull strung with mines ----------
// What it lays with turns and opens: a wheel, two racks, a cage. It lays from its stern.

function minelayer(k, side) {
  const R = 0.42;
  if (side === 'compact') {
    // A wheel of eight mines round its stern, turning one on to the chute as it lays.
    const h = k.hull([[-3.25, 0.03, 0.03, 0.03], [-2.6, 0.38, 0.24, 0.26], [-1.4, 0.78, 0.48, 0.46], [0.2, 0.86, 0.52, 0.5], [1.5, 0.66, 0.44, 0.44]], { section: 'fold', smooth: true, steps: 3, paint: (z, s) => (s > 4 ? 'dark' : 'body'), ends: [null, 'dark'] });
    accentBand(k, h, -2.3, 0.18);
    k.box([0.5, 0.12, 0.4], [0, 0.45, -1.35], { paint: 'lamp', rot: [0.2, 0, 0] });
    k.fin([[0, 0], [0.9, 0.7], [0.9, 1.0], [0, 1.1]], 0.08, [0, 0.5, -0.5], 0, { both: false, paint: 'accent' });
    k.move([0, 0, 1.1], (s) => ({ turn: [0, 0, s.spin * (Math.PI / 4)] }), () => {
      hoop(k, [0, 0], 0.95, 1.25, 1.36, 1.5, 'accent', { both: false, seg: 24 });
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI * (2 * i + 1)) / 8, c = Math.cos(a), s = Math.sin(a);
        mine(k, [c * 1.92, s * 1.92, 1.1], R, { both: false });
        if (i % 2 === 0) k.rod([c * 0.6, s * 0.6, 1.0], [c * 1.4, s * 1.4, 1.1], 0.07, { paint: 'dark', seg: 6 });
      }
    }, { far: true, name: 'rack' });
    k.box([0.5, 0.42, 1.2], [0, -0.2, 1.95], { paint: 'dark', both: false, tail: [1.2, 1.2], ends: ['dark', 'soot'] });
    engine(k, [0.5, 0.22, 2.7], 0.32, 0.32, 1.3, { long: 1.2 });
  } else if (side === 'hegemony') {
    // A deck with a row of mines hung out along each side of it; the gates astern let them go.
    const h = k.hull([[-3.1, 0.5, 0.1, 0.26], [-2.5, 0.74, 0.34, 0.4], [1.4, 0.8, 0.42, 0.44], [1.9, 0.7, 0.32, 0.36]], { section: 'belt', paint: (z, s) => (s > 4 ? 'dark' : 'body') });
    k.box([0.18, 0.26, 0.8], [0.42, -0.08, -3.0], { paint: 'accent', nose: [0.5, 0.5] });
    k.box([0.6, 0.1, 0.08], [0, 0.18, -2.93], { paint: 'lamp', rot: [0.5, 0, 0] });
    k.box([1.4, 0.34, 1.5], [0, 0.56, 0.7], { both: false, nose: [0.8, 0.6] });
    k.box([1.0, 0.06, 1.0], [0, 0.75, 0.8], { both: false, paint: 'accent' });
    k.move([0.8, 0.2, 0], () => ({}), () => {
      k.box([0.85, 0.24, 4.3], [1.02, 0.3, -0.05], { nose: [0.8, 0.8], cut: 0.06 });
      k.box([0.14, 0.34, 4.2], [1.46, 0.26, -0.05], { paint: 'accent', cut: 0.04, nose: [1, 0.6] });
      k.box([0.1, 0.1, 4.0], [1.95, 0.62, 0], { paint: 'metal', cut: 0 });
      for (const z of [-1.6, -0.55, 0.5, 1.55]) k.box([0.6, 0.1, 0.16], [1.68, 0.56, z], { paint: 'dark', cut: 0, rot: [0, 0, 0.25] });
      k.move([1.95, 0, 0], (s) => ({ slide: [0, 0, 1.05 * (s.spin % 1)] }), () => { for (let i = 0; i < 4; i++) mine(k, [1.95, 0.02, -1.6 + i * 1.05], 0.47); }, { far: true });
      k.move([1.95, 0.6, 2.1], (s) => ({ turn: [-1.25 * s.act, 0, 0] }), () => k.box([0.8, 0.8, 0.1], [1.95, 0.18, 2.12], { paint: 'dark', cut: 0.03 }), { far: true });
    }, { far: true, name: 'rack' });
    engine(k, [0.38, 0, 2.6], 0.34, 0.32, 1.7, { ring: 'square', long: 1.15 });
  } else {
    // A cab and an engine on one side, and on the other a cage of mines as big as both.
    truss(k, [-0.2, 0], -1.6, 1.6, 0.32, { bars: 4, t: 0.06, n: 4 });
    const h = k.hull([[-2.9, 0.24, 0.1, 0.24, -0.35, 0], [-2.4, 0.5, 0.42, 0.4, -0.35, 0], [-1.3, 0.54, 0.46, 0.42, -0.35, 0], [-1.0, 0.4, 0.34, 0.34, -0.35, 0]], { section: 'block', paint: 'patch', ends: ['dark', 'dark'] });
    k.box([0.6, 0.13, 0.08], [-0.35, 0.2, -2.74], { paint: 'lamp', both: false, rot: [0.5, 0, 0] });
    const e = k.hull([[0.1, 0.42, 0.42, 0.42, -0.6, 0], [0.4, 0.58, 0.58, 0.58, -0.6, 0], [1.7, 0.52, 0.52, 0.52, -0.6, 0]], { section: 'facet', ends: ['dark', 'dark'] });
    wanted(k, e, [[0.5, 0.11], [0.72, 0.11]], 1.1, 0.2);
    k.hull([[-0.9, 0.12, 0.12, 0.12, -1.35, -0.1], [-0.7, 0.3, 0.3, 0.3, -1.35, -0.1], [0.9, 0.3, 0.3, 0.3, -1.35, -0.1], [1.1, 0.12, 0.12, 0.12, -1.35, -0.1]], { section: 'round', paint: (z) => (z < 0 ? 'body' : 'dark') });
    k.move([0.2, 0, 0.2], () => ({}), () => {
      for (const z of [-1.5, 0.2, 1.9]) hoop(k, [1.15, 0], z, z + 0.1, 1.02, 1.12, z > 1 ? 'accent' : 'metal', { both: false, seg: 12 });
      for (let i = 0; i < 6; i++) { const a = (Math.PI * i) / 3 + 0.3; k.rod([1.15 + Math.cos(a) * 1.07, Math.sin(a) * 1.07, -1.5], [1.15 + Math.cos(a) * 1.07, Math.sin(a) * 1.07, 1.95], 0.05, { paint: 'metal', seg: 5 }); }
      k.move([1.15, 0, 0.2], (s) => ({ turn: [0, 0, s.spin * ((Math.PI * 2) / 3)] }), () => {
        for (let i = 0; i < 3; i++) for (const z of [-0.95, 0.25, 1.4]) { const a = (i * 2 * Math.PI) / 3 + z; mine(k, [1.15 + Math.cos(a) * 0.52, Math.sin(a) * 0.52, z], 0.45, { both: false }); }
      }, { far: true });
    }, { far: true, name: 'rack' });
    k.box([0.7, 0.3, 0.5], [0.05, 0, 0.9], { paint: 'dark', both: false });
    engine(k, [-0.6, 0, 2.55], 0.5, 0.5, 1.5, { long: 0.95, both: false });
  }
}

// ---------- the frigate: a long hull between two standing racks of missiles ----------
// The lids of its racks lift before it launches, and a rack kicks back as its missile goes.

function frigate(k, side) {
  const px = 1.8, kick = (s) => ({ slide: [0, 0, 0.35 * s.kick] }), runOut = (s) => ({ slide: [0, 0, -0.5 * s.act] });
  if (side === 'compact') {
    const h = k.hull([[-4.4, 0.02, 0.02, 0.02], [-3.4, 0.24, 0.2, 0.2], [-1.6, 0.5, 0.46, 0.42], [1.6, 0.56, 0.5, 0.46], [3.0, 0.5, 0.4, 0.4]], { section: 'fold', smooth: true, steps: 3, paint: (z, s) => (s > 4 ? 'dark' : 'body'), ends: [null, 'dark'] });
    accentBand(k, h, -3.1, 0.2); accentBand(k, h, 2.3, 0.14);
    k.box([0.3, 0.1, 0.5], [0, 0.36, -2.2], { paint: 'lamp', rot: [0.16, 0, 0] });
    k.fin([[0, 0], [0.7, 0.8], [0.7, 1.35], [0, 1.6]], 0.1, [0, 0.45, 1.0], 0, { both: false, paint: 'accent' });
    k.wing([[0.45, 0, -0.5, 2.3, 0.44], [1.5, 0, 0.0, 1.9, 0.36]], { paint: (i, c) => (c < 0.2 ? 'accent' : 'body') });
    k.move([1.35, 0, 0.8], kick, () => {
      k.hull([[-0.3, 0.1, 0.3, 0.3, px - 0.4, 0], [0.2, 0.28, 0.72, 0.72, px - 0.4, 0], [1.4, 0.28, 0.72, 0.72, px - 0.4, 0], [2.1, 0.08, 0.3, 0.3, px - 0.4, 0]], { section: 'block', both: true }); // a saddle both drums lie in
      for (const y of [0.64, -0.64]) { // two drums, one over the other, four missiles in each
        const p = k.hull([[-0.5, 0.54, 0.54, 0.54, px, y], [-0.3, 0.6, 0.6, 0.6, px, y], [1.9, 0.58, 0.58, 0.58, px, y], [2.4, 0.28, 0.28, 0.28, px, y]], { section: 'round', both: true, ends: ['soot', 'dark'] });
        for (const z of [-0.2, 1.5]) for (const q of [[0, 8], [-8, 0]]) k.plate(p, [z, z + 0.16], q, { rise: 0.02, paint: 'accent', both: true });
        k.move([px, y, 0], runOut, () => { for (let i = 0; i < 4; i++) { const a = ((2 * i + 1) * Math.PI) / 4, c = [px + Math.cos(a) * 0.29, y + Math.sin(a) * 0.29]; k.rod([...c, 0.1], [...c, -0.42], 0.19, { paint: 'patch', seg: 7, both: true }); k.rod([...c, -0.42], [...c, -0.78], 0.19, { r1: 0.04, paint: 'accent', seg: 7, both: true }); } });
        // The lid: two shells that swing off the mouth.
        for (const up of [1, -1]) k.move([px, y + up * 0.52, -0.45], (s) => ({ turn: [up * 1.75 * s.act, 0, 0] }), () => {
          const sec = up > 0 ? [[0, 1], [0.7, 0.7], [1, 0.02], [0.7, 0], [0, 0]] : [[0, 0], [0.7, 0], [1, -0.02], [0.7, -0.7], [0, -1]];
          k.hull([[-1.0, 0.14, 0.14, 0.14, px, y], [-0.8, 0.42, 0.42, 0.42, px, y], [-0.52, 0.57, 0.57, 0.57, px, y]], { section: sec, both: true, ends: ['accent', 'dark'] });
        }, { far: true });
      }
    }, { far: true, name: 'pod' });
    engine(k, [0.42, 0, 4.15], 0.36, 0.36, 2.6, { long: 1.3 });
  } else if (side === 'hegemony') {
    const h = k.hull([[-3.6, 0.42, 0.14, 0.3], [-3.0, 0.66, 0.44, 0.46], [2.6, 0.74, 0.5, 0.5], [3.2, 0.64, 0.4, 0.42]], { section: 'belt', paint: (z, s) => (s > 4 ? 'dark' : 'body') });
    k.box([0.2, 0.32, 1.0], [0.36, -0.08, -3.8], { nose: [0.5, 0.5], paint: 'accent' });
    k.box([0.56, 0.1, 0.08], [0, 0.26, -3.36], { paint: 'lamp', rot: [0.6, 0, 0] });
    for (const z of [-2.8, -1.9, -1.0]) k.plate(h, [z, z + 0.84], [1.2, 3], { rise: 0.05, lift: 0.11, both: true });
    k.box([1.1, 0.44, 1.9], [0, 0.66, 1.7], { both: false, nose: [0.8, 0.8] });
    k.box([0.8, 0.4, 1.0], [0, 1.02, 1.9], { both: false, nose: [0.75, 0.8] });
    k.box([0.84, 0.06, 0.8], [0, 1.24, 1.95], { both: false, paint: 'accent' });
    k.box([1.1, 0.8, 2.3], [0.95, 0, 0.5], { cut: 0.1, nose: [1, 0.6], tail: [1, 0.6] });
    k.move([1.2, 0, 0.4], kick, () => { // a rack of six cells, a lid on each pair
      k.box([1.16, 2.56, 2.6], [px, 0, 0.4], { cut: 0.1, ends: ['soot', 'body'] });
      k.box([1.24, 2.64, 0.24], [px, 0, 1.2], { paint: 'accent', cut: 0.08 });
      k.box([0.12, 2.1, 1.8], [px + 0.6, 0, 0.25], { paint: 'dark', cut: 0.04 });
      k.move([px, 0, 0], runOut, () => { for (const y of [0.93, 0.31, -0.31, -0.93]) for (const dx of [-0.26, 0.26]) { k.box([0.36, 0.4, 0.6], [px + dx, y, -0.5], { paint: 'patch', cut: 0.04 }); k.box([0.36, 0.4, 0.2], [px + dx, y, -0.9], { paint: 'accent', nose: [0.3, 0.3], cut: 0 }); } });
      for (const y of [0.93, 0.31, -0.31, -0.93]) {
        k.move([px, y + 0.28, -0.96], (s) => ({ turn: [1.5 * s.act, 0, 0] }), () => k.box([1.06, 0.58, 0.09], [px, y, -1.04], { cut: 0.03 }), { far: true });
      }
    }, { far: true, name: 'pod' });
    engine(k, [0.4, 0, 4.2], 0.38, 0.36, 2.8, { ring: 'square', long: 1.25 });
  } else {
    // A spine of girder, a cab at one end, an engine block at the other: one Hegemony rack, one bundle of bare tubes.
    const h = k.hull([[-3.9, 0.26, 0.12, 0.26], [-3.3, 0.56, 0.46, 0.42], [-2.0, 0.6, 0.5, 0.44], [-1.7, 0.44, 0.38, 0.36]], { section: 'block', paint: (z, s) => (s > 3 ? 'dark' : 'patch'), ends: ['dark', 'dark'] });
    k.box([0.64, 0.13, 0.08], [0, 0.22, -3.7], { paint: 'lamp', rot: [0.55, 0, 0] });
    truss(k, [0, 0], -1.8, 2.2, 0.4, { bars: 4, t: 0.07, n: 5 });
    const e = k.hull([[1.7, 0.5, 0.5, 0.5], [1.95, 0.66, 0.66, 0.66], [3.3, 0.6, 0.6, 0.6]], { section: 'facet', ends: ['dark', 'dark'] });
    wanted(k, e, [[2.05, 0.12], [2.29, 0.12]], 2.62, 0.22);
    k.box([0.6, 0.4, 1.0], [-0.1, 0.55, 0.9], { both: false, paint: 'body' });
    spar(k, [0.3, 0, 0.4], [1.3, 0, 0.4], 0.5, 0.07, { n: 2 });
    spar(k, [-0.3, 0, 0.4], [-1.4, 0, 0.4], 0.5, 0.07, { n: 2 });
    k.move([1.2, 0, 0.4], kick, () => {
      k.box([1.16, 2.4, 2.4], [px, 0, 0.35], { both: false, cut: 0.1, ends: ['soot', 'dark'] });
      k.box([1.22, 2.46, 0.2], [px, 0, 0.7], { both: false, paint: 'accent' });
      k.move([px, 0, 0], runOut, () => { for (const y of [0.78, 0, -0.78]) for (const dx of [-0.27, 0.27]) { k.box([0.4, 0.5, 0.6], [px + dx, y, -0.5], { both: false, paint: 'dark', cut: 0.04 }); k.box([0.4, 0.5, 0.24], [px + dx, y, -0.9], { both: false, paint: 'patch', nose: [0.3, 0.3], cut: 0 }); } });
      k.move([px - 0.55, 0, -0.88], (s) => ({ turn: [0, 1.9 * s.act, 0] }), () => k.box([1.08, 2.26, 0.09], [px, 0.02, -1.0], { both: false, paint: 'patch', cut: 0.03 }), { far: true });
    }, { far: true, name: 'pod' });
    k.move([-1.2, 0, 0.4], kick, () => {
      for (const [dx, y] of [[-0.02, 0.88], [0.1, 0.02], [-0.06, -0.86]]) { // three bare tubes, a missile's nose out of each
        k.hull([[-1.0 + y * 0.2, 0.4, 0.4, 0.4, -px + dx, y], [1.7, 0.4, 0.4, 0.4, -px + dx, y]], { section: 'round', ends: ['soot', 'dark'] });
        k.rod([-px + dx, y, -0.95 + y * 0.2], [-px + dx, y, -1.35 + y * 0.2], 0.3, { r1: 0.06, paint: 'accent', seg: 8 });
      }
      for (const z of [-0.3, 1.1]) k.box([0.98, 2.66, 0.14], [-px, 0, z], { both: false, paint: 'accent', cut: 0.05 });
    }, { far: true, name: 'pod-left' });
    engine(k, [0, 0, 4.2], 0.56, 0.56, 3.1, { long: 1.0 });
  }
}

// ---------- the gunboat: a slab with turrets on it ----------
// Two turrets on its deck and one under it, each a gun of its own; an engine stands out on either side, to be shot off.
// The sim's plan sets the deck's two in line or side by side, by its look, for any builder, so each builder's is drawn both
// ways (`alt`: side by side), its turrets where the plan has its pivots (MOUNTS).

function gunboat(k, side, { alt: abreast }) {
  const mounts = MOUNTS.gunboat[abreast ? 'abreast' : 'line'][side];
  const turrets = (o = {}) => mounts.forEach((at, n) => turret(k, side, at, n, { u: 1.3, out: at[1] > 0 ? 1 : -1, ...o[n] }));
  if (side === 'compact') {
    const h = k.hull([[-5.0, 0.3, 0.1, 0.16], [-4.2, 1.2, 0.44, 0.5], [-2.4, 2.0, 0.8, 0.8], ...(abreast ? [[-0.9, 2.62, 0.84, 0.84]] : []), [1.2, 2.25, 0.86, 0.86], [3.2, 1.7, 0.7, 0.7]], { section: 'fold', smooth: true, steps: 3, paint: (z, s) => (s > 4 ? 'dark' : 'body'), ends: ['accent', 'dark'] });
    accentBand(k, h, -4.0, 0.3); accentBand(k, h, 2.5, 0.2);
    k.box([1.2, 0.14, 0.3], [0, 0.5, -3.95], { paint: 'lamp', both: false, rot: [0.4, 0, 0] });
    k.hull([[0.75, 0.5, 0.3, 0.2, 0, 0.9], [1.1, 0.66, 0.66, 0.2, 0, 0.9], [2.0, 0.6, 0.6, 0.2, 0, 0.9], [2.9, 0.3, 0.1, 0.2, 0, 0.8]], { section: 'fold', smooth: true, steps: 2 });
    k.box([0.8, 0.12, 0.1], [0, 1.4, 0.95], { paint: 'lamp', both: false, rot: [0.3, 0, 0] });
    k.fin([[0, 0], [1.1, 0.8], [1.1, 1.15], [0, 1.2]], 0.1, [0, 1.4, 1.5], 0, { both: false, paint: 'accent' });
    turrets();
    k.box([1.0, 0.5, 2.2], [2.1, -0.3, 1.9], { paint: 'dark' });
    k.move([1.9, 0, 1.8], (s) => ({ turn: [0, 0.16 * s.yaw, 0] }), () => {
      const n = k.hull([[0.3, 0.6, 0.6, 0.6, 2.72, -0.4], [0.6, 0.78, 0.78, 0.78, 2.72, -0.4], [2.9, 0.76, 0.76, 0.76, 2.72, -0.4], [3.4, 0.68, 0.68, 0.68, 2.72, -0.4]], { section: 'round', both: true, ends: ['soot', 'dark'] });
      k.plate(n, [0.75, 1.0], [0, 8], { rise: 0.03, paint: 'accent', both: true }); k.plate(n, [0.75, 1.0], [-8, 0], { rise: 0.03, paint: 'accent', both: true });
      k.detail(() => ball(k, [2.72, -0.4, 0.45], 0.36, 'metal'));
      k.bell([2.72, -0.4, 4.4], 0.74, 0.74, { seg: 16, long: 1.1 });
    }, { far: true, name: 'engine' });
  } else if (side === 'hegemony') {
    const h = k.hull([[-4.3, 1.5, 0.2, 0.5], [-3.6, 2.0, 0.76, 0.8], [2.9, 2.2, 0.86, 0.86], [3.6, 1.8, 0.66, 0.7]], { section: 'belt', paint: (z, s) => (s > 4 ? 'dark' : 'body') });
    k.box([0.34, 0.5, 1.3], [1.2, -0.15, -4.4], { nose: [0.5, 0.5], paint: 'accent' });
    k.box([1.0, 0.15, 0.1], [0, 0.45, -4.05], { paint: 'lamp', both: false, rot: [0.75, 0, 0] });
    for (const z of [-3.4, -2.1, -0.8, 0.5]) k.plate(h, [z, z + 1.2], [1.2, 3], { rise: 0.08, lift: 0.17, both: true });
    k.box([1.9, 0.56, 2.4], [0, 1.1, 1.9], { both: false, nose: [0.8, 0.85] });
    k.box([1.3, 0.5, 1.3], [0, 1.55, 2.0], { both: false, nose: [0.8, 0.8] });
    k.box([1.4, 0.08, 1.1], [0, 1.83, 2.05], { both: false, paint: 'accent' });
    k.box([1.0, 0.12, 0.08], [0, 1.55, 1.32], { both: false, paint: 'lamp' });
    turrets();
    k.move([2.0, 0, 2.2], (s) => ({ turn: [0, 0.12 * s.yaw, 0] }), () => {
      k.box([1.3, 1.5, 2.6], [2.72, -0.3, 2.2], { cut: 0.16, nose: [0.8, 0.8] });
      k.box([1.38, 1.58, 0.34], [2.72, -0.3, 1.6], { paint: 'accent', cut: 0.14 });
      k.box([0.8, 0.8, 0.06], [2.72, -0.3, 0.88], { paint: 'soot' });
      k.bell([2.72, -0.3, 4.35], 0.58, 0.64, { ring: 'square', long: 1.1, collar: 'dark' });
    }, { far: true, name: 'engine' });
  } else {
    // Two halves of two ships bolted at a waist of girders; its engines are one big and a pair of small.
    k.hull([[-4.9, 0.9, 0.2, 0.44], [-4.2, 1.7, 0.72, 0.76], [-1.4, 2.15, 0.86, 0.86], [-1.0, 1.9, 0.76, 0.76]], { section: 'fold', paint: (z, s) => (s > 4 ? 'dark' : 'patch'), ends: ['dark', 'dark'] });
    const a = k.hull([[-0.5, 1.5, 0.76, 0.76], [-0.2, 1.75, 0.88, 0.86], [2.8, 1.7, 0.84, 0.82], [3.3, 1.4, 0.64, 0.64]], { section: 'block', ends: ['dark', 'dark'] });
    for (const [x, y] of [[0.9, 0.5], [0.9, -0.5]]) k.rod([x, y, -1.2], [x, y, -0.4], 0.12, { paint: 'metal', both: true });
    k.box([abreast ? 4.4 : 2.8, abreast ? 1.5 : 1.2, abreast ? 1.3 : 0.7], [0, 0, -0.75], { both: false, paint: 'dark' });
    k.box([0.9, 0.15, 0.1], [0, 0.42, -4.62], { paint: 'lamp', both: false, rot: [0.7, 0, 0] });
    wanted(k, a, [[0.05, 0.16], [0.37, 0.16]], 1.7, 0.4);
    k.box([0.8, 0.8, 1.0], [-0.55, 1.15, 1.7], { both: false, paint: 'patch', nose: [0.8, 0.8] });
    k.rod([0.5, 0.8, 2.2], [0.5, 2.1, 2.6], 0.05, { paint: 'metal' });
    turrets([{}, { paint: 'patch' }, {}]);
    k.box([1.2, 0.5, 1.6], [1.9, -0.2, 1.9], { paint: 'dark' });
    k.move([2.0, 0, 2.0], (s) => ({ turn: [0, 0.12 * s.yaw, 0] }), () => {
      k.box([1.35, 1.5, 2.4], [2.72, -0.3, 2.2], { both: false, cut: 0.16, nose: [0.8, 0.8] });
      k.box([1.42, 1.56, 0.3], [2.72, -0.3, 1.7], { both: false, paint: 'accent', cut: 0.14 });
      k.bell([2.72, -0.3, 4.35], 0.62, 0.66, { ring: 'square', both: false, long: 1.1 });
    }, { far: true, name: 'engine' });
    k.move([-2.0, 0, 2.0], (s) => ({ turn: [0, 0.12 * s.yaw, 0] }), () => {
      for (const y of [0.45, -0.45]) {
        k.hull([[0.7, 0.3, 0.3, 0.3, -2.75, y], [1.0, 0.44, 0.44, 0.44, -2.75, y], [3.2, 0.42, 0.42, 0.42, -2.75, y]], { section: 'round', paint: (z) => (z < 1 ? 'dark' : 'patch'), ends: ['soot', 'dark'] });
        k.bell([-2.75, y, 4.05], 0.42, 0.42, { both: false, seg: 12, long: 1.2 });
      }
      k.box([1.0, 1.9, 0.3], [-2.75, 0, 2.2], { both: false, paint: 'dark' });
    }, { far: true, name: 'engine-left' });
  }
}

// ---------- the dropship: a hold slung between four lift engines ----------
// Its lift engines tilt down as it comes in to land, its legs come out, and its ramp drops.

function dropship(k, side) {
  const lift = (x, y, z, w, draw) => k.move([x - w * 0.6, y, z], (s) => ({ turn: [(Math.PI / 2) * s.act - 0.1 * s.pitch, 0, 0] }), draw, { far: true, name: z < 0 ? 'fore' : 'aft' });
  const mounts = MOUNTS.dropship[side], turrets = (chin = 'body') => mounts.forEach((at, n) => turret(k, side, at, n, { u: 1.9, out: at[1] > 0 ? 1 : -1, paint: n ? chin : 'body' }));
  const leg = (x, z) => landingLeg(k, x, z, { top: -1.6, foot: -4.95 });
  const ramp = (y, z0, z1, w, paint) => k.move([0, y, z0], (s) => ({ turn: [0.5 * s.act, 0, 0] }), () => k.box([w, 0.36, z1 - z0], [0, y, (z0 + z1) / 2], { both: false, paint }), { far: true });
  if (side === 'compact') {
    const h = k.hull([[-16.6, 0.5, 0.2, 0.4, 0, -0.5], [-14.6, 2.4, 1.2, 1.7, 0, -0.3], [-9, 4.2, 2.0, 3.0, 0, 0], [9, 4.5, 2.2, 3.2, 0, 0], [18.3, 3.0, 1.6, 1.4, 0, 0.3]], { section: 'fold', smooth: true, steps: 3, paint: (z, s) => (s > 4 ? 'dark' : 'body'), ends: ['accent', 'dark'] });
    accentBand(k, h, -13.2, 0.7); accentBand(k, h, 14.6, 0.5);
    k.box([1.9, 0.4, 1.0], [0, 1.3, -12.6], { paint: 'glass', both: false, rot: [0.3, 0, 0] });
    turrets();
    k.fin([[0, 0], [4.2, 3.4], [4.2, 4.8], [0, 5.6]], 0.36, [0, 1.8, 11.2], 0, { both: false, paint: 'accent' });
    for (const [z, y] of [[-6.4, 2.3], [8.2, 2.3]]) {
      k.wing([[2.2, y - 0.9, z - 1.9, z + 2.1, 0.9], [6.4, y, z - 1.2, z + 1.5, 0.7]], { paint: (i, c) => (c < 0.2 ? 'accent' : 'body') });
      lift(7.6, y, z, 2, () => {
        roundLiftPod(k, [7.9, y, z], { rows: [[-3.2, 1.7], [-2.4, 2.2], [1.6, 2.05]], bell: [1.9, 3.9, 16], dress: (n) => { for (const s of [[0, 8], [-8, 0]]) k.plate(n, [z - 2.1, z - 1.5], s, { rise: 0.05, paint: 'accent', both: true }); } });
      });
    }
    for (const z of [-6, 1.5, 7]) k.plate(h, [z, z + 4.6 * 0.3], [2.4, 3.8], { rise: 0.05, paint: 'dark', both: true });
    ramp(-3.1, -4.5, 6.5, 4.6, 'dark'); leg(3.4, -5.4); leg(3.4, 8.6);
    engine(k, [1.1, 0.4, 21.2], 1.0, 1.0, 17, { long: 1.3 });
  } else if (side === 'hegemony') {
    const h = k.hull([[-13.8, 2.9, 0.5, 1.6], [-11.8, 4.2, 1.8, 2.9], [15.5, 4.6, 2.1, 3.2], [17.5, 3.6, 1.6, 2.2]], { section: 'belt', paint: (z, s) => (s > 4 ? 'dark' : 'body') });
    k.box([1.1, 1.4, 3.4], [2.3, -0.5, -14.3], { nose: [0.5, 0.5], paint: 'accent' });
    k.box([3.0, 0.4, 0.3], [0, 1.2, -12.75], { paint: 'glass', both: false, rot: [0.7, 0, 0] });
    for (let z = -11.2; z < 14; z += 3.2) k.plate(h, [z, z + 3.0], [1.2, 3], { rise: 0.18, lift: 0.4, both: true });
    k.box([3.6, 1.2, 5.6], [0, 2.4, 7.2], { both: false, nose: [0.8, 0.8] }); k.box([2.4, 1.0, 3.0], [0, 3.3, 7.6], { both: false, nose: [0.8, 0.8] }); k.box([2.6, 0.16, 2.4], [0, 3.85, 7.7], { both: false, paint: 'accent' });
    turrets();
    for (const z of [-6.4, 7.6]) {
      k.box([4.6, 1.2, 3.0], [4.8, 1.8, z], { paint: 'dark', rot: [0, 0, 0.12] });
      lift(7.6, 2.3, z, 2, () => {
        squareLiftPod(k, [8.0, 2.3, z], { size: [3.7, 4.1, 5.4], back: 0.4, cut: 0.5, bandAt: 1.4, bandLong: 0.9, bandCut: 0.4, bell: [1.6, 1.75, 3.9], intake: true });
      });
    }
    ramp(-3.2, -4.5, 6.5, 5.4, 'accent'); leg(3.8, -5.6); leg(3.8, 9.0);
    engine(k, [1.4, 0, 20.9], 1.1, 1.1, 16.5, { ring: 'square', long: 1.2 });
  } else {
    // A hauler's spine with three stolen containers under it, and four lift engines off three ships.
    truss(k, [0, 1.0], -10, 16, 1.2, { bars: 4, t: 0.24, n: 10 });
    const c = k.hull([[-16.0, 1.6, 0.5, 1.4], [-14.2, 2.9, 1.8, 2.2], [-10.4, 3.1, 1.9, 2.4], [-9.6, 2.4, 1.6, 2.0]], { section: 'block', paint: 'patch', ends: ['dark', 'dark'] });
    k.box([2.8, 0.6, 0.3], [0, 0.9, -15.2], { paint: 'glass', both: false, rot: [0.8, 0, 0] });
    [['body', -5.9], ['patch', 0.1], ['body', 6.1]].forEach(([paint, z]) => { k.box([8.0, 4.0, 5.7], [0, -0.95, z], { both: false, paint, cut: 0.3 }); for (const dz of [-1.7, 0, 1.7]) k.detail(() => k.box([8.1, 4.1, 0.22], [0, -0.95, z + dz], { both: false, paint: 'dark', cut: 0.3 })); });
    const e = k.hull([[13, 1.9, 1.9, 1.9], [13.8, 2.5, 2.4, 2.4], [18, 2.3, 2.1, 2.1]], { section: 'facet', ends: ['dark', 'dark'] });
    accentBand(k, e, 14.2, 0.45); accentBand(k, e, 15.1, 0.45); k.plate(e, [16.6, 17.0], [-9, 9], { rise: 0.08, paint: 'mark' });
    turrets('patch');
    k.box([1.6, 1.4, 2], [0, -1.9, -10.4], { both: false, paint: 'dark' });
    [[1, -6.2, 0], [1, 7.8, 1], [-1, -6.2, 1], [-1, 7.8, 0]].forEach(([s, z, round]) => {
      const x = 7.9 * s, name = `${z < 0 ? 'fore' : 'aft'}${s < 0 ? '-left' : ''}`;
      spar(k, [1.0 * s, 1.6, z], [6.2 * s, 2.3, z], 1.1, 0.28, { n: 4 });
      k.move([6.4 * s, 2.3, z], (st) => ({ turn: [(Math.PI / 2) * st.act, 0, 0] }), () => {
        if (round) roundLiftPod(k, [x, 2.3, z], { rows: [[-3.0, 1.5], [-2.3, 2.05], [1.6, 1.9]], paint: 'patch', bell: [1.8, 3.8, 14], both: false, dress: () => hoop(k, [x, 2.3], z - 0.7, z - 0.1, 1.8, 2.25, 'dark', { both: false }) });
        else squareLiftPod(k, [x, 2.3, z], { size: [3.6, 3.9, 5.0], back: 0.3, cut: 0.46, bandAt: 1.2, bandLong: 0.8, bandCut: 0.3, bell: [1.6, 1.7, 3.8], both: false });
      }, { far: true, name });
    });
    ramp(-3.1, -3.0, 3.0, 5.6, 'dark'); leg(2.6, -8.2); leg(2.6, 9.4);
    engine(k, [0, 0, 21.4], 1.8, 1.8, 17, { long: 1.0 });
  }
}

// ---------- what a view needs of each beside its drawing ----------

const DECK_ABREAST = [[1.05, 1.28, -0.85], [-1.05, 1.28, -0.85], [0, -1.3, 0]];
/** Where each turret stands, in the order of its plan's pivots; a gunboat's as its layout has them. */
const MOUNTS = {
  gunboat: {
    line: { compact: [[0, 1.32, -2.1], [0, 1.36, -0.27], [0, -1.32, 0]], hegemony: [[0, 1.22, -2.0], [0, 1.24, -0.26], [0, -1.3, 0]], rogue: [[0, 1.32, -2.1], [0, 1.36, -0.27], [0, -1.32, 0]] },
    abreast: { compact: DECK_ABREAST, hegemony: DECK_ABREAST, rogue: DECK_ABREAST },
  },
  grazer: { compact: [CRADLE.at], hegemony: [CRADLE.at], rogue: [CRADLE.at] },
  warden: { compact: [DECK.at], hegemony: [DECK.at], rogue: [DECK.at] },
  gunner: { bloom: GUNNER_GUNS.map(({ at }) => [...at]) },
  reaver: { rogue: [[0, 1.49, -0.23]] },
  dropship: { compact: [[0, 3.0, -3.6], [0, -2.9, -10.6]], hegemony: [[0, 3.0, -3.6], [0, -2.9, -10.6]], rogue: [[0, 3.0, -3.6], [0, -3.2, -10.6]] },
};
/** Its guns' mouths, on the right (one on the middle line is alone), run out as they are when it fires. */
const GUNS = {
  dart: { compact: [[0.15, -0.18, -0.6]], hegemony: [[0.16, -0.2, -0.65]], rogue: [[0.15, -0.2, -0.62]] },
  strafer: { compact: [[3.05, 0, -0.7]], hegemony: [[3.05, 0, -0.7]], rogue: [[3.05, 0, -0.7]] },
  grazer: Object.fromEntries(['compact', 'hegemony', 'rogue'].map((side) => [side, [[CRADLE.out, CRADLE.at[1], CRADLE.at[2] - CRADLE.long]]])),
  warden: Object.fromEntries(['compact', 'hegemony', 'rogue'].map((side) => [side, [[DECK.out, DECK.at[1], DECK.at[2] - DECK.long]]])),
  sniper: { compact: [[0, -0.26, -2.9]], hegemony: [[0, -0.26, -2.9]], rogue: [[0, -0.26, -2.9]] },
  aegis: { compact: [[0, -0.34, -4.9]] },
  tether: { hegemony: [[0.36, -0.26, -4.85]] },
  oldguard: { rogue: [MOUTH] },
  striker: { bloom: [STRIKER_MOUTH] },
  shutter: { bloom: [[0, 0, -1.3]] }, // its eye
};
/** How strong its engines' glow stands far off, a share of the rest's: less for a narrow ship, or one that burns several small fires. */
const LIGHT = { strafer: 0.6, grazer: 0.28, warden: 0.5, sniper: 0.5, minelayer: 0.7, aegis: 0.52, courier: 0.7, reaver: 0.6, tether: 0.9, ironmaw: 0.6, oldguard: 0.7, striker: 0.12, gunner: 0.12, shutter: 0.12 };
const FLAME = { striker: 0.9, gunner: 0.9, shutter: 0.9, dropship: 5, ironmaw: 20, oldguard: 1.15, freighter: 4.5 }; // its engines' drawn size, where a share of its radius does not suit

const DRAW = { dart, strafer, grazer, rammer, sniper, minelayer, frigate, gunboat, warden, ...FLYERS, dropship, lander: (k, side) => DROPSHIPS[side].draw(k), ...ODD, ...ODD_PARTS, oldguard: (k, side, { alt }) => drawOldGuard(k, { grown: alt }), freighter: (k, side, { alt }) => FREIGHTERS[FREIGHTER_LOOKS[Number(alt)]](k) };
/** The roles drawn here, those that are parts of another among them. */
export const RAIDER_ROLES = Object.freeze(Object.keys(DRAW));
/** The parts each host carries on mounts, drawn as ships of their own (oddraiders.js). */
export const CARRIED = Object.freeze({ buzzsaw: 'buzzblade', aegis: 'aegisring', tether: 'tetherarm', reaver: 'scrap' });
/** Who builds a role that only one does (the sim's own-side ships: sim/sides.js OWN_SIDE), and its parts; the tender, which any sector's raiders moor, is a rogue's work; a freighter is your side's, whichever it is. */
const BUILDER = { aegis: 'compact', aegisring: 'compact', tether: 'hegemony', tetherarm: 'hegemony', reaver: 'rogue', scrap: 'rogue', tender: 'rogue', oldguard: 'rogue', striker: 'bloom', gunner: 'bloom', shutter: 'bloom', freighter: 'ally' };
/** Who builds `role`: a boss and its parts (bosses.js) are one of a kind. */
export const buildersFor = (role) => (BOSS_DRAW[role] ? ['alone'] : role === 'lander' ? Object.keys(DROPSHIPS) : BUILDER[role] ? [BUILDER[role]] : ['compact', 'hegemony', 'rogue']);
/** Whether a plan has its role's other layout, for the roles whose plans have two: a gunboat's deck turrets abreast, a buzzsaw's saw on edge, a Reaver's plate cut square, the old guard's ship half grown over, a freighter's train. */
const ALT = {
  gunboat: (plan) => Math.abs(plan.pivots[0].at[0]) > 0.01,
  buzzsaw: (plan) => plan.mounts[0].normal[0] !== 0,
  scrap: (plan) => plan.design === 'square',
  oldguard: (plan) => plan.design === 'oldguard-held',
  freighter: (plan) => plan.design === FREIGHTER_LOOKS[1],
};
export const altOf = (role, plan) => ALT[role]?.(plan) ?? false;
export const layoutsOf = (role) => (ALT[role] ? [false, true] : [false]);

/** The mouths of guns drawn at `points`, in the ship's own units: one off the middle line has a twin. */
export const mouthsOf = (points) => points.flatMap(([x, y, z]) => (x ? [[x, y, z], [-x, y, z]] : [[x, y, z]]));

/** `drawRaider` a slice at a time: a great ship's drawing (bosses.js) may stop between its parts. */
export function* raiderSteps(k, { role, side, alt = false }) {
  const more = (DRAW[role] ?? BOSS_DRAW[role])(k, side, { alt });
  if (more?.next) yield* more;
  if (role === 'lander') { // the dropship of an attack on your base: its own numbers
    const { guns, flame } = DROPSHIPS[side];
    return { guns: [], mounts: guns.map(({ at, hinge }) => [at[0], hinge[1], at[2]].map((v) => v / UNIT)), light: 1, flame };
  }
  const mounts = role === 'gunboat' ? MOUNTS.gunboat[alt ? 'abreast' : 'line'][side] : MOUNTS[role]?.[side] ?? BOSS_MOUNTS[role] ?? null;
  return { guns: GUNS[role]?.[side] ?? [], mounts, light: LIGHT[role] ?? 1, flame: FLAME[role] };
}

/**
 * `role` (one of RAIDER_ROLES, or of BOSS_DRAW) as `side` (compact, hegemony or rogue; 'alone': a boss) builds it, drawn into `k`, in its other layout if `alt` (altOf).
 * Returns `{ guns, mounts, light, flame }`: its guns' mouths, where its turrets stand (null with none), its glow's share
 * far off and its engines' drawn size (undefined: by its radius).
 */
export function drawRaider(k, spec) {
  const steps = raiderSteps(k, spec);
  for (;;) {
    const { done, value } = steps.next();
    if (done) return value;
  }
}
