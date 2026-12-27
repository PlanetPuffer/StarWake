// The Compact's vehicles, Lances (the attack on your base; vehicleparts.js has their state's dials): sleek and predatory. A
// long low blade of a hull held off the ground between two outrigger blades, swept fins, and weapons of two split rails with
// the charge running between them. Numbers are game units; its belly is about 1 off the ground.
import { TAU } from './groundparts.js';
import { ease, lifts, posed, tracker, trackerAt, yaws } from './vehicleparts.js';

const RIGGER = 4.3; // its outriggers' middle, off its own
/** Their light hull, which any of the mounts below stands on, forward of `back`: the blade, its outriggers, fins and engines. */
function body(b, back = 7) {
  const { bl, vent, row, hull, wing, fin, plate, drum, hose, box, rod } = b, X = RIGGER;
  const h = hull([[-9.6, 0.06, 0.08, 0.12, 0, 1.75], [-7.2, 0.75, 0.4, 0.42, 0, 1.85], [-3, 1.75, 0.8, 0.75, 0, 2.0], [2, 2.15, 1.0, 0.85, 0, 2.1], [back - 1.6, 1.75, 0.9, 0.7, 0, 2.2], [back, 0.9, 0.5, 0.45, 0, 2.35]],
    { section: 'fold', smooth: true, steps: 3, ends: ['dark', 'dark'], cuts: [-8.3], paint: (z, s) => (z < -8.3 ? 'accent' : s > 3.2 ? 'dark' : 'body') });
  plate(h, [-6.8, -4.4], [0, 2.4], { rise: 0.09, lift: 0.09, both: true, slant: 0.5 }); plate(h, [-4.2, -2.6], [0, 2.4], { rise: 0.09, lift: 0.09, both: true, slant: 0.5, paint: 'patch' });
  plate(h, [back - 2.6, back - 1.0], [0, 2.4], { rise: 0.09, both: true, paint: 'patch' });
  bl([0.16, 0.12, 1.5], [0.55, 2.36, -6.4], { paint: 'lamp', rot: [0.12, 0.18, 0] }); // its eyes
  // The outriggers: a blade each side, lit along its under edge, on two swept arms.
  hull([[-8.2, 0.05, 0.12, 0.2, X - 0.5, 1.15], [-5.4, 0.42, 0.55, 0.5, X - 0.1, 1.3], [0.5, 0.58, 0.75, 0.6, X, 1.45], [5.4, 0.42, 0.65, 0.5, X, 1.6], [7.8, 0.08, 0.3, 0.2, X - 0.1, 1.9]], { section: 'fold', smooth: true, steps: 2, both: true, cuts: [-6.4], paint: (z, s) => (z < -6.4 ? 'accent' : s > 3.4 ? 'dark' : 'body'), ends: ['dark', 'dark'] });
  bl([0.3, 0.18, 9.5], [X, 0.84, -0.4], { paint: 'lamp', rot: [-0.02, 0, 0] });
  bl([0.2, 0.3, 3.4], [X + 0.52, 1.62, 1.6], { paint: 'patch' }); row([X + 0.38, 1.38, -4.0], [X + 0.5, 1.44, -1.6], 4, [0.12, 0.2, 0.36], 'dark');
  wing([[1.2, 2.15, -4.6, -1.2, 0.6], [X, 1.55, -5.6, -3.2, 0.36]], { paint: 'body' }); wing([[1.4, 2.25, 2.2, 5.6, 0.62], [X, 1.65, 3.4, 5.9, 0.36]], { paint: 'body' });
  bl([1.6, 0.12, 0.34], [2.9, 2.08, -4.25], { paint: 'accent', rot: [0, -0.3, -0.18] });
  fin([[0, -1.6], [3.0, 1.0], [3.4, 2.4], [2.2, 1.9], [0, 1.6]], 0.24, [X, 2.0, 5.0], 0.32, { paint: 'body', edge: 'accent' });
  fin([[0, -0.9], [1.3, 0.4], [1.4, 1.2], [0, 0.9]], 0.18, [1.4, 2.7, back - 1.8], 0.5, { paint: 'accent' });
  // Its engines: one long slot across the stern, and a throat in each flank.
  vent([1.9, 0.5], [0, 2.4, back + 0.05], { rot: [0, Math.PI, 0], slats: 0, deep: 0.5, frame: 'metal' });
  drum([X - 1.6, 2.0], [[back - 0.3, 0.5, 0.4, 'soot'], [back - 1.0, 0.44, 0.34, 'fire', 0.5], [back - 1.0, 0.001, 0.001, 'fire', 0.9]], { seg: 10, both: true });
  drum([X - 1.6, 2.0], [[back - 4.4, 0.3, 0.24, 'dark'], [back - 3.6, 0.62, 0.5, 'patch'], [back - 0.8, 0.66, 0.54, 'metal'], [back - 0.3, 0.56, 0.46, 'metal'], [back - 0.3, 0.5, 0.4, 'soot']], { seg: 10, both: true });
  vent([0.9, 0.34], [X - 1.6, 2.5, back - 2.4], { rot: [Math.PI / 2, 0, 0], slats: 4, deep: 0.16 });
  // What its deck carries: a scoop each side, a spine of vents, a fuel cell strapped behind each arm.
  box([0.9, 0.62, 2.2], [1.45, 2.78, -1.4], { nose: [0.9, 0.5], tail: [0.7, 0.3], cut: 0.14 }); vent([0.62, 0.3], [1.45, 2.82, -2.44], { slats: 2, deep: 0.12 });
  bl([0.5, 0.34, 2.6], [0, 2.62, -4.3], { both: false, cut: 0.1 }); row([0, 2.82, -5.2], [0, 2.82, -3.4], 4, [0.3, 0.1, 0.24], 'lamp', { both: false });
  rod([3.2, 2.2, -0.6], [3.2, 2.2, 1.8], 0.42, { both: true, seg: 8, paint: 'patch' }); rod([3.2, 2.2, 0.2], [3.2, 2.2, 0.6], 0.46, { both: true, seg: 8, paint: 'accent' }); bl([3.0, 0.24, 0.5], [2.9, 1.95, 0.6]);
  hose([[1.9, 2.55, -1.6], [2.5, 2.3, -0.4], [2.5, 2.2, 1.0], [2.7, 2.1, 2.2]], 0.1, { paint: 'metal' });
}

