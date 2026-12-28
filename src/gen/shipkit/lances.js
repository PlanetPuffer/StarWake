// The Compact's vehicles (the attack on your base and the ground war; vehicleparts.js has their state's dials): a broad folded shield
// of a hull, low, on four lift fans sunk in square shoulders, and weapons of square rails with light between them, no part of it a point
// longer than it is wide. Its shoulders tilt as it drives and slide in for the ride in a dropship. Game units; its belly is about 1 off the ground.
import { TAU, slab } from './groundparts.js';
import { TUBES, ease, lifts, loaded, posed, stoodUp, tracker, trackerAt, yaws } from './vehicleparts.js';

/** Flat armour that folds to a chine low down each flank. */
const FOLD = [[0, 1], [0.5, 0.97], [0.74, 0.78], [1, 0.02], [0.95, -0.42], [0.7, -1], [0, -1]];
const RING = 1.4; // how far along z its ring stands
/** The light hull: half its width and its length, how high its deck is, its ring's half. */
const LIGHT = { W: 5.6, L: 8.5, D: 3.35, r: 1.9 };
/** Its shoulders: a fan's radius, where the two on a side stand (shares of L) and how far out (of W), how far they tilt at full speed (radians) and slide in for the ride, and how fast the blades go round (radians a second). */
const SHOULDER = { r: 1.8, at: [-0.52, 0.72], out: 0.74, tilt: 0.17, in: 0.85, whirl: 7 };
const ends = ['dark', 'dark'];

/** A shoulder of armour each side at `z` with a lift fan sunk in it, looked down into: blades over light, more light under its foot. */
function shoulder(b, z, { W, D }) {
  const { box, bl, drum, move, vent } = b, { r } = SHOULDER, x = W * SHOULDER.out, h = D * 0.94;
  move([x, h * 0.5, z], posed((turn, slide, s) => { turn[0] = -SHOULDER.tilt * s.drives; slide[0] = -SHOULDER.in * s.tuck; }), () => {
    box([r * 2.3, h - 0.9, r * 2.7], [x, (h + 0.9) / 2, z], { cut: 0.42, nose: [0.8, 0.72], tail: [0.8, 0.78], drop: [-0.12, -0.06] });
    bl([r * 1.7, 0.5, r * 2.0], [x, 0.8, z]); bl([r * 1.3, 0.14, r * 1.6], [x, 0.52, z], { paint: 'vein' });
    box([0.8, h * 0.42, r * 1.5], [x + r * 1.1 - 0.15, h * 0.56, z], { paint: 'patch', cut: 0.16 }); bl([0.16, 0.2, r * 0.9], [x + r * 1.1 + 0.24, h * 0.6, z], { paint: 'lamp' });
    drum([x, 0], [[h - 0.3, r * 0.98, r * 0.98, 'dark'], [h + 0.12, r * 0.96, r * 0.96, 'patch'], [h + 0.12, r * 0.8, r * 0.8, 'dark'], [h - 0.02, r * 0.78, r * 0.78, 'vein'], [h - 0.02, 0.001, 0.001, 'vein']], { seg: 22, both: true, stand: [0, z] });
    vent([1.5, 0.4], [x, h * 0.5, z + r * 1.32], { rot: [0, Math.PI, 0], slats: 3 });
    move([x, h, z], posed((turn, _, s) => { turn[1] = (s.time * SHOULDER.whirl) % TAU; }), () => {
      for (let i = 0; i < 4; i++) bl([r * 1.56, 0.1, r * 0.3], [x, h + 0.03, z], { rot: [0, (i * TAU) / 8 + 0.2, 0] });
      drum([x, 0], [[h - 0.05, r * 0.24, r * 0.24, 'patch'], [h + 0.16, r * 0.2, r * 0.2, 'accent'], [h + 0.16, 0.001, 0.001, 'accent']], { seg: 10, both: true, stand: [0, z] });
    }, {});
  });
  box([W * 0.52, D * 0.44, r * 1.7], [W * 0.52, D * 0.56, z], { cut: 0.34 }); // what it stands out on
}

