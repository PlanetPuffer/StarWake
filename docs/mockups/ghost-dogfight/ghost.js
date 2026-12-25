// The Ghost as a fighter 90 long, two looks, drawn with the ship kit (src/gen/shipkit/kit.js). A unit is 90 / 22 of the
// world's; forward is -z, up +y. Each look is a list of pieces: `at` where a piece turns, `on` the piece it rides on,
// `pose(s)` how it stands ([x, y, z] radians) for a state `{ pitch, yaw, roll, boost, brake }`, `draw(k, tags)` its hull.
import { armour, face, tagged } from '../arsenal-ghost/fittings.js';

export const LONG = 90, UNIT = LONG / 22;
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
function tailGun(k, tags, [x, y, z], w = 0.5) {
  k.hull([[z - 3.4, w * 0.5, 0.02, 0.5, x, y], [z - 1.4, w + 0.2, 0.27, 0.5, x, y], [z - 0.02, w + 0.16, 0.25, 0.5, x, y]], { section: 'block', ends: ['body', 'soot'], paint: 'body' });
  for (const s of [-1, 1]) {
    k.rod([x + s * w * 0.46, y, z - 0.3], [x + s * w * 0.46, y, z + 0.1], 0.085, { seg: 8, paint: 'metal' });
    lamp(k, tags, BANK.tail, () => k.rod([x + s * w * 0.46, y, z + 0.1], [x + s * w * 0.46, y, z + 0.12], 0.07, { seg: 8, paint: 'lamp' }));
  }
  const f = face(k, [x, y - 0.02, z + 0.13], [1, 0, 0], [0, 1, 0]); // looks aft
  door(k, tags, BANK.tail, f, [-w, w], [0.01, 0.2], 1);
  door(k, tags, BANK.tail, f, [-w, w], [-0.2, -0.01], -1);
}

/** An engine on gimbals: its mouth swings against the turn. */
const nozzle = (name, on, at, w, h, ring, lean = 0.42) => ({
  name, on, at: [at[0], at[1], at[2] - h * 1.3], pose: (s) => [-lean * s.pitch, lean * s.yaw, 0],
  draw(k) { k.bell(at, w, h, { ring, both: false, still: true, long: 1.5, petals: 'dark' }); },
});
const clamp = (v, a = -1, b = 1) => Math.min(b, Math.max(a, v));
const mirrored = (s) => (keys) => (s > 0 ? keys : keys.map(([x, ...r]) => [-x, ...r]));
/** The torpedo doors in its belly and the brakes on its back. */
function doors(k, tags, [bx, by, bz], [tx, ty, tz]) {
  for (const s of [1, -1]) {
    const f = face(k, [s * bx, by, bz], [0, 0, -s], [-s * 0.5, -0.87, 0]);
    f.box([-1.5, 1.5], [-0.34, 0.34], [-0.3, 0.02], 'soot');
    door(k, tags, BANK.torp, f, [-1.5, 1.5], [0.01, 0.36], 1, 'patch'); door(k, tags, BANK.torp, f, [-1.5, 1.5], [-0.36, -0.01], -1, 'patch');
    const g = face(k, [s * tx, ty, tz], [0, 0, -s], [-s * 0.62, 0.78, 0]);
    door(k, tags, BANK.brake, g, [-1.1, 1.1], [-0.36, 0.36], s, 'patch');
  }
}

/**
 * A, nearest the old shape: a long knife of a hull and a slim one out on each side, on two swept arms with sky between
 * them. The arms are its wings: they twist and sweep with the side hulls on their ends.
 */
