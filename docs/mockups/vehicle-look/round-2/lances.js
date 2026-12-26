// E, Lances: sleek and predatory. A long low blade of a hull held off the ground between two outrigger blades, swept fins,
// and weapons of two split rails with the charge running between them.
import { TAU, bench, ease } from './fittings.js';
import { tracker } from './breakers.js';

/** The hull all three have, forward of `back`: the blade, its outriggers, fins and engines. Its belly is about 1 off the ground. */
function hullE(b, { back = 7 } = {}) {
  const { c, shell, bl, vent, row, hull, wing, fin, plate, drum, hose, detail, box, rod } = b;
  const h = c ? shell([[-9.6, 0.06, 0.08, 0.12, 0, 1.75], [-7.2, 0.75, 0.4, 0.42, 0, 1.85], [-3, 1.75, 0.8, 0.75, 0, 2.0], [2, 2.15, 1.0, 0.85, 0, 2.1], [back - 1.6, 1.75, 0.9, 0.7, 0, 2.2], [back, 0.9, 0.5, 0.45, 0, 2.35]], { steps: 3, cuts: [-8.3], paint: (z, s) => (z < -8.3 ? 'accent' : s > 3.2 ? 'dark' : 'body') })
    : shell([[-9.4, 0.15, 0.1, 0.2, 0, 1.7], [-6.4, 1.2, 0.5, 0.55, 0, 1.85], [-2.4, 2.0, 0.95, 0.85, 0, 2.05], [back - 2, 2.2, 1.05, 0.85, 0, 2.15], [back, 1.5, 0.75, 0.5, 0, 2.3]], { cuts: [-8.2], paint: (z, s) => (z < -8.2 ? 'accent' : s > 4 ? 'dark' : 'body') });
  plate(h, [-6.8, -4.4], [0, 2.4], { rise: 0.09, lift: c ? 0.09 : 0.2, both: true, slant: 0.5 }); plate(h, [-4.2, -2.6], [0, 2.4], { rise: 0.09, lift: c ? 0.09 : 0.2, both: true, slant: 0.5, paint: 'patch' });
  plate(h, [back - 2.6, back - 1.0], [0, 2.4], { rise: 0.09, both: true, paint: 'patch' });
  bl([0.16, 0.12, 1.5], [0.55, c ? 2.36 : 2.45, -6.4], { paint: 'lamp', rot: [0.12, 0.18, 0] }); // its eyes
  // The outriggers: a blade each side, lit along its under edge, on two swept arms.
  const X = 4.3;
  hull(c ? [[-8.2, 0.05, 0.12, 0.2, X - 0.5, 1.15], [-5.4, 0.42, 0.55, 0.5, X - 0.1, 1.3], [0.5, 0.58, 0.75, 0.6, X, 1.45], [5.4, 0.42, 0.65, 0.5, X, 1.6], [7.8, 0.08, 0.3, 0.2, X - 0.1, 1.9]] : [[-8.0, 0.12, 0.12, 0.25, X - 0.4, 1.15], [-5.6, 0.55, 0.6, 0.55, X - 0.05, 1.3], [5.2, 0.62, 0.8, 0.6, X, 1.5], [7.4, 0.3, 0.45, 0.25, X, 1.8]], { section: c ? 'fold' : 'facet', smooth: c, steps: 2, both: true, cuts: [-6.4], paint: (z, s) => (z < -6.4 ? 'accent' : s > 3.4 ? 'dark' : 'body'), ends: ['dark', 'dark'] });
  bl([0.3, 0.18, 9.5], [X, 0.84, -0.4], { paint: 'lamp', rot: [-0.02, 0, 0] });
  bl([0.2, 0.3, 3.4], [X + (c ? 0.52 : 0.55), 1.62, 1.6], { paint: 'patch' }); row([X + (c ? 0.38 : 0.46), 1.38, -4.0], [X + (c ? 0.5 : 0.52), 1.44, -1.6], 4, [0.12, 0.2, 0.36], 'dark');
  wing([[1.2, 2.15, -4.6, -1.2, 0.6], [X, 1.55, -5.6, -3.2, 0.36]], { paint: 'body' }); wing([[1.4, 2.25, 2.2, 5.6, 0.62], [X, 1.65, 3.4, 5.9, 0.36]], { paint: c ? 'body' : 'patch' });
  bl([1.6, 0.12, 0.34], [2.9, 2.08, -4.25], { paint: 'accent', rot: [0, -0.3, -0.18] });
  fin([[0, -1.6], [3.0, 1.0], [3.4, 2.4], [2.2, 1.9], [0, 1.6]], 0.24, [X, 2.0, 5.0], 0.32, { paint: 'body', edge: 'accent' });
  fin([[0, -0.9], [1.3, 0.4], [1.4, 1.2], [0, 0.9]], 0.18, [1.4, 2.7, back - 1.8], 0.5, { paint: 'accent' });
  // Its engines: one long slot across the stern, and a throat in each flank.
  vent([1.9, 0.5], [0, 2.4, back + 0.05], { rot: [0, Math.PI, 0], slats: 0, deep: 0.5, frame: 'metal' });
  drum([X - 1.6, 2.0], [[back - 1.0, 0.001, 0.001, 'fire', 0.9], [back - 1.0, 0.44, 0.34, 'fire', 0.5], [back - 0.3, 0.5, 0.4, 'soot']].reverse(), { seg: 10, both: true });
  drum([X - 1.6, 2.0], [[back - 4.4, 0.3, 0.24, 'dark'], [back - 3.6, 0.62, 0.5, 'patch'], [back - 0.8, 0.66, 0.54, 'metal'], [back - 0.3, 0.56, 0.46, 'metal'], [back - 0.3, 0.5, 0.4, 'soot']], { seg: 10, both: true });
  vent([0.9, 0.34], [X - 1.6, 2.5, back - 2.4], { rot: [Math.PI / 2, 0, 0], slats: 4, deep: 0.16 });
  // What its deck carries: a scoop each side, a spine of vents, a fuel cell strapped behind each arm.
  box([0.9, 0.62, 2.2], [1.45, 2.78, -1.4], { nose: [0.9, 0.5], tail: [0.7, 0.3], cut: 0.14, paint: c ? 'body' : 'patch' }); vent([0.62, 0.3], [1.45, 2.82, -2.44], { slats: 2, deep: 0.12 });
  bl([0.5, 0.34, 2.6], [0, c ? 2.62 : 2.78, -4.3], { both: false, paint: 'dark', cut: 0.1 }); row([0, c ? 2.82 : 2.98, -5.2], [0, c ? 2.82 : 2.98, -3.4], 4, [0.3, 0.1, 0.24], 'lamp', { both: false });
  rod([3.2, 2.2, -0.6], [3.2, 2.2, 1.8], 0.42, { both: true, seg: 8, paint: 'patch' }); rod([3.2, 2.2, 0.2], [3.2, 2.2, 0.6], 0.46, { both: true, seg: 8, paint: 'accent' }); bl([3.0, 0.24, 0.5], [2.9, 1.95, 0.6], { paint: 'dark' });
  detail(() => hose([[1.9, 2.55, -1.6], [2.5, 2.3, -0.4], [2.5, 2.2, 1.0], [2.7, 2.1, 2.2]], 0.1, { paint: 'metal' }));
}