/** A rail along z at x from its tip `m` to `z`, `w` wide and `h` high, its tip drawn out to a hooked point. */
const rail = ({ hull }, x, y, m, z, w, h) => hull([[m, 0.05, 0.1, 0.16, x + w * 0.5, y], [m + 1.5, w * 0.42, h * 0.5, h * 0.42, x + w * 0.2, y], [m + 3, w * 0.5, h * 0.5, h * 0.5, x, y], [z, w * 0.55, h * 0.6, h * 0.55, x, y]],
  { section: 'fold', both: true, cuts: [m + 2.2], paint: (q) => (q < m + 2.2 ? 'accent' : 'body'), ends: ['metal', 'dark'] });

const TANK = { foot: [0, 3.4, 1.4], gun: [0, 4.1, -1.6], tip: -13.2, light: [0, 5.5, 2.2], lightSize: 1.25 };
function tank(b) {
  const { hull, bl, box, move, plate, fin, drum, vent, row, barrel, detail } = b, y = 4.0;
  drum([0, 0], [[2.9, 2.0, 2.0, 'dark'], [3.42, 1.9, 1.9, 'metal'], [3.46, 1.7, 1.7, 'lamp'], [3.52, 1.7, 1.7, 'lamp'], [3.52, 0.001, 0.001, 'soot']], { seg: 18, both: false, stand: [0, 1.4] });
  move(TANK.foot, yaws(0), () => {
    const h = hull([[-3.6, 0.9, 0.25, 0.35, 0, y], [-1.2, 2.6, 1.05, 0.5, 0, y], [2.6, 3.5, 1.35, 0.5, 0, y + 0.05], [5.0, 2.4, 0.85, 0.35, 0, y + 0.2], [6.2, 0.8, 0.3, 0.15, 0, y + 0.4]], { section: 'fold', smooth: true, steps: 3, ends: ['dark', 'dark'] });
    plate(h, [-0.9, 1.2], [0.7, 2.6], { rise: 0.1, both: true, slant: 0.4, paint: 'patch' }); plate(h, [1.4, 3.3], [0.7, 2.6], { rise: 0.1, both: true, slant: 0.4 }); plate(h, [3.5, 4.4], [-3, 3], { rise: 0.08, paint: 'accent' });
    fin([[0, -1.8], [1.2, -0.4], [3.2, 1.8], [3.1, 3.1], [0, 1.4]], 0.28, [2.8, y + 0.35, 4.2], 0.62, { paint: 'body', edge: 'accent' });
    // The split gun, its two rails drawing apart as the charge between them grows.
    move(TANK.gun, lifts(0, 1.3), () => {
      box([2.2, 1.15, 2.6], [0, y + 0.1, -2.6], { both: false, cut: 0.2, nose: [0.8, 0.7], paint: 'patch' });
      move([0.5, y + 0.1, -3], posed((turn, slide, s) => { turn[1] = -0.035 * s.charge; slide[0] = 0.1 * s.charge; }), () => rail(b, 0.84, y + 0.06, TANK.tip, -2.4, 0.46, 0.8));
      bl([0.62, 0.5, 8.6], [0, y + 0.24, -7.4], { both: false, paint: 'vein', top: [0.5, 1] });
      for (const q of [-5.2, -7.4, -9.4]) { box([2.5, 1.15, 0.7], [0, y + 0.1, q], { both: false, paint: 'dark', cut: 0.2 }); bl([0.9, 0.16, 0.44], [0, y + 0.73, q], { both: false, paint: 'accent' }); }
      detail(() => { for (const q of [-4.2, -6.3, -8.4]) bl([0.2, 0.5, 0.5], [1.06, y + 0.12, q], { paint: 'heat' }); });
    });
    // A needle gun under each shoulder, and the gun that follows ships on its back.
    box([0.7, 0.7, 2.4], [2.45, y - 0.1, -0.7], { cut: 0.14, nose: [0.7, 0.7], paint: 'patch' }); barrel([2.45, y - 0.1], -4.4, -1.8, [[0, 0.17, 'accent'], [0.16, 0.17, 'accent'], [0.18, 0.11, 'metal'], [1, 0.16, 'metal']], 0.07, { seg: 7, deep: 0.3 });
    tracker(b, TANK.light, TANK.lightSize, [0.6, 0.6]);
    for (const [x, up] of [[1.0, 1.24], [1.7, 1.1]]) { bl([0.52, 0.16, 0.9], [x, y + up, 2.1]); bl([0.26, 0.1, 0.5], [x, y + up + 0.1, 2.1], { paint: 'lamp' }); }
    vent([2.2, 0.42], [0, y + 0.5, 5.86], { rot: [-0.1, Math.PI, 0], slats: 0, frame: 'metal' });
    row([0.5, y + 0.45, -2.9], [0.9, y + 0.42, -2.6], 1, [0.3, 0.12, 0.3], 'lamp');
  });
}