/** Their light hull, which any of the mounts below stands on. */
function body(b) {
  const { W, L, D, r } = LIGHT, { hull, plate, box, bl, vent, drum, row, detail, hose } = b, mid = 0.9 + (D - 0.9) * 0.42;
  const rows = [[-1, 0.34, 0.42], [-0.95, 0.44, 0.66], [-0.6, 0.72, 0.94], [-0.18, 0.98, 1], [0.5, 1, 1], [0.86, 0.84, 0.9], [1, 0.66, 0.6]];
  const h = hull(rows.map(([q, w, t]) => [q * L, W * w, (D - mid) * t, (mid - 0.9) * (0.4 + 0.6 * t), 0, mid]), { section: FOLD, steps: 1, ends, paint: (_, s) => (Math.abs(s) > 3.6 ? 'dark' : 'body') });
  plate(h, [-L * 0.93, -L * 0.62], [0, 1.9], { rise: 0.12, lift: 0.12, both: true, slant: 0.4 }); plate(h, [-L * 0.56, -L * 0.42], [0, 2.9], { rise: 0.1, lift: 0.1, both: true, paint: 'accent' });
  plate(h, [-L * 0.36, L * 0.04], [1.2, 2.9], { rise: 0.12, lift: 0.12, both: true, slant: 0.5, paint: 'patch' }); plate(h, [L * 0.62, L * 0.84], [0, 1.9], { rise: 0.12, both: true, paint: 'patch' });
  for (const z of SHOULDER.at) shoulder(b, z * L, LIGHT);
  // Its eyes: a band of glass across the bow, a brow over it. Lamps along its chine.
  box([W * 0.56, 0.46, 0.5], [0, D * 0.62, -L * 0.985], { both: false, paint: 'lamp', cut: 0.1 }); box([W * 0.7, 0.36, 1.3], [0, D * 0.79, -L * 0.93], { both: false, paint: 'accent', cut: 0.12 });
  for (const q of [-0.05, 0.2]) bl([0.3, 0.36, L * 0.2], [W * 0.95, D * 0.45, q * L], { paint: 'lamp' });
  vent([W * 0.8, 0.7], [0, D * 0.56, L + 0.04], { rot: [0, Math.PI, 0], slats: 0, deep: 0.5, frame: 'metal', both: false }); // its engine's slot, across the stern
  // The ring that takes a weapon, its light round it.
  drum([0, 0], [[D - 0.7, r * 1.2, r * 1.2, 'dark'], [D, r * 1.14, r * 1.14, 'metal'], [D + 0.06, r, r, 'lamp'], [D + 0.1, r * 0.9, r * 0.9, 'dark'], [D + 0.02, r * 0.86, r * 0.86, 'soot'], [D + 0.02, r * 0.5, r * 0.5, 'metal'], [D + 0.16, r * 0.42, r * 0.42, 'dark'], [D + 0.16, 0.001, 0.001, 'dark']], { seg: 24, both: false, stand: [0, RING] });
  box([W * 0.3, 0.5, 1.3], [0, D + 0.05, L * 0.74], { both: false, paint: 'dark', cut: 0.16 });
  detail(() => {
    row([0.9, D + 0.02, -L * 0.36], [2.1, D - 0.02, -L * 0.34], 3, [0.2, 0.12, 0.2]); row([1.3, D * 0.3, -L * 0.9], [2.0, D * 0.3, -L * 0.8], 2, [0.3, 0.16, 0.2], 'lamp');
    hose([[1.1, D + 0.08, L * 0.7], [2.0, D + 0.05, L * 0.62], [2.3, D - 0.02, L * 0.46]], 0.1, { paint: 'metal' }); bl([0.7, 0.24, 1.1], [1.9, D + 0.02, L * 0.79], { cut: 0.08 });
  });
}