/** A rail along z at x from its tip `m` to `z`, `w` wide and `h` high, its tip drawn out to a hooked point. */
export function rail(b, x, y, m, z, w, h, o = {}) {
  const { c, hull } = b;
  hull([[m, 0.05, 0.1, 0.16, x + w * 0.5, y], [m + 1.5, w * 0.42, h * 0.5, h * 0.42, x + w * 0.2, y], [m + 3, w * 0.5, h * 0.5, h * 0.5, x, y], [z, w * 0.55, h * 0.6, h * 0.55, x, y]], { section: c ? 'fold' : 'block', both: true, cuts: [m + 2.2], paint: (q) => (q < m + 2.2 ? 'accent' : 'body'), ends: ['metal', 'dark'], ...o });
}

function tank(b) {
  const { c, shell, bl, box, move, plate, fin, drum, vent, row, barrel, rod, detail, hull } = b, y = 4.0;
  hullE(b);
  drum([0, 0], [[2.9, 2.0, 2.0, 'dark'], [3.42, 1.9, 1.9, 'metal'], [3.46, 1.7, 1.7, 'lamp'], [3.52, 1.7, 1.7, 'lamp'], [3.52, 0.001, 0.001, 'soot']], { seg: 18, both: false, stand: [0, 1.4] });
  move([0, 3.4, 1.4], (s) => ({ turn: [0, s.turrets[0].yaw, 0] }), () => {
    const h = shell(c ? [[-3.6, 0.9, 0.25, 0.35, 0, y], [-1.2, 2.6, 1.05, 0.5, 0, y], [2.6, 3.5, 1.35, 0.5, 0, y + 0.05], [5.0, 2.4, 0.85, 0.35, 0, y + 0.2], [6.2, 0.8, 0.3, 0.15, 0, y + 0.4]] : [[-3.4, 1.2, 0.35, 0.4, 0, y], [-1.0, 2.8, 1.1, 0.5, 0, y], [3.6, 3.6, 1.4, 0.5, 0, y + 0.05], [6.0, 2.3, 0.7, 0.3, 0, y + 0.25]], { steps: 3 });
    plate(h, [-0.9, 1.2], [0.7, 2.6], { rise: 0.1, both: true, slant: 0.4, paint: 'patch' }); plate(h, [1.4, 3.3], [0.7, 2.6], { rise: 0.1, both: true, slant: 0.4 }); plate(h, [3.5, 4.4], [-3, 3], { rise: 0.08, paint: 'accent' });
    fin([[0, -1.8], [1.2, -0.4], [3.2, 1.8], [3.1, 3.1], [0, 1.4]], 0.28, [2.8, y + 0.35, 4.2], 0.62, { paint: 'body', edge: 'accent' });
    // The split gun, its two rails drawing apart as the charge between them grows.
    move([0, y + 0.1, -1.6], (s) => ({ turn: [s.turrets[0].pitch, 0, 0], slide: [0, 0, 1.3 * s.kick] }), () => {
      box([2.2, 1.15, 2.6], [0, y + 0.1, -2.6], { both: false, cut: 0.2, nose: [0.8, 0.7], paint: c ? 'patch' : 'dark' });
      move([0.5, y + 0.1, -3], (s) => ({ turn: [0, -0.035 * (s.charge ?? 0), 0], slide: [0.1 * (s.charge ?? 0), 0, 0] }), () => rail(b, 0.84, y + 0.06, -13.2, -2.4, 0.46, 0.8));
      bl([0.62, 0.5, 8.6], [0, y + 0.24, -7.4], { both: false, paint: 'vein', top: [0.5, 1] });
      for (const q of [-5.2, -7.4, -9.4]) { box([2.5, 1.15, 0.7], [0, y + 0.1, q], { both: false, paint: 'dark', cut: 0.2 }); bl([0.9, 0.16, 0.44], [0, y + 0.73, q], { both: false, paint: 'accent' }); }
      detail(() => { for (const q of [-4.2, -6.3, -8.4]) bl([0.2, 0.5, 0.5], [1.06, y + 0.12, q], { paint: 'heat' }); });
    });
    // A needle gun under each shoulder, and the gun that follows ships on its back.
    for (const x of [2.45]) { box([0.7, 0.7, 2.4], [x, y - 0.1, -0.7], { cut: 0.14, nose: [0.7, 0.7], paint: 'patch' }); barrel([x, y - 0.1], -4.4, -1.8, [[0, 0.17, 'accent'], [0.16, 0.17, 'accent'], [0.18, 0.11, 'metal'], [1, 0.16, 'metal']], 0.07, { seg: 7, deep: 0.3 }); }
    tracker(b, [0, y + 1.5, 2.2], 1, 1.25);
    for (const x of [1.0, 1.7]) for (const z of [3.05]) { bl([0.52, 0.16, 0.9], [x, y + (x > 1.2 ? 1.1 : 1.24), z - 0.95], { paint: 'dark' }); bl([0.26, 0.1, 0.5], [x, y + (x > 1.2 ? 1.2 : 1.34), z - 0.95], { paint: 'lamp' }); }
    vent([2.2, 0.42], [0, y + 0.5, c ? 5.86 : 6.03], { rot: [-0.1, Math.PI, 0], slats: 0, frame: 'metal' });
    row([0.5, y + 0.45, -2.9], [0.9, y + 0.42, -2.6], 1, [0.3, 0.12, 0.3], 'lamp');
  });
}

