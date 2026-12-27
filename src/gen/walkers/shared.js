// What the three great walkers share, drawn into the ship kit (shipkit/kit.js): the leg, its foot, the turret, the core in
// its cage and the small things that say how big it is. Lengths are the drawing's, UNIT of the world's to one; forward is
// -z, up +y. What works or can be shot is a fitting (warships/fittings.js), by its name.
import { hypot2 } from '../../sim/hypot.js';
import { ONE, TAU, beam, block, hatch, into, loft, ngon, oct, pipe, plate as raised, solid, stack, stand } from '../shipkit/groundparts.js';

export const UNIT = 10;
export const units = (p) => p.map((v) => v / UNIT);
export const world = (p) => p.map((v) => v * UNIT);
export const SIDES = [1, -1];
const DEG = Math.PI / 180;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** `a` as the turn it is, no more than half round. */
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** Each side's walkers: muted war paint over dark steel, one worn colour, its windows; what is lit to be shot burns the same amber on all. */
const LIT = { lamp: 0xff9a2e, fire: 0xfff0d8 }; // (`fire` is the core white hot: a walker has no engines)
export const WALKER_PAINTS = Object.freeze({
  hegemony: { body: 0xa39b92, accent: 0xb04a3c, patch: 0x857f78, dark: 0x4a4b52, metal: 0x989693, flesh: 0x9a8f7c, vein: 0xffc88a, soot: 0x0a0a0b, ...LIT }, // iron, oxblood, sand
  compact: { body: 0xaaaca6, accent: 0x3f5f8e, patch: 0x858a8c, dark: 0x353c47, metal: 0x7f868c, flesh: 0xc9c4b4, vein: 0xbfe2ff, soot: 0x0a0b0d, ...LIT },  // pale stone, slate blue
  rogue: { body: 0x858069, accent: 0xc8982f, patch: 0x676456, dark: 0x383a38, metal: 0x827f78, flesh: 0x7c4a32, vein: 0xffb070, soot: 0x090909, ...LIT }, // soot, hazard yellow, rust
});
export const LOOK = Object.freeze({ fill: 0.42, window: 1.1, lamp: 1.6, flame: { color: 0xff8a40, long: 1, radius: 1, burn: 0 }, worn: 1, grain: 1.6 });

/** What burns where something of it was, `r` round (world units). */
export const burns = (at, out, r, long = r * 1.1, smoke = 0) => ({ at: world(at), out, r, long, smoke });

/** A part that moves far off too. */
export const joint = (k, at, pose, draw) => k.move(at, pose, draw, { far: true });

/** Armour raised on a face, and on a hull of the kit's: far off only what is in the side's colour, which is all that shows. */
export const plate = (k, face, u, v, o) => { if (k.fine || o?.paint === 'accent') raised(k, face, u, v, o); };
export const lame = (k, hull, z, s, o) => { if (k.fine || o?.paint === 'accent') k.plate(hull, z, s, o); };

// ---------- small things ----------