const SIEGE = { hinge: [0, 4.0, 4.6], lift: 0.62, out: 6.2, tip: -10.6, coils: 8 };
function siegegun(b) {
  const { bl, box, move, rod, load, hull, vent, wing, hose, detail, drum, fin, row } = b, [, y, z] = SIEGE.hinge;
  box([0.6, 2.0, 2.6], [1.35, 3.4, 4.6], { cut: 0.2, nose: [0.9, 0.5] }); rod([1.6, y, z], [1.98, y, z], 0.62, { both: true, seg: 10, paint: 'accent' }); vent([1.0, 0.4], [1.66, 3.0, 4.5], { rot: [0, -Math.PI / 2, 0], slats: 2 });
  // Four sickles, swung down off the outriggers into the ground.
  for (const [q, f] of [[-3.8, -1], [4.0, 1]]) move([4.7, 2.0, q], posed((turn, _, s) => { turn[2] = 2.0 * (1 - ease(s.act, 0, 0.4)); }), () => {
    rod([4.7, 2.0, q - 0.7], [4.7, 2.0, q + 0.7], 0.42, { both: true, seg: 8, paint: 'metal' });
    wing([[4.6, 2.1, q - 0.6, q + 0.6, 0.55], [6.4, 2.9, q - 0.5 + f * 0.5, q + 0.6 + f * 0.5, 0.5], [7.7, 1.6, q - 0.2 + f, q + 0.65 + f, 0.36], [8.2, -0.7, q + 0.2 + f * 1.4, q + 0.35 + f * 1.4, 0.14]], { paint: (i) => (i > 1 ? 'accent' : 'body') });
  });
  // The lance: two rails and their coils along the hull, then up, and out to half as long again.
  const coil = (i, q, r) => {
    const ring = (half, inside, out, paint) => drum([0, y], [[q - half, inside, inside, paint], [q - half, out, out, paint], [q + half, out, out, paint], [q + half, inside, inside, paint]], { seg: 12, both: false });
    load(0, i, () => ring(0.17, r - 0.05, r + 0.13, 'vein'));
    detail(() => ring(0.42, r - 0.3, r + 0.02, 'dark'));
  };
  move(SIEGE.hinge, posed((turn, _, s) => { turn[0] = SIEGE.lift * ease(s.act, 0.36, 0.75); }), () => {
    box([2.1, 1.7, 3.2], [0, y, z + 0.5], { both: false, cut: 0.26, tail: [0.6, 0.6], nose: [0.9, 0.8] }); bl([1.3, 0.2, 1.8], [0, y + 0.78, z + 0.3], { both: false, paint: 'accent' });
    hull([[-5.4, 0.34, 0.5, 0.5, 0.72, y], [2.8, 0.44, 0.7, 0.62, 0.68, y], [4.2, 0.4, 0.6, 0.6, 0.6, y]], { section: 'fold', both: true });
    for (let i = 0; i < 4; i++) coil(i, 2.1 - i * 2.1, 1.12);
    move([0, y, -2], posed((_, slide, s) => { slide[2] = 1.7 * s.turrets[0].kick - SIEGE.out * ease(s.act, 0.68, 1); }), () => {
      box([0.96, 0.62, 6.0], [0, y, 0.6], { both: false, paint: 'metal', cut: 0.1 });
      move([0.4, y, -6], posed((turn, _, s) => { turn[1] = -0.07 * ease(s.act, 0.85, 1); }), () => rail(b, 0.42, y, SIEGE.tip, -1.6, 0.44, 0.76));
      bl([0.34, 0.24, 7.4], [0, y, -5.4], { both: false, paint: 'vein' });
      for (let i = 0; i < 4; i++) coil(4 + i, -2.6 - i * 1.65, 0.86);
      fin([[0, 0], [0.9, 1.2], [0.9, 1.8], [0, 1.4]], 0.14, [0.8, y + 0.2, -3.2], 0.9, { paint: 'accent' }); // two small swept vanes on the runner
    });
  });
  hose([[1.2, 2.9, 6.2], [1.7, 3.3, 6.4], [1.1, 3.9, 5.8]], 0.12, { paint: 'metal' });
  row([0.9, 2.95, -0.2], [0.9, 3.0, 1.4], 3, [0.3, 0.12, 0.3], 'lamp');
}

