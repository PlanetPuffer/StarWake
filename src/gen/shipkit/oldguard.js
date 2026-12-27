// The old guard's ship, the Compass (docs/superpowers/specs/2026-12-27-old-guard-design.md): a lance of a hull with the rail driver
// along its keel, and four long blades hinged on a collar behind the cockpit, swept back round one great engine like the feathers
// of an arrow. Those are his shield: as he holds the post (`act`, sim/oldguard.js) they swing out and forward on the collar, and each
// fans open into three, a compass star with the ship's head through the middle. Three swarm launchers ride round the engine, their
// lids open as `spin` says, and a rack of flares lies on either side of it. Drawn half `grown` over by the living hull, as you duel
// him, or as he is once it has let him go.
import { FOLD, boss, bowed, canopy, cord, ease, flareRack, lamp, launcher, mended, mix, petals, pod, railDriver, rib, scales, seam, thorn, tile, turnTo, vents, weld } from './oldguardparts.js';

const COLLAR = -0.12, OUT = 0.56;                 // where the blades hinge, along the hull and out from its middle
const LEAN = 0.92;                               // how far they stand out, flying
const LONG = 3.05;
const FLAT = { upper: 0.42, lower: 0.25 }, EVEN = 0.76; // how far over or under the level each lies, flying (the lower ones flatter, or they hang like legs) and opened
const WIDE = [[0, 0.36], [0.5, 0.64], [1.5, 0.47], [2.35, 0.3], [LONG, 0.02]]; // a blade's half width, along it
const wide = (d) => { let i = 0; while (i < WIDE.length - 2 && d > WIDE[i + 1][0]) i++; const [a, b] = [WIDE[i], WIDE[i + 1]]; return mix(a[1], b[1], (d - a[0]) / (b[0] - a[0])); };

/** His ship drawn into `k` (kit.js) at its size in the game, half `grown` over or not; returns what raiders.js asks of a role. */
export function drawOldGuard(k, { grown }) {
  k.place([0, 0, 0], SIZE, () => compass(k, grown));
}
/** Its size: the units it is drawn in, in the world's; and where his gun's shots leave, in those. */
const SIZE = 0.82, GUN = [0, -0.31, -3.9];
export const MOUTH = Object.freeze(GUN.map((v) => v * SIZE));