/** `n` lit windows from `a` to `b` on a face that looks out along `yaw`. */
export function lights(k, a, b, n, { w = 0.1, h = 0.05, yaw = 0, skip = () => false } = {}) {
  for (let i = 0; i < n; i++) if (!skip(i)) stand(k, a.map((v, j) => v + ((b[j] - v) * i) / Math.max(1, n - 1)), [0, yaw, 0], () => block(k, [w, h, 0.05], [0, 0, 0], { paint: 'vein' }));
}
/** A guard rail through `pts`. */
export function rail(k, pts, h = 0.24, r = 0.022) {
  k.detail(() => {
    for (let i = 0; i < pts.length - 1; i++) {
      const [a, b] = [pts[i], pts[i + 1]], n = Math.max(1, Math.round(Math.hypot(...a.map((v, j) => b[j] - v)) / 0.7)), up = ([x, y, z], d) => [x, y + d, z];
      for (const y of [h, h * 0.55]) pipe(k, up(a, y), up(b, y), r, { n: 3, paint: 'metal' });
      for (let j = i ? 1 : 0; j <= n; j++) { const p = a.map((v, q) => v + ((b[q] - v) * j) / n); pipe(k, up(p, -0.04), up(p, h), r, { n: 3, paint: 'metal' }); }
    }
  });
}
/** A mast `h` high with a lamp on its head and cross-trees. */
export function mast(k, [x, y, z], h) {
  pipe(k, [x, y, z], [x, y + h, z], 0.07, { r1: 0.035, n: 5, paint: 'metal' });
  for (const [t, w] of [[0.55, 0.42], [0.78, 0.28]]) block(k, [w * 2, 0.05, 0.05], [x, y + h * t, z], { paint: 'metal' });
  block(k, [0.13, 0.13, 0.13], [x, y + h - 0.02, z], { paint: 'vein' });
}
/** A funnel for its furnace's breath, its throat lit. */
export function funnel(k, [x, y, z], h, r, lean = 0) {
  stand(k, [x, y, z], [lean, 0, 0], () => {
    stack(k, [[0, ngon(8, r * 1.15)], [h * 0.8, ngon(8, r)], [h * 0.8, ngon(8, r * 1.2)], [h, ngon(8, r * 1.12)], [h, ngon(8, r * 0.8)], [h * 0.75, ngon(8, r * 0.74)]], { paint: (b) => (b === 4 ? 'soot' : b > 1 ? 'dark' : 'patch'), ends: [null, 'vein'], bore: [4], turned: true });
  });
}

// ---------- the turret ----------

/**
 * Turret `gun` of a plan (its place, its mouths, how far it dips and lifts): a wedge that lies low on a splayed ring, no
 * house to speak of, two long barrels in slotted jackets hung outside it, a lamp over each that lights before it fires.
 */