const TANK = { foot: [0, 3.4, RING], gun: [0, 4.1, -1.6], tip: -12.85, light: [0, 5.4, 2.2], lightSize: 1.25 };
/** A split gun, two square rails with the charge between them, on a broad low house. */
function tank(b) {
  const { box, bl, move, plate, hull, vent, rod, row, detail } = b, y = 4.0;
  move(TANK.foot, yaws(0), () => {
    rod([0, 3.3, RING], [0, 3.8, RING], 1.8, { both: false, seg: 18, paint: 'metal' });
    const h = hull([[-3.0, 1.9, 0.6, 0.3], [-1.8, 2.7, 1.15, 0.5], [2.8, 3.3, 1.4, 0.5], [4.6, 2.9, 1.15, 0.4], [5.4, 2.2, 0.7, 0.3]].map((q) => [...q, 0, y]), { section: FOLD, steps: 1, ends });
    plate(h, [-1.5, 1.0], [0.9, 2.8], { rise: 0.12, both: true, slant: 0.4, paint: 'patch' }); plate(h, [1.4, 3.4], [0.9, 2.8], { rise: 0.12, both: true, slant: 0.4 }); plate(h, [3.6, 4.4], [-1.9, 1.9], { rise: 0.1, paint: 'accent' });
    box([1.1, 1.0, 3.0], [3.15, y + 0.05, 2.4], { cut: 0.24, nose: [0.8, 0.7], paint: 'patch' }); bl([0.14, 0.3, 1.6], [3.72, y + 0.1, 2.3], { paint: 'lamp' });
    move(TANK.gun, lifts(0, 1.1), () => {
      box([2.6, 1.3, 2.4], [0, y + 0.1, -3.4], { both: false, cut: 0.24, nose: [0.9, 0.8], paint: 'patch' });
      box([0.62, 1.1, 8.0], [0.86, y + 0.1, -8.2], { cut: 0.16, both: true }); box([0.74, 1.3, 1.3], [0.88, y + 0.1, TANK.tip + 0.65], { cut: 0.2, both: true, paint: 'accent' });
      bl([0.9, 0.56, 7.6], [0, y + 0.14, -8.0], { both: false, paint: 'vein' });
      for (const q of [-5.4, -7.6, -9.8]) { box([2.9, 1.36, 0.9], [0, y + 0.1, q], { both: false, paint: 'dark', cut: 0.24 }); bl([1.1, 0.16, 0.5], [0, y + 0.84, q], { both: false, paint: 'accent' }); }
      detail(() => { for (const q of [-6.5, -8.7]) bl([0.16, 0.44, 0.7], [1.2, y + 0.1, q], { paint: 'heat' }); });
    });
    tracker(b, TANK.light, TANK.lightSize, [0.6, 0.6]);
    vent([2.6, 0.5], [0, y + 0.36, 5.42], { rot: [0, Math.PI, 0], slats: 0, frame: 'metal' }); row([0.7, y + 1.3, -0.6], [0.7, y + 1.42, 0.6], 2, [0.3, 0.14, 0.34], 'lamp');
  });
}

const FLAK = { gun: [0, 5.3, RING], tip: RING - 8.2, arm: 3.9, hand: [[-0.62, -0.42], [0.62, -0.42], [0, 0], [-0.62, 0.42], [0.62, 0.42]] }; // (`hand`: its five barrels about its arm's middle, as on a die: from above two pairs well apart, no comb)
/** Two arms well off a narrow house, a hand of five long barrels on each. */
function flaktank(b) {
  const { box, bl, move, rod, barrel, vent, detail } = b, [, y, z] = FLAK.gun;
  move([0, 3.4, z], yaws(0), () => {
    rod([0, 3.3, z], [0, 4.0, z], 1.9, { both: false, seg: 18, paint: 'metal' }); box([2.5, 2.6, 4.4], [0, y - 0.3, z + 0.6], { both: false, cut: 0.4, nose: [0.8, 0.8] }); box([1.5, 0.5, 2.4], [0, y + 1.1, z + 0.9], { both: false, cut: 0.14, paint: 'accent' });
    vent([2.0, 0.9], [0, y - 0.1, z + 2.86], { rot: [0, Math.PI, 0], slats: 3, both: false }); bl([1.6, 0.36, 0.3], [0, y + 0.3, z - 1.55], { both: false, paint: 'lamp' });
    detail(() => rod([0.7, y + 0.8, z + 2.0], [0.8, y + 3.4, z + 2.5], 0.05, { seg: 4, paint: 'metal', both: true }));
    move(FLAK.gun, lifts(0), () => {
      rod([1.0, y, z], [3.2, y, z], 0.7, { both: true, seg: 12, paint: 'dark' });
      box([2.6, 1.7, 3.2], [FLAK.arm, y, z + 0.1], { cut: 0.36, nose: [0.96, 0.8], tail: [0.8, 0.7] }); box([2.74, 1.82, 0.7], [FLAK.arm, y, z - 0.7], { cut: 0.36, paint: 'accent' }); box([2.2, 1.5, 0.7], [FLAK.arm, y, z - 1.7], { cut: 0.3, paint: 'dark' });
      FLAK.hand.forEach(([out, up], i) => {
        const x = FLAK.arm + out;
        move([x, y + up, z - 3], posed((_, slide, s) => { slide[2] = 0.6 * (s.jab[i] ?? 0); }), () => barrel([x, y + up], FLAK.tip, z - 1.9, [[0, 0.38, 'accent'], [0.14, 0.38, 'accent'], [0.16, 0.26, 'metal'], [1, 0.28, 'metal']], 0.2, { seg: 6, deep: 0.4 }), {});
      });
      bl([1.9, 0.3, 0.4], [FLAK.arm, y + 0.8, z + 0.5], { paint: 'lamp' });
    });
  });
}