function compass(k, grown) {
  // The hull: a drawn nose, the cockpit well forward, a waist behind the collar.
  const body = k.hull([[-4.0, 0.012, 0.012, 0.012, 0, -0.1], [-3.4, 0.09, 0.07, 0.06, 0, -0.08], [-2.7, 0.2, 0.13, 0.14, 0, -0.04], [-1.7, 0.4, 0.28, 0.24, 0, 0.04], [-0.75, 0.54, 0.38, 0.32, 0, 0.06], [0.3, 0.56, 0.4, 0.38, 0, 0.03], [1.2, 0.5, 0.36, 0.36, 0, 0], [1.6, 0.5, 0.38, 0.38, 0, 0]],
    { section: FOLD, smooth: true, steps: 3, cuts: [-3.1], ends: ['accent', 'dark'], paint: (z, s) => (z < -3.1 ? 'accent' : s > 5.2 ? 'dark' : 'body') });
  k.plate(body, [-2.86, -2.2], [-3.4, 3.4], { rise: 0.012, paint: 'patch' });
  k.plate(body, [-2.2, -2.12], [-3.6, 3.6], { rise: 0.018, paint: 'accent' });
  canopy(k, [[-2.25, 0.05, 0.03, 0.08, 0, 0.12], [-1.8, 0.2, 0.2, 0.1, 0, 0.2], [-1.3, 0.24, 0.27, 0.1, 0, 0.28], [-0.72, 0.16, 0.14, 0.1, 0, 0.42]], [-1.84, -1.32]);
  for (const [z0, z1, paint, s] of [[-1.9, -1.3, 'patch', 2.1], [-1.84, -1.1, 'body', 3.0]]) tile(k, (u, v, off) => body.at(mix(z0, z1, v), mix(s + 0.1, 3.8, u), off), { nu: 3, nv: 3, rise: 0.02, lift: 0.045, paint, both: true });

  // Strakes: the hull's edge carried out from the nose to the blades' roots, over the intakes.
  k.wing([[0.3, 0.06, -2.55, -0.3, 0.1], [0.52, 0.05, -1.75, -0.3, 0.1], [0.8, 0.02, -1.02, -0.36, 0.05]], { paint: (i, c, up) => (c < 0.2 ? 'accent' : up ? 'patch' : 'dark') });

  // The gun along the keel: a long fairing under the hull, open down its sides on the light between the rails.
  railDriver(k, { y: -0.31, z0: -3.8, z1: -0.6, w: 0.14, h: 0.11, gap: 0.065, yokes: [] });
  // Its cheeks: the keel's sides drawn out along the rails to a point, a brass line down each.
  k.box([0.07, 0.3, 1.5], [0.15, -0.33, -2.95], { nose: [0.4, 0.3], cut: 0.02 });
  k.box([0.03, 0.07, 1.2], [0.192, -0.33, -2.84], { paint: 'accent', nose: [0.5, 0.5], cut: 0 });
  const keel = k.hull([[-2.72, 0.12, 0.14, 0.12, 0, -0.34], [-2.3, 0.18, 0.28, 0.19, 0, -0.38], [-0.4, 0.28, 0.3, 0.26, 0, -0.38], [0.7, 0.22, 0.26, 0.18, 0, -0.34], [1.5, 0.1, 0.2, 0.05, 0, -0.3]], { section: 'block', smooth: true, steps: 2, paint: 'patch', ends: ['dark', 'patch'] });
  vents(k, keel, [-1.95, -0.6], [2.12, 2.88], 7, { well: 'lamp', slat: 'body', both: true });
  k.plate(keel, [-0.42, 0.5], [2.1, 2.9], { rise: 0.03, paint: 'body', both: true });
  k.plate(keel, [-2.2, -2.08], [0.8, 5], { rise: 0.02, paint: 'accent', both: true });

  // The collar the blades hinge on: a broad band of midnight between two of brass.
  for (const [z0, z1, o, paint] of [[-0.28, 0.28, 0.055, 'patch'], [-0.35, -0.26, 0.075, 'accent'], [0.26, 0.35, 0.075, 'accent']]) k.hull([z0, z1].map((z) => [COLLAR + z, 0.55 + o, 0.39 + o, 0.36 + o, 0, 0.04]), { section: FOLD, paint });

  // The intakes on its flanks, between the blades, and its spine with the lamp in it.
  const mouth = k.hull([[-1.02, 0.1, 0.13, 0.15, 0.56, -0.05], [-0.88, 0.14, 0.17, 0.19, 0.57, -0.05], [0.2, 0.16, 0.18, 0.19, 0.58, -0.02], [1.1, 0.14, 0.14, 0.14, 0.56, 0]], { section: 'block', both: true, ends: ['soot', 'body'], cuts: [-0.88], paint: (z) => (z < -0.88 ? 'accent' : 'body') });
  k.detail(() => { for (const y of [-0.06, 0.06]) k.box([0.18, 0.02, 0.1], [0.56, y - 0.05, -1.01], { paint: 'metal', cut: 0 }); });
  k.plate(mouth, [-0.8, -0.5], [2.15, 2.85], { rise: 0.02, paint: 'patch', both: true });
  const spine = k.hull([[-0.72, 0.1, 0.1, 0.1, 0, 0.44], [-0.3, 0.19, 0.17, 0.1, 0, 0.44], [1.0, 0.2, 0.15, 0.1, 0, 0.4], [1.75, 0.2, 0.14, 0.1, 0, 0.4]], { section: 'block', paint: 'body' });
  k.plate(spine, [0.42, 1.07], [-0.8, 0.8], { rise: 0.012, paint: 'soot' });
  k.detail(() => { for (let i = 0; i < 5; i++) k.plate(spine, [0.46 + i * 0.12, 0.53 + i * 0.12], [-0.8, 0.8], { rise: 0.018, lift: 0.05, paint: 'metal' }); });
  lamp(k, [0, 0.62, 0.02], 0.155, 0.59);

  // The engine: one great one, broad and low, its housing drawn out of the hull, a nozzle of plates round it.
  const W = 0.6, H = 0.47, house = k.hull([[0.7, 0.5, 0.3, 0.32], [1.2, 0.62, 0.46, 0.46], [1.6, 0.65, 0.49, 0.48], [2.1, 0.55, 0.43, 0.41]], { section: FOLD, smooth: true, steps: 3, ends: ['body', 'soot'], paint: (z, s) => (s > 5.2 ? 'dark' : 'body') });
  for (const [z, paint] of [[1.14, 'patch'], [1.58, 'patch']]) k.plate(house, [z, z + 0.46], [1.5, 3.9], { rise: 0.025, lift: 0.06, paint, both: true });
  k.bell([0, 0, 2.66], W * 0.92, H * 0.92, { both: false, seg: 20, long: 1.0, depth: 0.95, petals: 'dark' });
  petals(k, [0, 0, 2.08], W * 0.98, H * 0.98, { count: 16, long: 0.52, paint: ['dark', 'body'] });
  // Three swarm launchers round it, one down the spine and one along either side, their faces clear of what is before them.
  for (const [x, y] of [[0, 0.68], [0.84, 0.03], [-0.84, 0.03]]) launcher(k, [x, y], [1.72, 0.62], 0.25, x ? 'body' : 'patch');
  // And his flares, low on the engine's shoulders.
  flareRack(k, (u, v, off) => house.at(mix(1.16, 1.98, v), mix(4.15, 5.05, u), off), [0.8, -0.6, 0]);

  // The blades: two a side, each a spine and two leaves under it that fan out as it opens.
  const hung = {};
  for (const [name, way] of [['upper', 1], ['lower', -1]]) {
    const a = way * FLAT[name], r = [Math.cos(a), Math.sin(a), 0], t = [-Math.sin(a), Math.cos(a), 0], cl = Math.cos(LEAN), sl = Math.sin(LEAN);
    const dir = [r[0] * sl, r[1] * sl, cl], fore = [r[0] * cl, r[1] * cl, -sl], out = t.map((v) => v * way), pin = [r[0] * OUT, r[1] * OUT, COLLAR];
    const put = (d, w, h) => pin.map((p, i) => p + dir[i] * d + fore[i] * w + out[i] * h);
    const at = (d, w, off = 0) => put(d, w * wide(d), 0.05 + 0.08 * (1 - w * w) * Math.min(1, wide(d) * 1.8) + off);
    const under = (d, w, off = 0) => put(d, w * wide(d), -0.02 + 0.08 * (1 - w * w) * Math.min(1, wide(d) * 1.8) - off);
    // The lug on the collar and its pin.
    const q0 = [r[0] * 0.44, r[1] * 0.44, COLLAR - 0.3], q1 = [r[0] * 0.44, r[1] * 0.44, COLLAR + 0.34];
    k.hull([[-1.0, 0.03, 0.03, 0.03, r[0] * 0.5, r[1] * 0.62], [-0.5, 0.18, 0.15, 0.15, r[0] * 0.5, r[1] * 0.6], [0.3, 0.24, 0.19, 0.19, r[0] * 0.52, r[1] * 0.6], [1.1, 0.03, 0.03, 0.03, r[0] * 0.5, r[1] * 0.7]].map(([z, ...v]) => [COLLAR + z, ...v]), { section: 'round', smooth: true, steps: 3, both: true });
    for (const z of [-0.3, 0.26]) k.rod([q0[0], q0[1], COLLAR + z - 0.03], [q0[0], q0[1], COLLAR + z + 0.09], 0.2, { paint: 'accent', both: true, seg: 10 });
    const b = way * EVEN, OPEN = turnTo([dir, out], [[Math.cos(b) * 0.98, Math.sin(b) * 0.98, -0.2], [-0.2 * Math.cos(b), -0.2 * Math.sin(b), -0.98]]);
    const swing = (s) => { const open = ease(s.act), fly = (0.2 * s.brake - 0.24 * s.boost - 0.12 * s.roll + 0.1 * s.yaw) * (1 - open); return fly; };
    k.move(pin, (s) => { const q = swing(s); const o = ease(s.act); return { turn: t.map((v, i) => v * q + OPEN[i] * o) }; }, (part) => {
      hung[name] = { part, at, out };
      const D = [0.02, 0.5, 1.0, 1.5, 2.0, 2.5, LONG], W = [-1, -0.55, 0, 0.55, 1];
      bowed(k, at, under, D, W, (i, j) => (j === 4 || j === 9 || i >= 5 ? 'accent' : 'patch'));
      for (const side of [-1, 1]) for (const [d0, d1, q0, paint] of [[1.78, 2.42, 0.22, 'body'], [1.12, 1.84, 0.16, 'body'], [0.46, 1.18, 0.15, 'body']])
        tile(k, (u, v, off) => at(mix(d0, d1, v) + 0.16 * u - 0.1, side * mix(q0, 0.86, u), off), { nu: 2, nv: 2, rise: 0.02, lift: 0.05, paint, both: true });
      // A brass spine down it, a lit boss at its broadest.
      k.drape([0.1, 0.7, 1.5, 2.36].map((d, i) => { const w = [0.05, 0.06, 0.05, 0.02][i]; return [put(d, -w, 0.13), put(d, 0, 0.21 - 0.015 * i), put(d, w, 0.13), put(d, 0, 0.03), put(d, -w, 0.13)]; }), { paint: 'accent', both: true, ends: ['accent', 'accent'] });
      boss(k, at(0.86, 0, 0.03), out, 0.17);
      k.detail(() => { for (const w of [-0.5, 0.5]) k.rod(under(0.3, w, 0.01), under(2.1, w, 0.01), 0.03, { r1: 0.018, paint: 'metal', both: true, seg: 5 }); seam(k, [0.4, 1.2, 2.0].map((d) => under(d, 0, 0.015)), 0.05, { both: true, way: out.map((c) => -c) }); });
      for (const side of [-1, 1]) k.move(put(0.12, 0, -0.03), (s) => { const f = side * 0.6 * ease(s.act, 0.35, 1); return { turn: out.map((v) => v * f) }; }, () => {
        const h = side > 0 ? -0.05 : -0.1, leaf = (d, w, o) => put(d, w * wide(d * 1.45) * 1.02, h + 0.07 * (1 - w * w) * Math.min(1, wide(d) * 1.8) + o), dl = [0.1, 0.5, 1.4, 1.95, 2.06];
        bowed(k, (d, w) => leaf(d, w, 0.018), (d, w) => leaf(d, w, -0.018), dl, [-1, 0, 1], (i, j) => (j === 2 || j === 5 || i === 3 ? 'accent' : 'patch'));
        k.rod(put(0.12, 0, 0.04), put(0.12, 0, h - 0.02), 0.1, { paint: 'dark', both: true, seg: 8 });
        // The undermost leaf's underside is what is seen from below: a frame on it, and two plates.
        if (side < 0) for (const e of [-1, 1]) for (const [d0, d1] of [[1.0, 1.72], [0.42, 1.06]]) tile(k, (u, v, off) => leaf(mix(d0, d1, v) + 0.1 * u, e * mix(0.14, 0.8, u), -0.018 - off), { nu: 1, nv: 2, rise: 0.012, lift: 0.035, both: true });
      });
    }, { far: true });
  }
  mended(k, (u, v, off) => body.at(mix(0.32, 0.86, v), mix(1.2, 2.5, u), off));
  if (grown) taken(k, body, hung);
  else {
    const { part, at, out } = hung.upper, left = (p) => [-p[0], p[1], p[2]];
    weld(k, (u, v, off) => body.at(u, -v, off), [[-1.95, 2.2], [-1.4, 1.7], [-0.95, 2.6], [-0.55, 2.1]], [-0.7, 0.7, 0]);
    k.ride(part, true, () => weld(k, (u, v, off) => left(at(u, v, off + 0.05)), [[0.4, -0.7], [0.95, 0.35], [1.5, -0.45], [2.2, 0.3]], left(out)));
  }
}