export function turret(k, rig, gun) {
  const [muzzle] = gun.mouths, w = -muzzle[2] / 26, y = muzzle[1] / UNIT / w, x = -muzzle[0] / UNIT / w, end = -2.6; // drawn for barrels 26 long
  into(k, units(gun.at), [w, w, w], () => {
    stack(k, [[-0.5, ngon(10, 1.02)], [-0.04, ngon(10, 0.94)], [0.05, ngon(10, 0.82)]], { paint: 'dark', ends: [null, 'metal'] });
    rig.act(gun.name, {}, () => joint(k, [0, 0, 0], ({ fittings }) => { TURN.turn[1] = gun.rest + clamp(wrap(fittings[gun.name].yaw - gun.rest), -gun.arc, gun.arc); return TURN; }, () => {
      const h = solid(k, [ // from its beak back to its bustle
        [[-0.3, 0.06, -1.05], [0.3, 0.06, -1.05], [0.3, 0.2, -1.05], [-0.3, 0.2, -1.05]],
        [[-0.66, 0.06, -0.2], [0.66, 0.06, -0.2], [0.44, 0.62, -0.14], [-0.44, 0.62, -0.14]],
        [[-0.7, 0.06, 0.55], [0.7, 0.06, 0.55], [0.5, 0.74, 0.5], [-0.5, 0.74, 0.5]],
        [[-0.44, 0.22, 1.1], [0.44, 0.22, 1.1], [0.36, 0.58, 1.04], [-0.36, 0.58, 1.04]],
      ], { ends: ['dark', 'dark'], paint: (b) => (b === 2 ? 'patch' : 'body') });
      plate(k, h.face(0, 2), [0.16, 0.84], [0.14, 0.96], { paint: 'accent', rise: 0.05 });
      plate(k, h.face(1, 2), [0.1, 0.9], [0.1, 0.55], { paint: 'patch', rise: 0.05 });
      hatch(k, [0.16, 0.7, 0.22], 0.17);
      pipe(k, [-0.3, 0.6, 0.55], [-0.3, 1.5, 0.75], 0.02, { n: 3, paint: 'metal' });
      joint(k, [0, y, -0.02], ({ fittings }) => { const f = fittings[gun.name]; LAY.turn[0] = clamp(f.pitch, -gun.dip, gun.lift); LAY.slide[2] = 0.34 * f.kick; return LAY; }, () => {
        pipe(k, [-x - 0.14, y, -0.02], [x + 0.14, y, -0.02], 0.17, { n: 8, paint: 'metal', ends: [true, true] });
        for (const s of SIDES) into(k, [s * x, y, 0], ONE, () => {
          loft(k, [[-0.95, oct(0, 0, 0.12, 6)], [-0.8, oct(0, 0, 0.17, 6)], [0.3, oct(0, 0, 0.19, 6)], [0.5, oct(0, 0, 0.12, 6)]], { paint: 'dark', ends: ['dark', 'dark'] });
          pipe(k, [0, 0, -0.9], [0, 0, end + 0.1], 0.075, { r1: 0.062, n: 7, paint: 'metal' });
          loft(k, [[end, oct(0, 0, 0.09, 6)], [end + 0.3, oct(0, 0, 0.125, 6)], [end + 0.36, oct(0, 0, 0.08, 6)]], { paint: 'dark', ends: ['lamp', 'dark'] });
          block(k, [0.07, 0.07, 0.5], [0, 0.16, -0.34], { paint: 'lamp' });
        });
      });
    }));
    rig.act(gun.name, { when: 'gone' }, () => wreckedRing(k, 0.9));
  });
}
const TURN = { turn: [0, 0, 0] }, LAY = { turn: [0, 0, 0], slide: [0, 0, 0] };
/** What is left where something stood on a ring `r` round: burst plate and pipe ends round a black hole. */
export function wreckedRing(k, r) {
  stack(k, [[0, ngon(9, r)], [0.14, ngon(9, r * 0.92)]], { paint: 'soot', ends: [null, 'soot'] });
  for (let i = 0; i < 7; i++) { const a = i * 0.9 + 0.3, out = r * (0.62 + 0.2 * Math.sin(i * 5)), h = 0.3 + 0.34 * Math.abs(Math.sin(i * 3.7)); stand(k, [Math.sin(a) * out, 0.02, -Math.cos(a) * out], [0.55, -a, i], () => block(k, [r * 0.42, h * r, 0.07], [0, 0, 0], { paint: i % 3 ? 'dark' : 'body', top: [0.5, 0.8] })); }
  for (let i = 0; i < 4; i++) { const a = i * 1.7 + 1; pipe(k, [Math.sin(a) * r * 0.3, 0, Math.cos(a) * r * 0.3], [Math.sin(a) * r * 0.62, r * (0.4 + 0.12 * i), Math.cos(a) * r * 0.5], 0.05, { n: 5, paint: 'metal' }); }
}

// ---------- the core ----------