const SIEGE = { hinge: [0, 5.5, RING + 1.6], rest: 0.12, lift: 0.67, tip: RING - 11.85, coils: 6, kicks: 1.7 };
/** One broad square barrel in collars of light, which lifts as it is made ready, on a low cradle open behind; four legs slide out of its flanks and stand. */
function siegegun(b) {
  const { box, bl, move, pair, rod, drum, vent, load, hose } = b, [, y, z] = SIEGE.hinge, foot = y - 0.6;
  drum([0, 0], [[foot - 1.6, 2.2, 2.2, 'metal'], [foot - 0.9, 2.6, 2.6, 'body'], [foot - 0.6, 2.2, 2.2, 'dark']], { seg: 18, both: false, stand: [0, RING] });
  pair((s) => slab(b, [[z - 3.4, foot - 0.9], [z - 1.4, foot + 1.7], [z + 1.6, foot + 1.7], [z + 3.0, foot - 0.9]], s * 1.8, s * 2.7, { paint: 'patch', ends: ['body', 'body'] })); rod([1.7, y, z], [2.95, y, z], 0.8, { both: true, seg: 12, paint: 'accent' });
  move([5.2, 1.9, 0.85], posed((_, slide, s) => { slide[0] = -2.3 * (1 - ease(s.act, 0, 0.45)); }), () => {
    for (const q of [-0.6, 2.3]) box([3.4, 0.8, 1.2], [5.9, 1.9, q], { cut: 0.18, paint: 'patch' });
    move([7.1, 1.6, 0.85], posed((_, slide, s) => { slide[1] = 1.1 * (1 - ease(s.act, 0.35, 0.65)); }), () => {
      for (const q of [-0.6, 2.3]) { rod([7.1, 0.9, q], [7.1, 2.5, q], 0.42, { both: true, seg: 8, paint: 'metal' }); box([1.7, 0.5, 2.0], [7.1, 0.7, q], { cut: 0.14, paint: 'accent' }); }
    });
  });
  move(SIEGE.hinge, posed((turn, _, s) => { turn[0] = SIEGE.rest + (SIEGE.lift - SIEGE.rest) * ease(s.act, 0.3, 1); }), () => {
    box([3.0, 2.7, 5.4], [0, y, z + 0.4], { both: false, cut: 0.6, tail: [0.8, 0.8] }); vent([1.8, 1.4], [0, y, z + 3.14], { rot: [0, Math.PI, 0], slats: 3, frame: 'metal', both: false }); box([3.3, 0.6, 2.4], [0, y + 1.4, z + 0.6], { both: false, paint: 'accent', cut: 0.2 });
    move([0, y, z - 2], posed((_, slide, s) => { slide[2] = SIEGE.kicks * s.turrets[0].kick; }), () => {
      box([2.0, 2.0, 11.4], [0, y, z - 7.6], { both: false, cut: 0.5 });
      for (const q of [-3.6, -6.4, -9.2, -12.6]) box([2.9, 2.9, 1.1], [0, y, z + q], { both: false, paint: q < -12 ? 'accent' : 'dark', cut: 0.6 });
      [[-4.55, 0.7], [-5.4, 0.7], [-7.35, 0.7], [-8.2, 0.7], [-10.3, 0.9], [-11.45, 0.9]].forEach(([q, l], i) => load(0, i, () => bl([2.3, 0.7, l], [0, y, z + q], { paint: 'vein', both: false }))); // its coils, lit one by one
      box([1.4, 1.4, 0.3], [0, y, SIEGE.tip + 0.15], { both: false, paint: 'vein', cut: 0.2 });
    });
  });
  hose([[1.6, foot - 0.4, z + 2.6], [2.2, foot - 0.7, z + 3.4], [2.0, foot - 1.3, z + 3.8]], 0.14, { paint: 'metal' });
}

