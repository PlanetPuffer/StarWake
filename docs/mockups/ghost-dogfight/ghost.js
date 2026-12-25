// The Ghost as a fighter 54 long, drawn with the ship kit (src/gen/shipkit/kit.js). A unit is 54 / 22 of the
// world's; forward is -z, up +y. The ship is a list of pieces: `at` where a piece turns, `on` the piece it rides on,
// `pose(s)` how it stands ([x, y, z] radians) for a state `{ pitch, yaw, roll, boost, brake }`, `draw(k, tags)` its hull.
import { armour, face, tagged } from '../arsenal-ghost/fittings.js';

export const LONG = 54, UNIT = LONG / 22;
/** What its banks of doors and lights are: four veil masts, the nose guns, the torpedo doors, the tail gun's panel, the brakes. */
export const BANK = { mast: 0, nose: 4, torp: 5, tail: 6, brake: 7 };
const KNIFE = [[0, 1], [0.3, 1], [0.86, 0.24], [1, -0.2], [0.74, -0.56], [0.26, -1], [0, -1]];
const WING = [[0, 0], [0.1, 0.75], [0.3, 1], [0.78, 0.9], [1, 0.2], [1, -0.2], [0.78, -0.9], [0.3, -1], [0.1, -0.7], [0, 0]];
const tone = (z, s) => { const a = Math.abs(s); return a > 3 && a < 4 ? 'accent' : a >= 4 ? 'patch' : 'body'; };
const lamp = (k, tags, bank, draw) => tagged(k, tags, { bank, when: 0, kind: 3, delay: 0 }, draw);

/** A veil mast: a ribbed blade that lies flush in its slot and stands up out of it. */
function mast(k, tags, no, [x, y, z], { lean = 0, tall = 1.15, long = 1.7 } = {}) {
  const s = Math.sign(x) || 1, f = face(k, [x, y, z], [0, 0, -1], [-Math.cos(lean), Math.sin(lean) * s, 0]), n = f.n.toArray();
  f.box([-long / 2 - 0.12, long / 2 + 0.12], [-0.17, 0.17], [-0.2, 0.05], 'patch', { top: 0.03 });
  f.box([-long / 2, long / 2], [-0.07, 0.07], [-0.1, 0.06], 'soot');
  tagged(k, tags, { bank: no, when: 1, kind: 4, delay: 0, axis: n.map((v) => v * tall), hinge: [0, 0, 0] }, () => {
    const sweep = (a, b, c) => [a - 0.7 * (c + tall), b, c];
    f.box([-long / 2 + 0.06, long / 2 - 0.06], [-0.055, 0.055], [-tall, 0.05], 'metal', { warp: sweep });
    for (let i = 0; i < 5; i++) { const a = -long / 2 + 0.16 + (i * (long - 0.4)) / 4.4; f.box([a, a + 0.09], [-0.075, 0.075], [-tall + 0.1, 0.0], 'vein', { warp: sweep }); }
    f.box([-long / 2 + 0.02, long / 2 - 0.02], [-0.08, 0.08], [0.0, 0.07], 'patch', { warp: sweep, top: 0.02 });
  });
  tagged(k, tags, { bank: no, when: 2, kind: 0, delay: 0 }, () => { for (let i = 0; i < 3; i++) f.box([-long / 2 + i * 0.5, -long / 2 + i * 0.5 + 0.35], [-0.07, 0.06], [-0.05, 0.12 + 0.12 * i], 'dark', { top: 0.04, turn: 0.3 * (i - 1) }); });
}

/** A gun let into the hull: a trough, a sleeve and a barrel whose mouth lights as it is laid. */
function gun(k, tags, [x, y, z], long, { r = 0.17, both = x > 0, bank = BANK.nose } = {}) {
  k.box([r * 3.3, r * 3, long * 0.66], [x, y, z + long * 0.64], { paint: 'patch', both, nose: [0.62, 0.62], tail: [1.05, 0.9] });
  k.rod([x, y, z + long * 0.3], [x, y, z + long * 0.42], r * 1.3, { seg: 10, paint: 'dark', both });
  k.rod([x, y, z + long * 0.4], [x, y, z], r, { r1: r * 0.86, seg: 10, paint: 'metal', both });
  k.rod([x, y, z + 0.3], [x, y, z - 0.02], r * 1.25, { seg: 10, paint: 'dark', both });
  lamp(k, tags, bank, () => k.rod([x, y, z - 0.03], [x, y, z - 0.05], r * 0.7, { seg: 10, paint: 'lamp', both }));
}

