// The pop-up gun and the flak battery, drawn into the kit (kit.js) from the approved drawings
// (docs/superpowers/specs/2026-12-25-new-ground-defences-design.md), for ground.js's table. Units are the drawing's: +y up
// from the ground, -z ahead.
import { ONE, TAU, beam, block, door, eased, footing, gun, hoop, into, lamp, lifting, loft, ngon, oct, part, pipe, plate, rect, rungs, slab, stack, stand, yawing } from './groundparts.js';

const DEG = Math.PI / 180;
const square = (r) => [[-r, -r], [r, -r], [r, r], [-r, r]];

const PROUD = 0.35; // how far each stands up out of the ground, so a site's paving lies under its footing and not over it

// ---------- the pop-up gun ----------

const LIP = 3.1;   // its pit's lip, this far out to its flat sides, which its lids fill
const CORNER = LIP / Math.cos(TAU / 16);
const HINGE = 4.15; // its barrel turns this high up its column
const SUNK = 10.4;  // its column goes this far down
const SWING = 1.95; // its lids stand this far open (radians)

/** How a pop-up gun stands `up` of the way out (0 shut to 1 risen): its lids, then its column, its barrel straight up, then laid. */
export const popStance = (up) => ({ lid: eased(up / 0.4), rise: eased((up - 0.25) / 0.45), lay: eased((up - 0.68) / 0.32) });