/** The core, `r` round and `h` high on the origin, in a cage: dark till the house falls open, then lit, and as it is about to vent (`spent`, 0 to 1), its amber goes from it band by band and it is white hot. */
export function core(k, rig, name, r, h) {
  stack(k, [[-0.3, ngon(10, r * 1.2)], [0.06, ngon(10, r * 1.1)]], { paint: 'dark', ends: [null, 'metal'] });
  rig.act(name, {}, () => {
    stack(k, [[0.06, ngon(12, r * 0.46)], [h * 0.22, ngon(12, r * 0.72)], [h * 0.74, ngon(12, r * 0.72)], [h * 0.92, ngon(12, r * 0.38)]], { paint: 'fire', ends: [null, 'fire'] });
    for (const y of [0.24, 0.74]) stack(k, [[h * y - 0.07, ngon(12, r)], [h * y + 0.07, ngon(12, r)]], { paint: 'dark', ends: ['dark', 'dark'] });
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; beam(k, [[Math.sin(a) * r * 1.02, 0, Math.cos(a) * r * 1.02], [Math.sin(a) * r * 1.06, h * 0.72, Math.cos(a) * r * 1.06], [Math.sin(a) * r * 0.34, h, Math.cos(a) * r * 0.34]], [[0.2, 0.12]], { paint: 'metal', side: [Math.cos(a), 0, -Math.sin(a)] }); }
    stack(k, [[h * 0.93, ngon(10, r * 0.5)], [h * 1.04, ngon(10, r * 0.36)]], { paint: 'dark' });
  });
  [[[0.06, 0.5], [h * 0.22, 0.78]], [[h * 0.22, 0.78], [h * 0.48, 0.79]], [[h * 0.48, 0.79], [h * 0.74, 0.78]], [[h * 0.74, 0.78], [h * 0.94, 0.42]]].forEach((band, i) => {
    rig.act(name, { how: 'round', way: [0, 0, 0], delay: i / 4 }, () => stack(k, band.map(([y, w]) => [y, ngon(12, r * w)]), { paint: 'lamp', ends: ['lamp', 'lamp'] }));
  });
  rig.act(name, { when: 'gone' }, () => {
    into(k, [0, 0.05, 0], ONE, () => wreckedRing(k, r * 1.05));
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.2, w = 0.5 + 0.35 * Math.sin(i * 4); beam(k, [[Math.sin(a) * r * 0.95, 0, Math.cos(a) * r * 0.95], [Math.sin(a) * r * 1.15, h * 0.35 * w, Math.cos(a) * r * 1.15], [Math.sin(a + 0.3) * r * (1.4 + 0.3 * w), h * 0.7 * w, Math.cos(a + 0.3) * r * (1.4 + 0.3 * w)]], [[0.18, 0.1]], { paint: 'dark', side: [Math.cos(a), 0, -Math.sin(a)] }); }
  });
}

/** One of the two hatches on its back, `r` across, at `at`: two leaves that swing up, a missile's nose under them. */
export const missileHatch = (k, rig, name, at, r) => into(k, at, ONE, () => {
  stack(k, [[-0.4, ngon(8, r * 1.3)], [0.12, ngon(8, r * 1.18)], [0.12, ngon(8, r)], [-0.12, ngon(8, r)]], { paint: (b) => (b === 1 ? 'accent' : 'dark'), ends: [null, 'soot'], bore: [2], turned: true });
  stack(k, [[-0.13, ngon(7, r * 0.42)], [0.02, ngon(7, r * 0.42)], [0.09, ngon(7, r * 0.12)]], { paint: (b) => (b ? 'accent' : 'flesh'), ends: [null, 'accent'] });
  const e = r * Math.cos(TAU / 16), c = e * Math.tan(TAU / 16);
  for (const s of SIDES) rig.act(name, { how: 'turn', hinge: [at[0] + s * e, at[1] + 0.13, at[2]], axis: [0, 0, -s], turn: 1.9 }, () => {
    const leaf = [[0, e], [0, -e], [s * c, -e], [s * e, -c], [s * e, c], [s * c, e]];
    stack(k, [[0.12, leaf], [0.2, leaf]], { paint: 'patch', ends: ['dark', 'patch'] });
    block(k, [0.07, 0.05, e * 1.1], [s * e * 0.24, 0.18, 0], { paint: 'lamp' });
  });
});

// ---------- the leg ----------

/**
 * A leg, hung from its hip at the origin: the thigh along -z, its outer face up; the shin hinged at the knee, an ankle strut
 * that runs in and out of it, and the foot. `leg` of the state stands it: { bend (0 straight; its shin under it, less), strut, foot (a turn vector) }.
 * `cut`: what its armour is shaped like ('arch' long and horned, 'greave' short and broad, 'blade' slim and smooth).
 */