/** A low canopy: a wedge of dark glass in a frame, nothing standing over the back. */
function canopy(k, [z0, z1], w, y, tall) {
  const m = (t) => z0 + (z1 - z0) * t, sect = [[0, 1], [0.38, 0.92], [0.8, 0.34], [1, -0.3], [1, -1], [0, -1]];
  const C = k.hull([[m(0), 0.1, 0.03, 0.3, 0, y], [m(0.3), w * 0.72, tall * 0.62, 0.3, 0, y], [m(0.55), w, tall, 0.3, 0, y], [m(0.8), w * 0.86, tall * 0.78, 0.3, 0, y], [m(1), w * 0.4, 0.05, 0.3, 0, y - 0.05]], { section: sect, paint: (z, s) => (Math.abs(s) < 3 && z < m(0.6) ? 'dark' : 'body') });
  for (const t of [0.28, 0.45]) k.plate(C, [m(t), m(t) + 0.09], [0, 3], { rise: 0.035, both: true, paint: 'body' });
  k.plate(C, [m(0.04), m(0.62)], [0, 0.14], { rise: 0.04, both: true, paint: 'body' });
  k.plate(C, [m(0.6), m(0.94)], [0.1, 2.6], { rise: 0.05, both: true, paint: 'patch' });
}

/** A flat door on face `f` that swings out. `side`: which edge it hangs by. */
function door(k, tags, bank, f, [a0, a1], [b0, b1], side, paint = 'body', delay = 0) {
  const u = [f.u.x, f.u.y, f.u.z], hinge = f.at((a0 + a1) / 2, side > 0 ? b1 : b0, 0.02);
  tagged(k, tags, { bank, when: 0, kind: 1, delay, hinge, axis: side > 0 ? u.map((v) => -v) : u }, () => { f.box([a0, a1], [b0, b1], [0, 0.07], paint, { top: 0.02 }); });
}

/** The tail gun, sunk in the hull over the middle engine: a flush panel in a low fairing, and two short barrels behind it. */
function tailGun(k, tags, [x, y, z], w = 0.32) {
  k.hull([[z - 3, w * 0.5, 0.02, 0.5, x, y - 0.06], [z - 1.2, w + 0.1, 0.2, 0.5, x, y - 0.02], [z - 0.02, w + 0.08, 0.2, 0.5, x, y]], { section: 'block', ends: ['body', 'soot'], paint: 'body' });
  for (const s of [-1, 1]) {
    k.rod([x + s * w * 0.46, y, z - 0.3], [x + s * w * 0.46, y, z + 0.1], 0.075, { seg: 8, paint: 'metal' });
    lamp(k, tags, BANK.tail, () => k.rod([x + s * w * 0.46, y, z + 0.1], [x + s * w * 0.46, y, z + 0.12], 0.06, { seg: 8, paint: 'lamp' }));
  }
  const f = face(k, [x, y - 0.02, z + 0.13], [1, 0, 0], [0, 1, 0]); // looks aft
  door(k, tags, BANK.tail, f, [-w, w], [0.01, 0.17], 1);
  door(k, tags, BANK.tail, f, [-w, w], [-0.17, -0.01], -1);
}