const FLAK = { gun: [0, 5.1, 1.6], lean: 0.34, barrels: 5 };
/** Barrel `i` of a wing of five, spread like a hand: where it leaves the wing (`x, y`), its breech `back`, and how far out and down it runs a unit. */
const finger = (i) => { const t = i / (FLAK.barrels - 1), u = 0.6 + t * 3.4; return { x: 1.7 + u * Math.cos(FLAK.lean), y: 5.25 + u * Math.sin(FLAK.lean), back: -0.5 + t * 1.7, out: 0.06 * i, up: 0.025 * i }; };
function flaktank(b) {
  const { bl, box, move, rod, drum, barrel, hull, plate, row, sheet, stick, turned } = b, y = 5.0, [, , Z] = FLAK.gun, lean = { both: true, rot: [0, 0, FLAK.lean], pivot: [1.7, y + 0.25, 0] };
  drum([0, 0], [[2.8, 2.9, 2.9, 'dark'], [3.2, 2.8, 2.8, 'metal'], [3.22, 1.6, 1.6, 'soot'], [3.22, 0.001, 0.001, 'soot']], { seg: 20, both: false, stand: [0, Z] });
  move([0, 3.2, Z], yaws(0), () => {
    // Its shells stand in a wheel round the foot of the turret, and turn into the guns.
    move([0, 3.2, Z], posed((turn, _, s) => { turn[1] = (TAU / 16) * (s.feed % 1); }), () => { for (let i = 0; i < 16; i++) { const a = ((i + 0.5) / 16) * TAU, [x, z] = [Math.sin(a) * 2.35, Z + Math.cos(a) * 2.35]; stick([x, 3.2, z], [x, 3.95, z], 0.21, 'accent'); stick([x, 3.95, z], [x, 4.48, z], 0.21, 'lamp', 0.07); } }, {});
    drum([0, 0], [[4.42, 1.8, 1.8, 'dark'], [4.42, 2.75, 2.75, 'body'], [4.62, 2.65, 2.65, 'body'], [4.62, 1.5, 1.5, 'dark']], { seg: 20, both: false, stand: [0, Z] });
    rod([0, 3.2, Z], [0, 4.6, Z], 1.55, { seg: 12, paint: 'dark' });
    const h = hull([[-1.6, 0.5, 0.3, 0.4, 0, y], [0, 1.5, 0.8, 0.5, 0, y], [3.2, 1.7, 0.95, 0.5, 0, y], [5.0, 0.7, 0.4, 0.3, 0, y + 0.2]], { section: 'fold', smooth: true, steps: 3, ends: ['dark', 'dark'] });
    plate(h, [0.1, 1.6], [0.6, 2.6], { rise: 0.09, both: true, paint: 'patch' }); plate(h, [3.3, 4.0], [-3, 3], { rise: 0.07, paint: 'accent' });
    // Two wings of barrels.
    move(FLAK.gun, lifts(0), () => {
      rod([1.0, y + 0.1, Z], [2.2, y + 0.35, Z], 0.5, { both: true, seg: 8, paint: 'metal' });
      sheet([[1.7, -0.6], [6.0, 1.2], [6.2, 2.4], [4.6, 3.0], [1.7, 3.2]], y + 0.25, 0.75, { ...lean, paint: 'body', edge: 'dark' });
      sheet([[2.3, 0.6], [5.2, 1.7], [5.3, 2.3], [4.2, 2.6], [2.3, 2.7]], y + 0.72, 0.24, { ...lean, paint: 'patch', edge: 'accent' });
      for (let i = 0; i < FLAK.barrels; i++) {
        const f = finger(i);
        move([f.x, f.y, f.back + 0.8], posed((_, slide, s) => { slide[2] = 0.7 * (s.jab[i] ?? 0); }), () => turned(([px, py, pz]) => { const d = pz - f.back; return [px - Math.sign(px) * d * f.out, py - d * f.up, pz]; }, () => {
          barrel([f.x, f.y], f.back - 5.4, f.back + 0.6, [[0, 0.3, 'accent'], [0.12, 0.3, 'accent'], [0.14, 0.18, 'heat'], [0.34, 0.18, 'metal'], [0.66, 0.2, 'metal'], [0.68, 0.32, 'dark'], [1, 0.34, 'dark']], 0.15, { seg: 8, deep: 0.5, both: true });
        }), {});
      }
      bl([3.4, 0.14, 0.2], [3.6, y + 1.18, 2.9], { paint: 'lamp', rot: [0, 0, FLAK.lean] });
    });
    // The sail that feels for ships.
    rod([0, y + 0.6, 4.0], [0, y + 1.3, 4.0], 0.3, { seg: 8, paint: 'dark' });
    move([0, y + 1.2, 4.0], posed((turn, _, s) => { turn[1] = Math.sin(s.time * 0.9) * 1.1; }), () => {
      const line = [[-2.0, 2.5], [-1.1, 0.7], [-0.45, 0], [0.45, 0], [1.1, 0.7], [2.0, 2.5], [1.1, 1.75], [0, 1.45], [-1.1, 1.75]];
      sheet(line.map(([x, q]) => [x, 4.0 - q]), y + 1.2, 0.26, { rot: [Math.PI / 2, 0, 0], pivot: [0, y + 1.2, 4.0], paint: 'body', edge: 'accent' });
      row([0.4, y + 1.95, 3.84], [1.45, y + 3.0, 3.84], 4, [0.2, 0.2, 0.1], 'lamp');
    });
  });
}

/** Their hulls and the mounts on them, as breakers.js has the Hegemony's. */
export const LANCES = Object.freeze({
  hulls: { light: { draw: body, foot: 3.0, reach: 8.6 } },
  mounts: {
    tank: { draw: tank, turns: TANK.foot[2], gun: TANK.gun, muzzles: [[0, TANK.gun[1], TANK.tip]], light: trackerAt(TANK.light, TANK.lightSize) },
    siegegun: { back: 7.6, draw: siegegun, gun: SIEGE.hinge, lift: SIEGE.lift, tip: SIEGE.tip - SIEGE.out, plates: SIEGE.coils },
    flaktank: { draw: flaktank, abreast: 2, turns: FLAK.gun[2], gun: FLAK.gun, muzzles: Array.from({ length: FLAK.barrels }, (_, i) => finger(i)).flatMap((f) => [1, -1].map((s) => [s * (f.x + 5.4 * f.out), f.y + 5.4 * f.up, f.back - 5.4])) },
  },
});