export function lookA() {
  const side = (s) => {
    const X = 5.4 * s, Y = -0.75, name = s > 0 ? 'right' : 'left', m = mirrored(s), paint = (i, b) => (b < 0.14 ? 'patch' : 'body');
    return [
      {
        name, on: null, at: [1.1 * s, 0, 3], pose: (q) => [0.13 * clamp(q.pitch - s * q.roll), -s * (0.1 * q.boost - 0.09 * q.brake), s * (0.05 * q.brake - 0.03 * q.boost) + 0.1 * q.roll],
        draw(k, tags) {
          k.wing(m([[0.8, 0.05, -2.9, 1.0, 0.72], [3, -0.32, 0.2, 2.6, 0.5], [5.3, -0.7, 3.2, 4.8, 0.4]]), { section: WING, both: false, paint });
          k.wing(m([[0.8, 0.05, 4.8, 7.6, 0.72], [3, -0.32, 5.9, 8.0, 0.52], [5.3, -0.7, 7.1, 8.8, 0.42]]), { section: WING, both: false, paint });
          const O = k.hull([[-4.6, 0.03, 0.05, 0.1, X, Y - 0.3], [-2.6, 0.24, 0.3, 0.42, X, Y - 0.2], [1.5, 0.52, 0.72, 0.9, X, Y], [6.6, 0.56, 0.78, 0.9, X, Y], [9.2, 0.44, 0.52, 0.56, X, Y]], { section: KNIFE, ends: ['body', 'dark'], paint: tone });
          for (const q of [1, -1]) { for (let i = 0; i < 3; i++) { const z = -1.8 + i * 3.4; k.plate(O, [z, z + 3.1], q > 0 ? [1.1, 1.94] : [-1.94, -1.1], { rise: 0.05, slant: 0.3 * q, paint: i % 2 ? 'patch' : 'body' }); } k.plate(O, [-1.2, 7.8], q > 0 ? [4.1, 4.9] : [-4.9, -4.1], { rise: 0.04 }); }
          mast(k, tags, s > 0 ? 2 : 3, [X, Y + 0.74, 4.6], { lean: 0.2 });
        },
      },
      { // an elevon along the back of the after arm
        name: `${name} flap`, on: name, at: [3 * s, -0.33, 8.0], pose: (q) => [0.55 * clamp(q.pitch - s * q.roll) - 0.5 * q.brake, 0, 0],
        draw(k) { k.wing(m([[1.2, -0.02, 7.55, 8.75, 0.24], [4.7, -0.6, 8.35, 9.3, 0.18]]), { section: WING, both: false, paint: 'patch' }); },
      },
      { // a rudder over the side hull's tail
        name: `${name} rudder`, on: name, at: [X, Y, 7.2], pose: (q) => [0, -0.5 * q.yaw - s * 0.4 * q.brake, 0],
        draw(k) { k.fin([[0, 0], [1.75, 1.9], [1.75, 2.7], [0, 2.1]], 0.16, [X, Y + 0.6, 6.1], 0.28 * s, { both: false, paint: 'body' }); },
      },
      nozzle(`${name} engine`, name, [X, Y, 10.5], 0.34, 0.5, 'slot'),
    ];
  };
  return {
    trail: [['left engine', [-5.4, -0.75, 10.6]], ['middle engine', [0, 0, 10.8]], ['right engine', [5.4, -0.75, 10.6]]],
    pieces: [
      { name: 'hull', on: null, at: [0, 0, 0], draw(k, tags) {
        const H = k.hull([[-11, 0.1, 0.12, 0.2, 0, -0.55], [-9.4, 0.42, 0.42, 0.5, 0, -0.42], [-6, 0.92, 0.86, 0.95, 0, -0.1], [-1, 1.3, 1.16, 1.3, 0, 0], [4, 1.42, 1.22, 1.25, 0, 0], [7.6, 1.16, 1.02, 1.0, 0, 0], [9, 0.98, 0.84, 0.8, 0, 0]], { section: KNIFE, ends: ['dark', 'dark'], paint: tone });
        armour(k, H, [-9, 8.8], 5, [1.08, 1.94], { rise: 0.055, gap: 0.12, slant: 0.5, paint: (i) => (i % 3 === 1 ? 'patch' : 'body') });
        armour(k, H, [-8.4, 8.6], 4, [4.08, 4.92], { rise: 0.05, gap: 0.12, slant: -0.4 });
        armour(k, H, [0.6, 8.4], 3, [0.12, 0.9], { rise: 0.05, gap: 0.12, paint: (i) => (i % 2 ? 'body' : 'patch') });
        canopy(k, [-7.4, 0.2], 0.62, 0.62, 0.78);
        gun(k, tags, [0.62, -0.5, -9.6], 3.4); // its nose carries its guns: one either side of the chin, a long one under it
        gun(k, tags, [0, -0.98, -10.4], 4.2, { both: false, r: 0.2 });
        doors(k, tags, [1.12, -0.86, 1.6], [1.02, 0.84, 5.4]);
        mast(k, tags, 0, [0, 1.2, 2.2], { tall: 1.3 });
        mast(k, tags, 1, [0, 1.1, 6.4], { tall: 1.3 });
        k.box([1.9, 1.5, 0.9], [0, 0, 9.2], { paint: 'dark', both: false, tail: [0.86, 0.72] });
        tailGun(k, tags, [0, 0.98, 9.5]);
      } },
      nozzle('middle engine', null, [0, 0, 10.7], 0.82, 0.48, 'slot'),
      ...side(1), ...side(-1),
    ],
  };
}