/** An engine on gimbals: its mouth swings against the turn. */
const nozzle = (name, on, at, w, h, ring, lean = 0.42) => ({
  name, on, at: [at[0], at[1], at[2] - h * 1.3], pose: (s) => [-lean * s.pitch, lean * s.yaw, 0],
  draw(k) { k.bell(at, w, h, { ring, both: false, still: true, long: 1.5, petals: 'dark' }); },
});
const clamp = (v, a = -1, b = 1) => Math.min(b, Math.max(a, v));
const mirrored = (s) => (keys) => (s > 0 ? keys : keys.map(([x, ...r]) => [-x, ...r]));
/** The torpedo doors in its belly and the brakes on its back. */
function doors(k, tags, [bx, by, bz], [tx, ty, tz], long = 1.15, wide = 0.23) {
  for (const s of [1, -1]) {
    const f = face(k, [s * bx, by, bz], [0, 0, -s], [-s * 0.5, -0.87, 0]);
    f.box([-long, long], [-wide, wide], [-0.2, 0.02], 'soot');
    door(k, tags, BANK.torp, f, [-long, long], [0.01, wide + 0.02], 1, 'patch'); door(k, tags, BANK.torp, f, [-long, long], [-wide - 0.02, -0.01], -1, 'patch');
    const g = face(k, [s * tx, ty, tz], [0, 0, -s], [-s * 0.62, 0.78, 0]);
    door(k, tags, BANK.brake, g, [-0.8 * long, 0.8 * long], [-wide, wide], s, 'patch');
  }
}


/**
 * Three needles on thin drooping blades. The blades sweep forward, so the side hulls reach ahead beside the nose like
 * claws about to close; the nose is split round its long gun. Head on there is little to see but edges.
 */