function siege(b) {
  const { c, bl, box, move, rod, load, hull, vent, wing, hose, detail, drum, row } = b, H = [0, 4.0, 4.6], y = H[1], z = H[2];
  hullE(b, { back: 7.6 });
  for (const s of [1]) { box([0.6, 2.0, 2.6], [1.35, 3.4, 4.6], { cut: 0.2, nose: [0.9, 0.5], paint: c ? 'body' : 'patch' }); rod([1.6, y, z], [1.98, y, z], 0.62, { both: true, seg: 10, paint: 'accent' }); vent([1.0, 0.4], [1.66, 3.0, 4.5], { rot: [0, -Math.PI / 2, 0], slats: 2 }); }
  // Four sickles, swung down off the outriggers into the ground.
  for (const [z0, f] of [[-3.8, -1], [4.0, 1]]) move([4.7, 2.0, z0], (s) => ({ turn: [0, 0, 2.0 * (1 - ease(s.act, 0, 0.4))] }), () => {
    rod([4.7, 2.0, z0 - 0.7], [4.7, 2.0, z0 + 0.7], 0.42, { both: true, seg: 8, paint: 'metal' });
    wing([[4.6, 2.1, z0 - 0.6, z0 + 0.6, 0.55], [6.4, 2.9, z0 - 0.5 + f * 0.5, z0 + 0.6 + f * 0.5, 0.5], [7.7, 1.6, z0 - 0.2 + f, z0 + 0.65 + f, 0.36], [8.2, -0.7, z0 + 0.2 + f * 1.4, z0 + 0.35 + f * 1.4, 0.14]], { paint: (i) => (i > 1 ? 'accent' : c ? 'body' : 'patch') });
  });
  // The lance: two rails and their coils along the hull, then up, and out to half as long again.
  const lit = (i, q, r) => { const ring = c ? 'round' : 'square', o = { ring, seg: 12, both: false }; load(0, i, () => drum([0, y], [[q - 0.17, r - 0.05, r - 0.05, 'vein'], [q - 0.17, r + 0.13, r + 0.13, 'vein'], [q + 0.17, r + 0.13, r + 0.13, 'vein'], [q + 0.17, r - 0.05, r - 0.05, 'vein']], o)); if (b.fine) drum([0, y], [[q - 0.42, r - 0.3, r - 0.3, 'dark'], [q - 0.42, r + 0.02, r + 0.02, 'dark'], [q + 0.42, r + 0.02, r + 0.02, 'dark'], [q + 0.42, r - 0.3, r - 0.3, 'dark']], o); };
  move(H, (s) => ({ turn: [0.62 * ease(s.act, 0.36, 0.75), 0, 0] }), () => {
    box([2.1, 1.7, 3.2], [0, y, z + 0.5], { both: false, cut: 0.26, tail: [0.6, 0.6], nose: [0.9, 0.8] }); bl([1.3, 0.2, 1.8], [0, y + 0.78, z + 0.3], { both: false, paint: 'accent' });
    hull([[-5.4, 0.34, 0.5, 0.5, 0.72, y], [2.8, 0.44, 0.7, 0.62, 0.68, y], [4.2, 0.4, 0.6, 0.6, 0.6, y]], { section: c ? 'fold' : 'block', both: true });
    for (let i = 0; i < 4; i++) lit(i, 2.1 - i * 2.1, 1.12);
    move([0, y, -2], (s) => ({ slide: [0, 0, 1.7 * s.kick - 6.2 * ease(s.act, 0.68, 1)] }), () => {
      box([0.96, 0.62, 6.0], [0, y, 0.6], { both: false, paint: 'metal', cut: 0.1 });
      move([0.4, y, -6], (s) => ({ turn: [0, -0.07 * ease(s.act, 0.85, 1), 0] }), () => rail(b, 0.42, y, -10.6, -1.6, 0.44, 0.76));
      bl([0.34, 0.24, 7.4], [0, y, -5.4], { both: false, paint: 'vein' });
      for (let i = 0; i < 4; i++) lit(4 + i, -2.6 - i * 1.65, 0.86);
      fin3(b, y);
    });
  });
  detail(() => hose([[1.2, 2.9, 6.2], [1.7, 3.3, 6.4], [1.1, 3.9, 5.8]], 0.12, { paint: 'metal' }));
  row([0.9, c ? 2.95 : 3.08, -0.2], [0.9, c ? 3.0 : 3.16, 1.4], 3, [0.3, 0.12, 0.3], 'lamp');
}
/** Two small swept vanes on the runner. */
const fin3 = (b, y) => b.fin([[0, 0], [0.9, 1.2], [0.9, 1.8], [0, 1.4]], 0.14, [0.8, y + 0.2, -3.2], 0.9, { paint: 'accent' });