const RACK = { hinge: [0, 5.7, RING + 1.2], low: 6.82, apart: [1.64, 1.18], tip: RING - 4.6 };
/** The middle row stands a little wider than the two beside it, as the case does. */
const tubeAt = ([c, r]) => [c * RACK.apart[0] * (r === 1 ? 1 : 0.92), RACK.low + r * RACK.apart[1]];
/** Twelve small rockets in a smooth case that stands up over the stern, open above: from the air the upper four lie side by side in it, and are gone one by one as they fire. */
function rack(b) {
  const { box, bl, hull, move, pair, rod, drum, vent } = b, [, y, z] = RACK.hinge;
  move([0, 3.4, RING], yaws(0), () => {
    drum([0, 0], [[y - 2.4, 2.0, 2.0, 'metal'], [y - 1.8, 2.3, 2.3, 'body'], [y - 1.4, 1.9, 1.9, 'dark']], { seg: 18, both: false, stand: [0, RING] });
    pair((s) => slab(b, [[RING - 0.9, y - 1.7], [z - 0.7, y + 0.7], [z + 0.7, y + 0.7], [RING + 2.2, y - 1.7]], s * 2.2, s * 2.8, { paint: 'patch', ends: ['body', 'body'] })); rod([2.0, y, z], [2.95, y, z], 0.55, { both: true, seg: 12, paint: 'accent' });
    move(RACK.hinge, stoodUp(), () => {
      box([3.6, 0.7, 5.2], [0, y - 0.1, z - 1.4], { both: false, paint: 'dark', cut: 0.14 });
      hull([[z - 4.0, 3.4, 0.9, 1.75], [z - 3.7, 3.7, 0.9, 2.0], [z + 1.2, 3.7, 0.9, 2.0], [z + 1.5, 3.7, 1.7, 2.0], [z + 2.2, 3.2, 1.6, 1.6], [z + 2.5, 2.4, 1.1, 1.1]].map((q) => [...q, 0, y + 2.3]), { section: FOLD, steps: 1, ends: ['soot', 'dark'] });
      bl([5.8, 0.12, 5.0], [0, y + 3.16, z - 1.3], { both: false, paint: 'soot' }); bl([0.26, 0.6, 5.0], [0, y + 3.44, z - 1.3], { both: false, paint: 'metal' }); bl([0.26, 0.6, 5.0], [1.51, y + 3.44, z - 1.3], { paint: 'metal' }); box([0.6, 1.9, 5.6], [3.2, y + 3.05, z - 1.2], { cut: 0.3 }); box([0.72, 3.4, 0.5], [3.42, y + 2.4, z - 2.6], { paint: 'accent', cut: 0.2 });
      for (const c of [-1.5, -0.5, 0.5, 1.5]) for (const h of [y + 1.8, y + 2.8]) { rod([c * 1.05, h, z + 2.4], [c * 1.05, h, z + 2.8], 0.42, { both: false, seg: 8, paint: 'metal' }); rod([c * 1.05, h, z + 2.7], [c * 1.05, h, z + 2.84], 0.27, { both: false, seg: 8, paint: 'soot' }); }
      bl([0.14, 0.3, 2.6], [3.72, y + 2.3, z - 0.4], { paint: 'lamp' });
      for (const at of TUBES) { const [x, h] = tubeAt(at); if (at[1] < 2) rod([x, h, z - 4.3], [x, h, z - 3.9], 0.5, { both: false, seg: 12, paint: 'metal' }); }
      loaded(b, (c, r) => { const [x, h] = tubeAt([c, r]); rod([x, h, z - 4.1], [x, h, RACK.tip], 0.5, { both: false, r1: 0.12, seg: 10, paint: 'accent' }); if (r === 2) { rod([x, h, z + 1.3], [x, h, z - 2.3], 0.56, { both: false, seg: 10, paint: 'body' }); rod([x, h, z - 2.3], [x, h, z - 4.1], 0.56, { both: false, seg: 10, paint: 'accent' }); } });
    });
  });
}

/** Their hulls and the mounts on them, as breakers.js has the Hegemony's. Square at its corners, it is met a little farther out than half its length (8.6): the sphere is as full of it as theirs is. */
export const LANCES = Object.freeze({
  hulls: { light: { draw: body, foot: 3.0, reach: 9.2, swings: 2.6 } },
  mounts: {
    tank: { draw: tank, turns: TANK.foot[2], gun: TANK.gun, muzzles: [[0, TANK.gun[1], TANK.tip]], light: trackerAt(TANK.light, TANK.lightSize) },
    siegegun: { draw: siegegun, gun: SIEGE.hinge, lift: SIEGE.lift, tip: SIEGE.tip, plates: SIEGE.coils },
    rack: { draw: rack, turns: RING, gun: RACK.hinge, plates: TUBES.length, muzzles: TUBES.map((at) => [...tubeAt(at), RACK.tip]) },
    flaktank: { draw: flaktank, abreast: 2, turns: FLAK.gun[2], gun: FLAK.gun, muzzles: FLAK.hand.flatMap(([out, up]) => [1, -1].map((s) => [s * (FLAK.arm + out), FLAK.gun[1] + up, FLAK.tip])) },
  },
});