function popRing(k) {
  stack(k, [[-1.4, ngon(8, 4.5)], [0.34, ngon(8, 4.2)], [0.62, ngon(8, 3.9)], [0.62, ngon(8, CORNER)], [0.26, ngon(8, CORNER - 0.05)]], { paint: (b, j) => (b === 3 ? 'dark' : b === 1 && j % 2 ? 'accent' : 'flesh'), ends: [null, 'soot'], bore: [3] });
  for (let i = 0; i < 4; i++) stand(k, [0, 0, 0], [0, (-i / 4) * TAU, 0], () => { block(k, [0.7, 0.34, 0.5], [0, 0.5, -3.95], { paint: 'dark', top: [0.8, 0.7] }); lamp(k, [0.36, 0.12, 0.1], [0, 0.62, -4.18]); });
  stand(k, [0, 0, 0], [0, 135 * DEG, 0], () => { block(k, [1.5, 0.9, 1.2], [0, -0.1, -4.35], { paint: 'flesh', top: [0.86, 0.8], cut: 0.1 }); door(k, [0, -0.1, -4.93], 0.8); });
}
/** Half its lid, hinged at x = 0, its teeth toward the other: thick, plated above, ribbed below, a strip of light along the seam. */
function popLid(k) {
  const L = LIP - 0.04, c = L * Math.tan(TAU / 16), half = [[0, c], [0, -c], [-(L - c), -L], [-L + 0.42, -L], [-L + 0.42, L], [-(L - c), L]];
  stack(k, [[-0.34, half], [0, half]], { paint: 'metal', ends: ['dark', 'body'] });
  for (const z of [-2.2, -0.75, 0.75, 2.2]) {
    const tooth = [[-L + 0.44, z - 0.6], [-L + 0.44, z + 0.6], [-L + 0.05, z + 0.4], [-L + 0.05, z - 0.4]];
    stack(k, [[-0.34, tooth], [0, tooth]], { paint: 'accent', ends: ['accent', 'accent'] });
  }
  plate(k, [[-L + 0.6, 0, -2.4], [-L + 0.6, 0, 2.4], [-0.25, 0, 1.0], [-0.25, 0, -1.0]], [0.04, 0.96], [0.04, 0.96], { rise: 0.16, paint: 'patch' });
  block(k, [0.7, 0.12, 0.7], [-1.5, 0.14, 0], { paint: 'accent' });
  k.detail(() => { for (const z of [-1.5, 0, 1.5]) block(k, [L - 0.8, 0.2, 0.24], [-L / 2 - 0.05, -0.52, z], { paint: 'metal' }); });
  block(k, [0.12, 0.12, 4.6], [-L + 0.5, -0.46, 0], { paint: 'fire' });
}
/** The column it rises on, in three stages, and the two arms that carry it. */
function popRam(k) {
  for (const [y0, y1, r] of [[-5.5, 0.6, 1.25], [0.2, 1.7, 1.02], [1.5, 2.5, 0.8]]) { stack(k, [[y0, ngon(8, r)], [y1, ngon(8, r)]], { paint: 'metal', ends: [null, 'dark'] }); hoop(k, 8, r + 0.14, r, y1 - 0.22, y1, 'accent'); }
  stack(k, [[2.4, rect(2.6, 1.4)], [2.8, rect(2.6, 1.2)]], { paint: 'body', ends: ['dark', 'dark'] });
  for (const s of [1, -1]) {
    slab(k, [[-0.7, 2.5], [0.7, 2.5], [0.5, 4.2], [0.2, 4.6], [-0.2, 4.6], [-0.5, 4.2]], s * 1.05, s * 1.4);
    pipe(k, [s * 0.97, HINGE, 0], [s * 1.6, HINGE, 0], 0.4, { n: 8, paint: 'metal', cap: 'accent' });
    pipe(k, [s * 1.22, 2.8, 0.95], [s * 1.22, 4.1, 0.5], 0.12, { n: 6, paint: 'metal' });
  }
}
/** Its breech and cradle: bare machinery, no house round it. */
function popBreech(k) {
  loft(k, [[-1.7, oct(0, 0, 0.62, 8)], [-0.9, oct(0, 0, 0.82, 8)], [0.9, oct(0, 0, 0.82, 8)], [1.3, oct(0, 0, 0.7, 8)]], { ends: ['dark', 'metal'] });
  loft(k, [[1.25, square(0.56)], [2.15, square(0.5)]], { paint: 'dark', ends: ['dark', 'metal'] });
  for (const s of [1, -1]) {
    pipe(k, [s * 0.42, 0.8, 1.2], [s * 0.42, 0.72, -2.4], 0.2, { n: 7, paint: 'metal', ends: [true, true] });
    slab(k, [[-1.6, -0.5], [-0.9, -0.95], [0.7, -0.95], [0.7, 0.3], [-0.9, 0.95], [-1.6, 0.6]], s * 0.74, s * 0.98, { paint: 'patch', ends: ['patch', 'patch'] });
  }
  block(k, [0.5, 0.36, 0.9], [0, 0.86, 0.2], { paint: 'accent', top: [0.8, 0.8] });
}
/** Its barrel: coils that light before it fires, and a brake as wide as the breech, slotted right through. */
function popBarrel(k) {
  loft(k, [[-4.4, oct(0, 0, 0.36, 9)], [-1.2, oct(0, 0, 0.5, 9)]], { paint: 'dark', ends: [null, null] });
  loft(k, [[-2.6, oct(0, 0, 0.54, 9)], [-1.4, oct(0, 0, 0.6, 9)]], { paint: 'metal', ends: ['dark', null] });
  for (const z of [-3.9, -3.4, -2.95]) loft(k, [[z - 0.1, oct(0, 0, 0.47, 9)], [z + 0.1, oct(0, 0, 0.47, 9)]], { paint: 'fire', ends: ['dark', 'dark'] });
  for (const z of [-5.5, -5.05, -4.6]) loft(k, [[z, oct(0, 0, 0.66, 8)], [z + 0.26, oct(0, 0, 0.66, 8)]], { paint: z === -5.05 ? 'dark' : 'body', ends: ['metal', 'dark'] });
  loft(k, [[-5.45, oct(0, 0, 0.42, 8)], [-4.4, oct(0, 0, 0.42, 8)]], { paint: 'soot', ends: [null, null] });
  loft(k, [[-5.52, oct(0, 0, 0.44, 8)], [-5.515, oct(0, 0, 0.02, 8)]], { paint: 'soot', ends: [null, null], bore: [0] });
  loft(k, [[-5.54, oct(0, 0, 0.21, 8)], [-5.535, oct(0, 0, 0.02, 8)]], { paint: 'fire', ends: [null, null], bore: [0] });
}

/** `act`: how far up it is. */
export const POPUP_GUN = Object.freeze({
  foot: 2.2 + PROUD, reach: 4.6, rest: 30 * DEG, hinge: [0, HINGE + PROUD, 0], guns: [[0, HINGE + PROUD, -5.5]],
  draw: (k) => into(k, [0, PROUD, 0], ONE, () => {
    popRing(k);
    const lid = (s) => SWING * popStance(s.act).lid;
    into(k, [LIP - 0.02, 0.62, 0], ONE, () => part(k, (s) => ({ turn: [0, 0, -lid(s)] }), () => popLid(k)));
    stand(k, [-LIP + 0.02, 0.62, 0], [0, Math.PI, 0], () => part(k, (s) => ({ turn: [0, 0, lid(s)] }), () => popLid(k))); // (a part turns about the ship's own axes)
    part(k, (s) => { const { rise, lay } = popStance(s.act); return { turn: [0, gun(s).yaw * lay, 0], slide: [0, -SUNK * (1 - rise) - 0.4 * gun(s).kick, 0] }; }, () => {
      popRam(k);
      into(k, [0, HINGE, 0], ONE, () => part(k, (s) => { const { lay } = popStance(s.act); return { turn: [Math.PI / 2 + (gun(s).pitch - Math.PI / 2) * lay, 0, 0] }; }, () => {
        popBreech(k);
        part(k, (s) => ({ slide: [0, 0, 1.1 * gun(s).kick] }), () => popBarrel(k));
      }));
    });
  }),
});