export function drawLeg(k, rig, { thigh, shin, strut, sole, reach, bulk: w }, cut) {
  const a = thigh / UNIT, b = shin / UNIT, S = strut / UNIT;
  const bone = (z, hw, t, u, y = 0) => [z, hw * w, t * w, u * w, 0, y * w];
  // The hip: a ball that turns any way in its socket.
  k.drum([0, 0], [[-0.8, 0.01, 0.01, 'metal'], [-0.8, 0.34, 0.34, 'metal'], [-0.42, 0.72, 0.72, 'dark'], [0, 0.84, 0.84, 'dark'], [0.42, 0.72, 0.72, 'dark'], [0.74, 0.3, 0.3, 'metal'], [0.74, 0.01, 0.01, 'metal']].map(([z, x, y, p]) => [z * w, x * w, y * w, p]), { both: false, seg: 14 });
  const T = k.hull([bone(-a, 0.36, 0.34, 0.42), bone(-a * 0.8, 0.46, 0.5, 0.5), bone(-a * 0.34, 0.58, 0.66, 0.6), bone(-0.5 * w, 0.42, 0.46, 0.46)], { section: 'block', ends: ['dark', 'dark'], paint: (z, s) => (Math.abs(s) > 2.6 ? 'dark' : 'body') });
  for (const [i, [z0, z1]] of [[-0.9, -0.69], [-0.67, -0.46], [-0.44, -0.2]].entries()) lame(k, T, [a * z0, a * z1], [0, 1.9], { rise: 0.07 * w, lift: 0.16 * w, paint: i === 1 ? 'patch' : 'body', both: true }); // lames, lapped like a tail's
  lame(k, T, [-a * 0.62, -a * 0.52], [1.1, 1.95], { rise: 0.19 * w, paint: 'accent', both: true });
  k.box([0.14 * w, 0.4 * w, a * 0.42], [0.58 * w, -0.06 * w, -a * 0.5], { paint: 'dark', both: true });
  k.detail(() => { for (const y of [0.1, -0.06, -0.22]) k.rod([0.68 * w, y * w, -a * 0.24], [0.6 * w, y * w, -a * 0.8], 0.05 * w, { seg: 5, paint: 'metal', both: true }); });

  // Its great ram: a cylinder on the thigh, its rod to a lug on the shin.
  const P = [0, -1.0 * w, -a * 0.22], lug = [0, -0.86 * w, -b * 0.2], from = 1.7 * w;
  k.box([0.5 * w, 0.62 * w, 0.5 * w], [0, -0.72 * w, -a * 0.22], { paint: 'dark', both: false });
  const reachOf = (s) => { const c = Math.cos(s.leg.bend), d = Math.sin(s.leg.bend), y = lug[1] * c - lug[2] * d - P[1], z = -a + lug[1] * d + lug[2] * c - P[2]; RAM.turn[0] = Math.atan2(y, -z); RAM.long = hypot2(y, z); return RAM; };
  const [, lz] = [0, -a * 0.8]; // drawn as if it reached straight ahead, this far
  joint(k, P, (s) => reachOf(s), () => {
    k.rod(P, [0, P[1], P[2] - from], 0.25 * w, { seg: 10, paint: 'dark' });
    k.rod([0, P[1], P[2] - from + 0.16 * w], [0, P[1], P[2] - from - 0.05 * w], 0.31 * w, { seg: 10, paint: 'accent' });
    joint(k, P, (s) => { ROD.size[2] = reachOf(s).long / -lz; return ROD; }, () => k.rod([0, P[1], P[2] - 0.3], [0, P[1], P[2] + lz], 0.13 * w, { seg: 8, paint: 'metal' }));
  });

  joint(k, [0, 0, -a], (s) => { SHIN.turn[0] = s.leg.bend; return SHIN; }, () => k.turned(([x, y, z]) => [x, y, z - a], () => {
    // The knee: what is shot at. A drum wide of the leg, a lamp in a dark ring on either end of it, and a cap over the front.
    k.rod([-0.66 * w, 0, 0], [0.66 * w, 0, 0], 0.72 * w, { seg: 14, paint: 'dark' });
    rig.act('knee', {}, () => {
      for (const s of SIDES) {
        k.rod([s * 0.6 * w, 0, 0], [s * 0.94 * w, 0, 0], 0.92 * w, { r1: 0.8 * w, seg: 14, paint: 'accent' });
        k.rod([s * 0.9 * w, 0, 0], [s * 1.02 * w, 0, 0], 0.62 * w, { seg: 14, paint: 'dark' });
        k.rod([s * 1.0 * w, 0, 0], [s * 1.08 * w, 0, 0], 0.4 * w, { r1: 0.33 * w, seg: 14, paint: 'lamp' });
        for (const y of [-0.17, 0.17]) k.box([0.07 * w, 0.05 * w, 0.84 * w], [s * 1.08 * w, y * w, 0], { paint: 'dark', both: false, cut: 0 }); // its guard
        for (let i = 0; i < 6; i++) { const t = (i / 6) * TAU; k.rod([s * 0.9 * w, Math.sin(t) * 0.72 * w, Math.cos(t) * 0.72 * w], [s * 1.0 * w, Math.sin(t) * 0.72 * w, Math.cos(t) * 0.72 * w], 0.07 * w, { seg: 5, paint: 'metal' }); }
      }
      kneeCap(k, w, cut);
      k.box([0.5 * w, 0.1 * w, 0.62 * w], [0, 0.98 * w, 0.02], { paint: 'lamp', both: false, cut: 0 });
    });
    rig.act('knee', { when: 'gone' }, () => { // the drum split open, its spokes and cables out
      for (const s of SIDES) {
        k.rod([s * 0.62 * w, 0, 0], [s * 0.78 * w, 0.03, 0.04], 0.7 * w, { r1: 0.55 * w, seg: 9, paint: 'soot' });
        for (let i = 0; i < 5; i++) { const t = i * 1.31 + s; k.box([0.09 * w, 0.42 * w, 0.24 * w], [s * (0.76 + 0.05 * Math.sin(i * 7)) * w, Math.sin(t) * 0.55 * w, Math.cos(t) * 0.55 * w], { paint: i % 2 ? 'dark' : 'accent', both: false, rot: [t, 0, s * 0.5], cut: 0 }); }
      }
      for (let i = 0; i < 4; i++) k.rod([(i - 1.5) * 0.3 * w, 0.5 * w, 0], [(i - 1.5) * 0.44 * w, (0.95 + 0.2 * Math.sin(i * 9)) * w, (0.4 - i * 0.24) * w], 0.05 * w, { seg: 5, paint: 'metal' });
    });
    // The shin: a greave that swells under the knee, open behind where the strut runs.
    const swell = cut === 'greave' ? 1.25 : cut === 'blade' ? 0.82 : 1;
    const G = k.hull([bone(-b * 0.66, 0.42, 0.4, 0.34), bone(-b * 0.5, 0.52 * swell, 0.6 * swell, 0.42), bone(-b * 0.24, 0.66 * swell, 0.86 * swell, 0.52), bone(-0.62 * w, 0.44, 0.5, 0.42)], { section: 'belt', ends: ['dark', 'dark'], paint: (z, s) => (Math.abs(s) > 4 ? 'dark' : 'body') });
    lame(k, G, [-b * 0.34, -b * 0.12], [0, 1.9], { rise: 0.14 * w, lift: 0.08 * w, paint: 'body', both: true });
    lame(k, G, [-b * 0.49, -b * 0.35], [0, 1.9], { rise: 0.13 * w, lift: 0.07 * w, paint: 'patch', both: true });
    lame(k, G, [-b * 0.62, -b * 0.5], [0, 1.9], { rise: 0.12 * w, lift: 0.06 * w, paint: 'body', both: true });
    lame(k, G, [-b * 0.44, -b * 0.4], [0.2, 1.8], { rise: 0.2 * w, lift: 0.18 * w, paint: 'accent', both: true });
    lame(k, G, [-b * 0.4, -b * 0.18], [2.2, 3.6], { rise: 0.06 * w, paint: 'patch', both: true });
    k.box([0.44 * w, 0.4 * w, 0.4 * w], [0, -0.66 * w, -b * 0.2], { paint: 'dark', both: false }); // the ram's lug
    k.detail(() => {
      k.rod([0.56 * w * swell, 0.4 * w, -b * 0.14], [0.36 * w, 0.42 * w, -b * 0.64], 0.05 * w, { seg: 5, paint: 'dark', both: true });
      for (let i = 0; i < 8; i++) k.box([0.34 * w, 0.05, 0.05], [0, -0.41 * w, -b * (0.3 + i * 0.045)], { paint: 'metal', cut: 0, both: false }); // rungs up its back
      for (const z of [0.27, 0.33, 0.39]) k.box([0.06, 0.09, 0.2], [0.68 * w * swell, -0.02, -b * z], { paint: 'vein', cut: 0, both: true });
    });
    k.rod([0, 0, -b * 0.6], [0, 0, -b * 0.7], 0.46 * w, { r1: 0.4 * w, seg: 12, paint: 'dark' });
    // The ankle strut, and the foot on the end of it.
    joint(k, [0, 0, -b], (s) => { STRUT.slide[2] = -s.leg.strut / UNIT; return STRUT; }, () => {
      k.rod([0, 0, -b + 0.2], [0, 0, -b * 0.62 + S], 0.27 * w, { seg: 12, paint: 'metal' });
      k.rod([0, 0, -b + 0.55 * w], [0, 0, -b + 0.2 * w], 0.36 * w, { r1: 0.46 * w, seg: 12, paint: 'dark' });
      for (const s of SIDES) k.rod([s * 0.4 * w, 0, -b + 0.34 * w], [s * 0.3 * w, 0, -b * 0.7 + S], 0.08 * w, { seg: 7, paint: 'metal' });
      joint(k, [0, 0, -b], (s) => { FOOT.turn = s.leg.foot; return FOOT; }, () => k.turned(([x, y, z]) => [x, -z, y - b], () => foot(k, reach / UNIT, sole / UNIT, w, cut)));
    });
  }));
}
const RAM = { turn: [0, 0, 0], long: 1 }, ROD = { size: [1, 1, 1] }, SHIN = { turn: [0, 0, 0] }, STRUT = { slide: [0, 0, 0] }, FOOT = { turn: null };