function flak(b) {
  const { c, bl, box, move, rod, drum, barrel, shell, fin, plate, vent, row, hull, sheet, detail } = b, y = 5.0, Z = 1.6;
  hullE(b);
  drum([0, 0], [[2.8, 2.9, 2.9, 'dark'], [3.2, 2.8, 2.8, 'metal'], [3.22, 1.6, 1.6, 'soot'], [3.22, 0.001, 0.001, 'soot']], { seg: 20, both: false, stand: [0, Z] });
  move([0, 3.2, Z], (s) => ({ turn: [0, s.turrets[0].yaw, 0] }), () => {
    // Its shells stand in a wheel round the foot of the turret, and turn into the guns.
    move([0, 3.2, Z], (s) => ({ turn: [0, (TAU / 16) * ((s.feed ?? 0) % 1), 0] }), () => { for (let i = 0; i < 16; i++) { const a = ((i + 0.5) / 16) * TAU, p = [Math.sin(a) * 2.35, Z + Math.cos(a) * 2.35]; b.stick([p[0], 3.2, p[1]], [p[0], 3.95, p[1]], 0.21, 'accent'); b.stick([p[0], 3.95, p[1]], [p[0], 4.48, p[1]], 0.21, 'lamp', 0.07); } }, {});
    drum([0, 0], [[4.42, 1.8, 1.8, 'dark'], [4.42, 2.75, 2.75, 'body'], [4.62, 2.65, 2.65, 'body'], [4.62, 1.5, 1.5, 'dark']], { seg: 20, both: false, stand: [0, Z] });
    rod([0, 3.2, Z], [0, 4.6, Z], 1.55, { seg: 12, paint: 'dark' });
    const h = shell([[-1.6, 0.5, 0.3, 0.4, 0, y], [0, 1.5, 0.8, 0.5, 0, y], [3.2, 1.7, 0.95, 0.5, 0, y], [5.0, 0.7, 0.4, 0.3, 0, y + 0.2]], { steps: 3 });
    plate(h, [0.1, 1.6], [0.6, 2.6], { rise: 0.09, both: true, paint: 'patch' }); plate(h, [3.3, 4.0], [-3, 3], { rise: 0.07, paint: 'accent' });
    // Two wings of barrels, spread like a hand.
    move([0, y + 0.1, Z], (s) => ({ turn: [s.turrets[0].pitch, 0, 0] }), () => {
      rod([1.0, y + 0.1, Z], [2.2, y + 0.35, Z], 0.5, { both: true, seg: 8, paint: 'metal' });
      sheet([[1.7, -0.6], [6.0, 1.2], [6.2, 2.4], [4.6, 3.0], [1.7, 3.2]], y + 0.25, 0.75, { both: true, rot: [0, 0, 0.34], pivot: [1.7, y + 0.25, 0], paint: c ? 'body' : 'body', edge: 'dark' });
      sheet([[2.3, 0.6], [5.2, 1.7], [5.3, 2.3], [4.2, 2.6], [2.3, 2.7]], y + 0.72, 0.24, { both: true, rot: [0, 0, 0.34], pivot: [1.7, y + 0.25, 0], paint: 'patch', edge: 'accent' });
      for (let i = 0; i < 5; i++) {
        const t = i / 4, u = 2.3 + t * 3.4, x = 1.7 + (u - 1.7) * Math.cos(0.34), yy = y + 0.25 + (u - 1.7) * Math.sin(0.34), back = -0.5 + t * 1.7;
        move([x, yy, back + 0.8], (s) => ({ slide: [0, 0, 0.7 * (s.jab?.[i] ?? 0)] }), () => b.turned(([px, py, pz]) => { const d = pz - back; return [px + Math.sign(px) * -d * 0.06 * i, py - d * 0.025 * i, pz]; }, () => {
          barrel([x, yy], back - 5.4, back + 0.6, [[0, 0.3, 'accent'], [0.12, 0.3, 'accent'], [0.14, 0.18, 'heat'], [0.34, 0.18, 'metal'], [0.66, 0.2, 'metal'], [0.68, 0.32, 'dark'], [1, 0.34, 'dark']], 0.15, { seg: 8, deep: 0.5, both: true });
        }), {});
      }
      bl([3.4, 0.14, 0.2], [3.6, y + 1.18, 2.9], { paint: 'lamp', rot: [0, 0, 0.34] });
    });
    // The sail that feels for ships.
    rod([0, y + 0.6, 4.0], [0, y + 1.3, 4.0], 0.3, { seg: 8, paint: 'dark' });
    move([0, y + 1.2, 4.0], (s) => ({ turn: [0, Math.sin(s.time * 0.9) * 1.1, 0] }), () => {
      const line = [[-2.0, 2.5], [-1.1, 0.7], [-0.45, 0], [0.45, 0], [1.1, 0.7], [2.0, 2.5], [1.1, 1.75], [0, 1.45], [-1.1, 1.75]];
      sheet(line.map(([x, q]) => [x, 4.0 - q]), y + 1.2, 0.26, { rot: [Math.PI / 2, 0, 0], pivot: [0, y + 1.2, 4.0], paint: 'body', edge: 'accent' });
      row([0.4, y + 1.95, 3.84], [1.45, y + 3.0, 3.84], 4, [0.2, 0.2, 0.1], 'lamp'); 
    });
  });
}

export function lance(k, side, kind) { const b = bench(k, side); ({ tank, siege, flak })[kind](b); }