// ---------- the flak battery ----------

const PAIRS = 5, WIDE = 1.5, AXLE = [0, 5.0, 0.7], MOUTH = -8.35, FAN = 0.05, ROWS = [-0.62, 0.62]; // its barrels: five pairs side by side, fanned, one over the other
const across = (i) => (i - (PAIRS - 1) / 2) * WIDE, fanned = (i) => -(i - (PAIRS - 1) / 2) * FAN;

function flakFoot(k) {
  footing(k, 12, 6.4, 0.45, { deep: 1.6 });
  hoop(k, 16, 5.1, 4.6, 0.45, 0.68);
  for (const [a, w] of [[2.2, 3.4], [-2.2, 3.4], [0.95, 2.6], [-0.95, 2.6]]) stand(k, [0, 0, 0], [0, -a, 0], () => block(k, [w, 1.5, 0.8], [0, -0.3, -6.35], { paint: 'flesh', top: [0.94, 0.55], cut: 0.12 }));
  stand(k, [0, 0, 0], [0, Math.PI, 0], () => { for (const x of [-1.1, 0, 1.1]) block(k, [0.9, 0.7, 0.9], [x, 0.3, -5.9], { paint: x ? 'patch' : 'accent', top: [0.92, 0.92] }); });
}
function flakTurntable(k) {
  stack(k, [[0.66, ngon(12, 4.9)], [1.05, ngon(12, 4.75)]], { paint: 'dark', ends: [null, 'metal'] });
  for (const s of [1, -1]) {
    const x = s * 4.35, foot = (z) => beam(k, [[x, 1.0, z], [x * 0.995, 3.0, (z + 0.84) / 2.2], [x * 0.99, AXLE[1], AXLE[2]]], [[0.75, 0.6], [0.66, 0.55], [0.8, 0.6]]);
    foot(-2.2);
    foot(3.4);
    slab(k, [[-1.3, 1.6], [2.6, 1.6], [2.2, 2.2], [-0.9, 2.2]], x - 0.16, x + 0.16, { paint: 'accent', ends: ['accent', 'accent'] });
    pipe(k, [x - s * 0.5, AXLE[1], AXLE[2]], [x + s * 0.6, AXLE[1], AXLE[2]], 0.72, { n: 10, paint: 'metal', cap: 'accent' });
    block(k, [1.0, 1.2, 1.5], [s * 4.15, 1.0, 0.6], { paint: 'patch', top: [0.9, 0.85], cut: 0.12 }); // the motors that lift it
    // The masts its shells go up by, behind.
    for (const q of [-0.42, 0.42]) block(k, [0.16, 6.12, 0.2], [s * 3.45 + q, 1.28, 4.35], { paint: 'metal' });
    for (const y of [2.6, 4.6, 7.2]) block(k, [1.1, 0.16, 0.3], [s * 3.45, y, 4.35], { paint: 'accent' });
  }
  block(k, [8.0, 0.3, 1.5], [0, 1.0, 3.9], { paint: 'dark' });
  for (const s of [1, -1]) rungs(k, [s * 4.64, 1.25, 0.6], 3, 0.34, 0.5, s > 0 ? -Math.PI / 2 : Math.PI / 2);
}
/** What holds the ten barrels: two girders and the toothed arcs it is lifted by. */
function flakCradle(k) {
  const w = PAIRS * WIDE;
  for (const [z, h] of [[-0.55, 2.7], [1.25, 2.5]]) block(k, [w + 0.3, h, 0.55], [0, -h / 2, z], { cut: 0.16 });
  block(k, [w + 0.1, 0.5, 2.2], [0, -1.6, 0.35], { paint: 'accent' });
  for (const s of [1, -1]) slab(k, [[-0.8, 0.9], [0.9, 0.9], [1.9, -0.4], [1.5, -2.0], [0.2, -2.6], [-0.9, -1.7]], s * (w / 2 + 0.18), s * (w / 2 + 0.42), { paint: 'metal', ends: ['metal', 'metal'] });
}
/** Pair `i` of its barrels: sleeves, slits that show their heat, flared mouths that light when their turn comes. */
function flakPair(k, i) {
  const n = k.fine ? 7 : 5;
  for (const y of ROWS) {
    const o = (r) => oct(0, y, r, n), mouth = (z, paint) => loft(k, [[z, o(0.44)], [z + 0.4, o(0.24)]], { paint, ends: [null, paint], bore: [0] });
    loft(k, [[-7.6, o(0.24)], [-0.4, o(0.36)]], { paint: 'dark', ends: [null, null] });
    loft(k, [[-3.5, o(0.42)], [-0.9, o(0.46)]], { paint: 'metal', ends: ['dark', null] });
    k.detail(() => { for (const a of [0.25, 0.5, 0.75, 1]) { const x = Math.sin(a * TAU + 0.4) * 0.44, q = y + Math.cos(a * TAU + 0.4) * 0.44; pipe(k, [x, q, -3.35], [x, q, -1.1], 0.08, { n: 3, paint: 'vein', ends: [false, false] }); } });
    loft(k, [[MOUTH, o(0.44)], [-8.2, o(0.46)], [-7.5, o(0.28)]], { paint: (b) => (b ? 'metal' : 'patch'), ends: [null, null] });
    mouth(MOUTH, 'soot');
    k.load(0, i, () => mouth(MOUTH - 0.03, 'fire'));
    loft(k, [[-5.7, o(0.37)], [-5.3, o(0.37)]], { paint: 'vein', ends: ['dark', 'dark'] });
  }
}
/** The ten breech blocks on one bar, that drops open. */
function flakBreech(k) {
  const n = k.fine ? 7 : 5;
  block(k, [PAIRS * WIDE + 0.2, 0.34, 0.4], [0, -0.17, 0.1], { paint: 'dark' });
  for (let i = 0; i < PAIRS; i++) {
    for (const y of [0.35, 1.55]) loft(k, [[0, oct(across(i), y, 0.5, n)], [0.95, oct(across(i), y, 0.36, n)]], { paint: 'patch', ends: ['vein', 'accent'] });
    block(k, [0.3, 2.0, 0.3], [across(i), 0, 0.3], { paint: 'metal' });
  }
}
/** The two trays its shells go up on. */
function flakHoist(k) {
  for (const s of [1, -1]) {
    block(k, [1.0, 0.16, 1.5], [s * 3.45, 0, 3.6], { paint: 'dark' });
    k.detail(() => { for (const x of [-0.26, 0.26]) loft(k, [[2.95, oct(s * 3.45 + x, 0.4, 0.06, 5)], [3.35, oct(s * 3.45 + x, 0.4, 0.22, 5)], [4.2, oct(s * 3.45 + x, 0.4, 0.22, 5)]], { paint: (b) => (b ? 'patch' : 'accent'), ends: [null, 'metal'] }); });
  }
}