/** The knee's cap: a prow over the joint. */
function kneeCap(k, w, cut) {
  const row = (z, hw, t, u, y) => [z * w, hw * w, t * w, u * w, 0, y * w];
  const shape = {
    arch: [row(-0.95, 0.44, 0.16, 0.14, 0.72), row(-0.4, 0.64, 0.3, 0.2, 0.78), row(0.5, 0.56, 0.4, 0.2, 0.84), row(1.35, 0.16, 0.16, 0.14, 1.3), row(1.8, 0.04, 0.05, 0.05, 1.62)], // a horn over the thigh
    greave: [row(-1.0, 0.5, 0.2, 0.14, 0.72), row(-0.35, 0.86, 0.44, 0.2, 0.76), row(0.45, 0.8, 0.44, 0.2, 0.78), row(0.95, 0.4, 0.2, 0.14, 0.72)],
    blade: [row(-1.3, 0.12, 0.12, 0.12, 0.76), row(-0.5, 0.5, 0.26, 0.18, 0.78), row(0.4, 0.46, 0.3, 0.18, 0.8), row(1.1, 0.12, 0.14, 0.12, 0.92)],
  }[cut];
  const h = k.hull(shape, { section: 'belt', paint: (z, s) => (Math.abs(s) < 1.4 ? 'body' : 'patch'), ends: ['dark', 'dark'] });
  lame(k, h, [-0.36 * w, 0.44 * w], [1.2, 3], { rise: 0.08 * w, paint: 'accent', both: true });
}