/**
 * B, the bolder: the same three hulls and swept decks turned about. The decks sweep forward and droop, so the side hulls
 * reach ahead beside the nose like claws about to close; the nose is split round its guns.
 */
export function lookB() {
  const side = (s) => {
    const X = 5.9 * s, Y = -1.7, name = s > 0 ? 'right' : 'left', m = mirrored(s);
    return [
      {
        name, on: null, at: [1.2 * s, 0.1, 4.6], pose: (q) => [0.14 * clamp(q.pitch - s * q.roll), -s * (-0.13 * q.boost + 0.1 * q.brake), s * (0.1 * q.brake - 0.06 * q.boost) + 0.11 * q.roll],
        draw(k, tags) {
          k.wing(m([[0.7, 0.2, 0.9, 8.4, 0.95], [2.6, -0.3, 1.2, 7.4, 0.62], [5.9, -1.55, -1.2, 4.6, 0.42]]), { section: WING, both: false, paint: (i, b) => (b < 0.12 ? 'accent' : b > 0.7 ? 'patch' : 'body') });
          const O = k.hull([[-9.2, 0.03, 0.05, 0.1, X - 0.5 * s, Y - 0.45], [-7, 0.2, 0.3, 0.42, X - 0.2 * s, Y - 0.3], [-2, 0.46, 0.66, 0.86, X, Y], [3.4, 0.6, 0.84, 0.9, X, Y], [7.0, 0.5, 0.6, 0.6, X, Y + 0.05]], { section: KNIFE, ends: ['body', 'dark'], paint: tone });
          for (const q of [1, -1]) { for (let i = 0; i < 3; i++) { const z = -6.2 + i * 3.9; k.plate(O, [z, z + 3.6], q > 0 ? [1.1, 1.94] : [-1.94, -1.1], { rise: 0.05, slant: 0.35 * q, paint: i % 2 ? 'patch' : 'body' }); } k.plate(O, [-5.4, 5.6], q > 0 ? [4.1, 4.9] : [-4.9, -4.1], { rise: 0.04 }); }
          mast(k, tags, s > 0 ? 2 : 3, [X, Y + 0.76, 1.2], { lean: 0.25 });
        },
      },
      { // the whole back of the deck is a flap
        name: `${name} flap`, on: name, at: [3 * s, -0.4, 7.0], pose: (q) => [0.5 * clamp(q.pitch - s * q.roll) - 0.55 * q.brake, 0, 0],
        draw(k) { k.wing(m([[1.35, 0.0, 7.7, 9.3, 0.26], [4.9, -1.2, 5.3, 6.7, 0.18]]), { section: WING, both: false, paint: 'patch' }); },
      },
      { // a long blade standing out from the side hull's tail, a short one under it
        name: `${name} rudder`, on: name, at: [X, Y, 5.4], pose: (q) => [0, -0.45 * q.yaw - s * 0.4 * q.brake, 0],
        draw(k) { k.fin([[0, 0], [2.5, 3.1], [2.5, 3.8], [0, 2.4]], 0.17, [X, Y + 0.3, 4.3], 0.5 * s, { both: false, paint: 'body' }); k.fin([[0, 0], [-1.3, 1.7], [-1.3, 2.3], [0, 1.9]], 0.15, [X, Y - 0.3, 4.6], 0.5 * s, { both: false, paint: 'patch' }); },
      },
      nozzle(`${name} engine`, name, [X, Y + 0.05, 8.3], 0.36, 0.52, 'slot'),
    ];
  };
  return {
    trail: [['left engine', [-5.9, -1.65, 8.4]], ['middle engine', [0, 0.05, 10.8]], ['right engine', [5.9, -1.65, 8.4]]],
    pieces: [
      { name: 'hull', on: null, at: [0, 0, 0], draw(k, tags) {
        const H = k.hull([[-6.4, 0.5, 0.42, 0.4, 0, -0.28], [-4, 1.02, 0.84, 0.86, 0, -0.1], [0, 1.45, 1.1, 1.2, 0, 0], [4, 1.5, 1.14, 1.15, 0, 0], [7.6, 1.2, 0.96, 0.92, 0, 0], [9, 1.0, 0.8, 0.74, 0, 0]], { section: KNIFE, ends: ['soot', 'dark'], paint: tone });
        // The split nose: two long jaws with the guns between them.
        const J = k.hull([[-11, 0.03, 0.06, 0.1, 0.34, -0.72], [-9.2, 0.2, 0.26, 0.32, 0.5, -0.56], [-6.4, 0.36, 0.44, 0.5, 0.66, -0.3], [-3.4, 0.42, 0.5, 0.6, 0.72, -0.15]], { section: KNIFE, both: true, ends: ['body', 'body'], paint: tone });
        k.plate(J, [-9.4, -6.2], [1.1, 1.94], { rise: 0.045, both: true, paint: 'patch' });
        gun(k, tags, [0, -0.34, -9.3], 4.4, { both: false, r: 0.23 });
        gun(k, tags, [0.66, -1.02, -7.4], 3.2, { r: 0.15 });
        armour(k, H, [-3.6, 8.8], 4, [1.08, 1.94], { rise: 0.055, gap: 0.12, slant: 0.5, paint: (i) => (i % 3 === 1 ? 'patch' : 'body') });
        armour(k, H, [-3.4, 8.6], 3, [4.08, 4.92], { rise: 0.05, gap: 0.12, slant: -0.4 });
        armour(k, H, [2.6, 8.4], 2, [0.12, 0.9], { rise: 0.05, gap: 0.12, paint: (i) => (i % 2 ? 'body' : 'patch') });
        canopy(k, [-5.8, 2.0], 0.74, 0.52, 0.86);
        doors(k, tags, [1.18, -0.78, 1.2], [1.04, 0.8, 5.8]);
        mast(k, tags, 0, [0, 1.14, 3.4], { tall: 1.3 });
        mast(k, tags, 1, [0, 1.02, 6.6], { tall: 1.3 });
        k.box([1.9, 1.5, 0.9], [0, 0, 9.2], { paint: 'dark', both: false, tail: [0.86, 0.72] });
        tailGun(k, tags, [0, 0.96, 9.5]);
      } },
      nozzle('middle engine', null, [0, 0.05, 10.7], 0.86, 0.46, 'slot'),
      ...[1, -1].map((s) => ({ // small foreplanes under the canopy
        name: `${s > 0 ? 'right' : 'left'} foreplane`, on: null, at: [1.0 * s, -0.1, -3.0], pose: (q) => [-0.45 * clamp(q.pitch + 0.4 * s * q.roll) + 0.6 * q.brake, 0, 0],
        draw(k) { k.wing(mirrored(s)([[0.85, -0.1, -3.9, -2.2, 0.2], [2.7, 0.25, -2.5, -1.7, 0.1]]), { section: WING, both: false, paint: 'body' }); },
      })),
      ...side(1), ...side(-1),
    ],
  };
}