/** How far a flak battery's breeches stand open `hot` from its last burst (1 just fired to 0 cold). */
export const breechOpen = (hot) => eased((1 - hot) * 14) * eased(hot * 6);

/** `act`: how hot it is, its breeches open and its hoist at work till it is cold; its `plates`, the pairs that have lit. */
export const FLAK_BATTERY = Object.freeze({
  foot: 4.2 + PROUD, reach: 6.6, rest: 26 * DEG, hinge: [0, AXLE[1] + PROUD, AXLE[2]], plates: PAIRS,
  guns: Array.from({ length: PAIRS }, (_, i) => ROWS.map((y) => [across(i) + MOUTH * Math.sin(fanned(i)), AXLE[1] + PROUD + y, AXLE[2] + MOUTH * Math.cos(fanned(i))])).flat(),
  draw: (k) => into(k, [0, PROUD, 0], ONE, () => {
    flakFoot(k);
    part(k, yawing, () => {
      flakTurntable(k);
      part(k, (s) => ({ slide: [0, 1.3 + 2.2 * breechOpen(s.act) * (1 - Math.cos(s.act * 14)), 0] }), () => flakHoist(k));
      into(k, AXLE, ONE, () => part(k, lifting(0), () => {
        flakCradle(k);
        part(k, (s) => ({ slide: [0, 0, 1.3 * gun(s).kick] }), () => { for (let i = 0; i < PAIRS; i++) stand(k, [across(i), 0, 0], [0, fanned(i), 0], () => flakPair(k, i)); });
        into(k, [0, -0.95, 1.55], ONE, () => part(k, (s) => ({ turn: [1.75 * breechOpen(s.act), 0, 0] }), () => flakBreech(k)));
      }));
    });
  }),
});