/** A foot under its ankle at the origin, its sole `sole` down: toes with claws round a hub, `reach` out. */
function foot(k, reach, sole, w, cut) {
  const f = -sole, toes = cut === 'greave' ? 5 : 4, wide = cut === 'greave' ? 1.15 : 1;
  k.drum([0, 0], [[f, 0.66 * w, 0.66 * w, 'dark'], [f + 0.16 * w, 0.72 * w, 0.72 * w, 'dark'], [-0.04 * w, 0.46 * w, 0.46 * w, 'metal'], [0.3 * w, 0.4 * w, 0.4 * w, 'dark'], [0.42 * w, 0.2 * w, 0.2 * w, 'dark'], [0.42 * w, 0.01, 0.01, 'dark']], { both: false, seg: 12, stand: [0, 0] });
  for (let i = 0; i < toes; i++) stand(k, [0, 0, 0], [0, (i / toes) * TAU + (toes === 4 ? TAU / 8 : 0), 0], () => {
    const t = (z, hw, top, y0 = f) => [[-hw * wide, y0, z], [hw * wide, y0, z], [hw * wide * 0.72, top, z], [-hw * wide * 0.72, top, z]];
    const h = solid(k, [t(-reach * 0.78, 0.26 * w, f + 0.26 * w), t(-reach * 0.5, 0.32 * w, f + 0.5 * w), t(-0.2 * w, 0.26 * w, f + 0.72 * w)], { ends: ['dark', null], paint: 'body' });
    plate(k, h.face(1, 2), [0.1, 0.9], [0.1, 0.9], { paint: 'patch', rise: 0.05 * w });
    solid(k, [[[-0.05 * w, f - 0.02, -reach], [0.05 * w, f - 0.02, -reach], [0.04 * w, f + 0.04 * w, -reach], [-0.04 * w, f + 0.04 * w, -reach]], t(-reach * 0.74, 0.29 * w, f + 0.34 * w, f - 0.02)], { paint: 'dark', ends: ['dark', 'dark'] }); // its claw
    pipe(k, [0, 0.1 * w, -0.36 * w], [0, f + 0.44 * w, -reach * 0.56], 0.08 * w, { n: 6, paint: 'metal' });
  });
}