/** What the living hull has of him: his left flank, and the two blades on it. */
function taken(k, body, hung) {
  scales(k, (u, v, off) => body.at(mix(-2.1, 1.4, u), -mix(1.2, 5.2, v), off + 0.03), { rows: 4, cols: 2, way: [-1, 0.4, 0], seed: 5, edge: (v) => 0.92 + 0.08 * Math.sin(v * 7), from: (v) => 0.06 + 0.07 * Math.sin(v * 8 + 1), lift: 0.06 });
  cord(k, [[-0.3, 0.24, -1.9], [-0.24, 0.42, -1.72], [-0.06, 0.52, -1.5], [0.12, 0.5, -1.36]], 0.07, 0.02);
  cord(k, [[-0.32, 0.1, -1.95], [-0.24, 0.1, -2.35], [-0.12, 0.09, -2.8], [-0.02, 0.05, -3.2]], 0.07, 0.02);
  for (const [z, w] of [[1.24, 0.16], [1.72, 0.16]]) rib(k, [[-0.1, 0.52, z - 0.08], [-0.4, 0.46, z - 0.04], [-0.62, 0.24, z], [-0.72, 0.0, z + 0.04], [-0.6, -0.28, z + 0.08]], w, 0.1, [-0.7, 0.7, 0]);
  for (const [x, y, z, r] of [[-0.42, 0.36, -0.86, 0.12], [-0.46, 0.36, 0.55, 0.14]]) pod(k, [x, y, z], r);
  for (const [name, seed] of [['upper', 6], ['lower', 8]]) {
    const { part, at, out } = hung[name], left = (p) => [-p[0], p[1], p[2]], way = left(out);
    k.ride(part, true, () => {
      scales(k, (u, v, off) => left(at(mix(0.2, 2.62, u), mix(-1, 1, v), off + 0.045)), { rows: 4, cols: 2, way, seed, lift: 0.075 });
      for (const [d, w, l, r] of [[1.9, 1, 0.5, 0.1], [1.4, 1, 0.5, 0.1], [1.7, -1, 0.5, 0.1]]) { const p = left(at(d, w * 0.9, 0.02)), q = left(at(d + l, w * 1.9, 0.1)); thorn(k, p, q, r); }
      if (name === 'lower') rib(k, [0.55, 1.2, 2.0].map((d) => left(at(d, 0, -0.24))), 0.24, 0.09, way.map((c) => -c), 'skin');
      pod(k, left(at(0.95, 0.1, 0.07)), 0.13);
    });
  }
}