export function ghostShip() {
  const side = (s) => {
    const X = 4.5 * s, Y = -1.62, name = s > 0 ? 'right' : 'left', m = mirrored(s);
    return [
      {
        name, on: null, at: [0.7 * s, 0.05, 4.4], pose: (q) => [0.16 * clamp(q.pitch - s * q.roll), -s * (-0.13 * q.boost + 0.1 * q.brake), s * (0.1 * q.brake - 0.07 * q.boost) + 0.13 * q.roll],
        draw(k, tags) {
          k.wing(m([[0.5, 0.08, 1.8, 6.8, 0.96], [2.2, -0.38, 1.2, 5.1, 0.64], [4.5, -1.57, -1.2, 2.3, 0.44]]), { section: WING, both: false, paint: (i, b) => (b < 0.12 ? 'accent' : b > 0.72 ? 'patch' : 'body') });
          const O = k.hull([[-10.2, 0.02, 0.04, 0.08, X - 0.55 * s, Y - 0.32], [-7.6, 0.19, 0.3, 0.42, X - 0.28 * s, Y - 0.2], [-2.6, 0.4, 0.64, 0.8, X, Y], [2.2, 0.5, 0.76, 0.86, X, Y], [5.6, 0.42, 0.56, 0.6, X, Y + 0.04]], { section: KNIFE, ends: ['body', 'dark'], paint: tone });
          for (const q of [1, -1]) { for (let i = 0; i < 3; i++) { const z = -6.8 + i * 3.7; k.plate(O, [z, z + 3.45], q > 0 ? [1.1, 1.94] : [-1.94, -1.1], { rise: 0.03, slant: 0.4 * q, paint: i % 2 ? 'patch' : 'body' }); } k.plate(O, [-5.4, 4.6], q > 0 ? [4.1, 4.9] : [-4.9, -4.1], { rise: 0.025 }); }
          k.box([0.84, 0.98, 1.0], [X, Y + 0.04, 5.7], { paint: 'dark', both: false, tail: [0.86, 0.8] }); // the engine's housing
          mast(k, tags, s > 0 ? 2 : 3, [X, Y + 0.7, 0.4], { lean: 0.25, tall: 0.95, long: 1.3 });
        },
      },
      { // the whole back of the blade is a flap
        name: `${name} flap`, on: name, at: [2.2 * s, -0.36, 4.6], pose: (q) => [0.55 * clamp(q.pitch - s * q.roll) - 0.6 * q.brake, 0, 0],
        draw(k) { k.wing(m([[1.0, -0.05, 6.05, 7.3, 0.32], [3.9, -1.3, 3.0, 4.0, 0.22]]), { section: WING, both: false, paint: 'patch' }); },
      },
      { // a long thin blade standing out from the side hull's tail, a short one under it
        name: `${name} rudder`, on: name, at: [X, Y, 4.4], pose: (q) => [0, -0.45 * q.yaw - s * 0.45 * q.brake, 0],
        draw(k) { k.fin([[0, 0], [2.0, 2.9], [2.0, 3.5], [0, 1.9]], 0.16, [X, Y + 0.38, 3.4], 0.55 * s, { both: false, paint: 'body' }); k.fin([[0, 0], [-0.95, 1.5], [-0.95, 2.0], [0, 1.4]], 0.14, [X, Y - 0.38, 3.8], 0.5 * s, { both: false, paint: 'patch' }); },
      },
      nozzle(`${name} engine`, name, [X, Y + 0.04, 6.6], 0.34, 0.5, 'slot'),
    ];
  };
  return {
    trail: [['left engine', [-4.5, -1.58, 6.7]], ['middle engine', [0, 0.02, 10.9]], ['right engine', [4.5, -1.58, 6.7]]],
    pieces: [
      { name: 'hull', on: null, at: [0, 0, 0], draw(k, tags) {
        const H = k.hull([[-6.8, 0.36, 0.36, 0.38, 0, -0.2], [-4, 0.8, 0.78, 0.82, 0, -0.08], [0, 1.16, 1.12, 1.1, 0, 0], [4, 1.2, 1.18, 1.08, 0, 0], [8, 0.92, 0.94, 0.86, 0, 0.02], [9.8, 0.74, 0.72, 0.68, 0, 0.02]], { section: KNIFE, ends: ['soot', 'dark'], paint: tone });
        // The split nose: two long jaws with the gun between them.
        const J = k.hull([[-11, 0.02, 0.04, 0.07, 0.22, -0.44], [-9.2, 0.15, 0.2, 0.26, 0.33, -0.36], [-6.4, 0.27, 0.34, 0.41, 0.46, -0.2], [-3.4, 0.33, 0.4, 0.5, 0.54, -0.1]], { section: KNIFE, both: true, ends: ['body', 'body'], paint: tone });
        k.plate(J, [-9.4, -6.2], [1.1, 1.94], { rise: 0.03, both: true, paint: 'patch' });
        gun(k, tags, [0, -0.26, -9.5], 4.2, { both: false, r: 0.16 });
        gun(k, tags, [0.48, -0.78, -6.9], 2.6, { r: 0.12 });
        armour(k, H, [-3.6, 9.4], 4, [1.08, 1.94], { rise: 0.035, gap: 0.12, slant: 0.5, paint: (i) => (i % 3 === 1 ? 'patch' : 'body') });
        armour(k, H, [-3.4, 9.2], 3, [4.08, 4.92], { rise: 0.03, gap: 0.12, slant: -0.4 });
        armour(k, H, [2.4, 9.2], 2, [0.12, 0.9], { rise: 0.03, gap: 0.12, paint: (i) => (i % 2 ? 'body' : 'patch') });
        canopy(k, [-5.6, 1.2], 0.56, 0.56, 0.72);
        doors(k, tags, [0.93, -0.72, 1.4], [0.72, 0.68, 5.6]);
        mast(k, tags, 0, [0, 1.15, 3.0], { tall: 1.05, long: 1.4 });
        mast(k, tags, 1, [0, 1.04, 6.0], { tall: 1.05, long: 1.4 });
        k.box([1.48, 1.34, 0.8], [0, 0.02, 9.9], { paint: 'dark', both: false, tail: [0.88, 0.76] });
        tailGun(k, tags, [0, 0.8, 9.9], 0.38);
      } },
      nozzle('middle engine', null, [0, 0.02, 10.9], 0.68, 0.5, 'slot'),
      ...[1, -1].map((s) => ({ // small foreplanes under the canopy
        name: `${s > 0 ? 'right' : 'left'} foreplane`, on: null, at: [0.72 * s, -0.08, -3.2], pose: (q) => [-0.5 * clamp(q.pitch + 0.4 * s * q.roll) + 0.65 * q.brake, 0, 0],
        draw(k) { k.wing(mirrored(s)([[0.6, -0.08, -4.0, -2.6, 0.2], [2.05, 0.2, -2.5, -1.85, 0.1]]), { section: WING, both: false, paint: 'body' }); },
      })),
      ...side(1), ...side(-1),
    ],
  };
}