/** `design` with the cheap drawing of it for far off. */
export const withFar = (design) => Object.freeze({ ...design, far: { ...design, id: `${design.id}-far`, plain: true } });
/** What leg `id` of a walker is, as render/warship.js builds it: one drawing for all of its legs. */
export const legDesign = (plan, cut) => withFar({
  id: `walker-${plan.id}-leg`, name: `${plan.name}'s leg`, unit: UNIT, length: plan.legs.thigh + plan.legs.shin,
  fittings: [{ name: 'knee', kind: 'knee', at: [0, 0, -plan.legs.thigh], normal: [0, 1, 0], size: [plan.legs.knee * 2, plan.legs.knee * 2], wound: { at: [0, 0, -plan.legs.thigh], out: [0, 1, 0], r: plan.legs.knee * 1.5, long: 13, smoke: 60 } }],
  engined: false, scars: [], soot: [{ at: [0, 9, -plan.legs.thigh], r: 12, scuff: 1 }], look: { ...LOOK, paints: WALKER_PAINTS[plan.side] },
  rest: { leg: { bend: -1.9, strut: 0, foot: [0, 0, 0] } },
  travel: { bend: [cut === 'greave' ? -2.3 : -2.5, -0.5], strut: [-plan.legs.strut, plan.legs.strut] },
  stateOf: ({ bend, strut }) => ({ leg: { bend, strut, foot: [0, 0, 0] } }),
  draw: (k, rig) => drawLeg(k, rig, plan.legs, cut),
});
