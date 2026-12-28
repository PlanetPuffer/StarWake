// The two navies' command crawlers (the ground war's design, section 7c; vehicleparts.js has their state's dials): four times a tank's length, on the
// game's own pods or lift fans, and what can be shot off them parts of their own, by the names in their `parts`. Each turns its flak by turret 0 (and the Compact's second by 1), then its quick guns, right and left.
// Game units; -z is the front.
import { TAU, ngon, slab, stack, stand } from './groundparts.js';
import { flakTurret, pods } from './breakers.js';
import { folded } from './lances.js';
import { lifts, posed, tracker, trackerAt, yaws } from './vehicleparts.js';

const STILL = posed(() => {});

/** A rack of six flares, its tubes leaning out, on the right flank at `at`, `u` big, or on the left as its mirror image: a part to be shot off. */
function flares(b, at, u, left) {
  const [x, y, z] = at, draw = () => b.move(at, STILL, () => {
    const { box, rod } = b;
    box([1.9 * u, 1.5 * u, 6 * u], at, { rot: [0, 0, 0.5], cut: 0.3 * u, paint: 'dark', both: false }); box([1.4 * u, 0.5 * u, 6.4 * u], [x - 0.5 * u, y + 0.8 * u, z], { rot: [0, 0, 0.5], cut: 0.14 * u, paint: 'accent', both: false });
    for (let i = 0; i < 6; i++) { const q = z + (i - 2.5) * 0.95 * u; rod([x + 0.2 * u, y - 0.1 * u, q], [x + 1.7 * u, y + 0.8 * u, q], 0.36 * u, { both: false, seg: 8, paint: 'metal' }); rod([x + 1.6 * u, y + 0.74 * u, q], [x + 1.8 * u, y + 0.86 * u, q], 0.24 * u, { both: false, seg: 8, paint: 'lamp' }); }
  }, { far: true, name: left ? 'flares-left' : 'flares' });
  if (left) b.mirrored(draw); else draw();
}
/** Where a rack's middle mouth is, for one at `at`, `u` big. */
const mouthOf = ([x, y, z], u) => [x + 1.8 * u, y + 0.86 * u, z];

// ---------- the Hegemony's: six pods, a plough, a bridge with its sensors laid back against it ----------

const IRON = { flak: { at: [0, 9.4, -14.6], u: 1.6 }, quick: { x: 7.4, y: 20.5, z: 3.6, u: 2.1 }, flares: { at: [7.8, 15.6, 13.4], u: 1.25 }, pods: [-20.5, -4.6, 11.4], out: 11.2 };
/** One of its slabs of sensors, on both sides: a dark plate leant back against the bridge, a rim of armour, two thin lines of light. */
const cells = (b, [x, y, z], turn) => { for (const s of [1, -1]) stand(b, [s * x, y, z], [-0.34, -s * turn, 0], () => { b.box([6.4, 5.6, 1], [0, 0, 0], { both: false, paint: 'patch', cut: 0.4 }); b.bl([5.4, 4.6, 0.4], [0, 0, -0.5], { paint: 'dark', both: false }); for (const v of [-1.3, 1.3]) b.bl([4.6, 0.34, 0.3], [0, v, -0.76], { paint: 'lamp', both: false }); }); };
function iron(b) {
  const { hull, plate, box, bl, pair, vent, rod, drum, row, detail, hose } = b, u = 2.1, X = IRON.out;
  for (const z of IRON.pods) rod([5, 4.6, z], [X - 1.5, 4.4, z], 1.7, { both: true, seg: 10 });
  pods(b, { at: IRON.pods, X, u, raised: [1] });
  const h = hull([[-27, 6, 2, 2, 0, 7], [-23, 7.8, 4, 3.4, 0, 7.4], [21, 8, 4.2, 3.4, 0, 7.4], [26, 6.6, 3, 2.6, 0, 7.6]], { section: 'belt', steps: 2, ends: ['dark', 'dark'] });
  for (const z of [[-26, -22], [-21.6, -17], [-16.6, -12], [13, 17], [17.4, 21]]) plate(h, z, [0, 2.8], { rise: 0.18, lift: 0.4, both: true });
  // The plough, its teeth, two search lamps over it.
  pair((s) => slab(b, [[-36, 1.6], [-33, 0.4], [-29.6, 1.4], [-28.4, 10.4], [-30.4, 11.6], [-32.4, 6.4]], s * 0.06, s * 14.6, { paint: 'body', ends: ['patch', 'patch'] })); pair((s) => slab(b, [[-37.2, 2], [-32.6, 0.3], [-28.4, 1.4], [-27.4, 11.8], [-30, 12.6]], s * 14.6, s * 15.6, { paint: 'patch', ends: ['patch', 'patch'] }));
  for (const [x, p] of [[1.6, 'metal'], [4.4, 'accent'], [7.2, 'metal'], [10, 'accent'], [12.8, 'metal']]) box([1.5, 1.7, 5.6], [x, 2.1, -35], { paint: p, nose: [0.3, 0.3], cut: 0.2, both: true });
  box([3, 2.6, 7], [5, 7.4, -27.6], { paint: 'dark', cut: 0.4, both: true }); vent([14, 1.3], [0, 9.6, -30.9], { rot: [0.42, 0, 0], slats: 7, deep: 0.5 });
  for (const x of [8.6, 11]) { box([1.9, 1.5, 1.4], [x, 12.3, -29.6], { paint: 'dark', cut: 0.2, both: true }); bl([1.4, 1.0, 0.3], [x, 12.3, -30.4], { paint: 'lamp' }); }
  // Its decks: a flat lower one with a well for the gun, sloped casemates down either side, an engine house with six stacks.
  box([15, 3.2, 42], [0, 12.4, -1.5], { both: false, cut: 1.0, paint: 'dark' }); box([14, 0.7, 13], [0, 14.2, -14.4], { both: false, paint: 'patch', cut: 0.2 });
  for (const [i, z] of [-15, -8.4, -1.8, 4.8].entries()) { box([2.2, 4.6, 5.8], [7.9, 12.4, z], { rot: [0, 0, 0.3], cut: 0.5, paint: i % 2 ? 'patch' : 'body', both: true }); bl([0.3, 0.8, 3.4], [9.0, 12.9, z], { paint: 'lamp', rot: [0, 0, 0.3] }); bl([0.5, 1.6, 1.0], [8.7, 11.2, z + 3.3], { paint: 'accent' }); }
  box([14, 4.6, 11], [0, 14.2, 18.4], { both: false, cut: 1.0, nose: [0.9, 0.8], tail: [0.85, 0.6] }); bl([10, 0.6, 2.4], [0, 16.7, 15], { both: false, paint: 'accent' });
  for (const [x, z] of [[2.6, 17], [2.6, 21], [5.8, 19]]) { box([2.2, 5.4, 3], [x, 17.8, z], { rot: [-0.4, 0, 0], cut: 0.35, paint: 'dark', tail: [0.85, 0.85], both: true }); vent([1.4, 2.8], [x, 18.6, z + 1.6], { rot: [0.4, Math.PI, 0], slats: 4, deep: 0.3, frame: 'metal' }); }
  for (const z of [-12.6, 3.4]) vent([5, 2.4], [7.9, 7.4, z], { rot: [0, -Math.PI / 2, 0], slats: 5, deep: 0.7 });
  drum([3.8, 7.8], [[25.6, 2.2, 2, 'dark'], [28, 2.1, 1.9, 'metal'], [28, 1.7, 1.5, 'soot']], { seg: 12, both: true }); drum([3.8, 7.8], [[28, 1.7, 1.5, 'soot'], [26.4, 1.4, 1.2, 'fire', 0.5], [26.4, 0.001, 0.001, 'fire', 0.9]], { seg: 12, both: true });
  // The bridge: a stepped house, windows lit all round, two wings with a quick gun each, an armoured brow.
  box([12.5, 5.6, 12], [0, 16.4, 4.6], { both: false, cut: 0.8, nose: [0.9, 0.86] }); box([1.2, 4, 7], [6.4, 16.6, 4.6], { paint: 'patch', cut: 0.3, both: true }); for (const z of [1.6, 7.4]) bl([0.3, 0.8, 2.2], [7.1, 17, z], { paint: 'lamp' });
  box([16.5, 1.2, 5], [0, 19.4, 3.6], { both: false, paint: 'dark', cut: 0.3 });
  const house = (rows) => rows.map(([y, r]) => [y, ngon(8, r, 1.05, 1).map(([x, z]) => [x, z + 4.8])]);
  stack(b, house([[19.6, 5.6], [21.0, 6.0], [22.6, 6.4]]), { paint: (i) => (i ? 'lamp' : 'patch'), ends: ['dark', 'dark'] });
  stack(b, house([[22.5, 7.3], [23.7, 7.3], [25.3, 4.8]]), { paint: (i) => (i ? 'body' : 'accent'), ends: ['dark', 'patch'] });
  detail(() => { for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * TAU; bl([0.7, 1.9, 0.5], [Math.sin(a) * 6.45, 21.8, 4.8 - Math.cos(a) * 6.15], { both: false, rot: [0, -a, 0], paint: 'dark' }); } });
  // Its ears: four slabs of sensors laid back against it at its corners, a stump of armour between them; no mast.
  box([7, 4.4, 7.4], [0, 27, 5.4], { both: false, cut: 0.9, nose: [0.8, 0.8] }); box([7.6, 0.8, 4], [0, 29.4, 5.6], { both: false, paint: 'accent', cut: 0.2 }); bl([4.6, 1, 0.4], [0, 27.4, 1.6], { paint: 'lamp', both: false });
  for (const [z, turn] of [[2.4, 0.95], [9, 2.2]]) cells(b, [5.2, 27.2, z], turn);
  hose([[6.6, 14.8, -7.6], [6.2, 15.4, -4], [6.4, 15.6, 0.4]], 0.4, { paint: 'metal' }); row([-5.4, 14.7, -20.2], [5.4, 14.7, -20.2], 5, [1.1, 0.4, 0.7], 'lamp', { both: false });
  rod([0, 13.5, -13.4], [0, 15.1, -13.4], 5.2, { seg: 20, paint: 'metal' });
  b.place(IRON.flak.at, IRON.flak.u, () => flakTurret(b, 'flak'));
  for (const s of [1, -1]) { const { x, y, z, u: big } = IRON.quick; tracker(b, [s * x, y, z], big, undefined, s > 0 ? 1 : 2, s > 0 ? 'quick' : 'quick-left'); flares(b, IRON.flares.at, IRON.flares.u, s < 0); }
}

// ---------- the Compact's, the Citadel: a folded hull on four lift fans, a keep in three steps on its middle ----------

const HOVER = 1.9, W = 20, L = 37, D = 9.4;
const PALE = { fore: { z: -19, u: 0.95 }, aft: { z: 29, u: 0.7 }, quick: { x: 9.4, y: D + 4.6, z: -6 }, flares: { at: [17.4, D - 0.5, 4.4], u: 1.35 }, fans: [[13, 24, 6.2], [12.8, -15.6, 4.4]], whirl: 5 };
/** Armour in lapped courses over the hull `h`: `cuts` across it, between stations s0 and s1. */
const armour = (b, h, cuts, s0, s1, first = 0, rise = 0.34) => { for (let i = 0; i < cuts.length - 1; i++) b.plate(h, [cuts[i] * L, cuts[i + 1] * L - 0.5], [s0, s1], { rise, lift: rise * 1.7, both: true, paint: (i + first) % 3 === 1 ? 'patch' : 'body' }); };
/** What it rides on: four lit pads a side that hold it `HOVER` clear of the ground, a dark shoe over them, and skirts of armour hung before that. */
function shoe(b) {
  folded(b, { W: W * 0.9, L: L * 0.97, under: 1.0, top: 4.6, rows: [[-1, 0.5, 0.8], [-0.7, 0.72, 1], [-0.3, 0.92, 1], [0.8, 1, 1], [1, 0.9, 0.9]], o: { paint: () => 'dark' } });
  for (const [q, w] of [[-0.1, 0.99], [0.2, 1.03], [0.5, 1.03], [0.8, 1.0]]) { b.box([0.9, 4, L * 0.292], [W * w, 3.6, q * L], { paint: q === 0.2 ? 'patch' : 'body', cut: 0.4, both: true }); b.bl([0.5, 0.5, L * 0.28], [W * w - 0.5, 1.3, q * L], { paint: 'lamp' }); }
  for (const q of [-0.5, -0.04, 0.42, 0.84]) { b.box([W * 0.5, 1.4, L * 0.26], [W * 0.44, 0.6, q * L], { paint: 'dark', cut: 0.4, both: true }); b.bl([W * 0.42, 0.5, L * 0.2], [W * 0.44, -0.2, q * L], { paint: 'vein' }); }
}
/** A lift fan sunk in a square shoulder of armour, looked down into: blades over blue light, more of it under its foot. */
function fan(b, [x, z, r]) {
  const h = D * 0.98, u = 2.1;
  b.box([r * 2.3, h - 0.9 * u, r * 2.7], [x, (h + 0.9 * u) / 2, z], { cut: 0.42 * u, nose: [0.84, 0.72], tail: [0.86, 0.78], drop: [-0.12 * u, -0.06 * u] }); b.bl([r * 1.7, 0.5 * u, r * 2.0], [x, 0.8 * u, z], { paint: 'dark' }); b.bl([r * 1.3, 0.14 * u, r * 1.6], [x, 0.52 * u, z], { paint: 'vein' });
  b.box([0.5 * u, h * 0.42, r * 1.7], [x + r * 1.14, h * 0.56, z], { paint: 'patch', cut: 0.16 * u }); b.bl([0.16 * u, 0.2 * u, r * 0.9], [x + r * 1.14 + 0.26 * u, h * 0.6, z], { paint: 'lamp' });
  b.drum([x, 0], [[h - 0.3 * u, r * 0.98, r * 0.98, 'dark'], [h + 0.12 * u, r * 0.96, r * 0.96, 'patch'], [h + 0.12 * u, r * 0.8, r * 0.8, 'dark'], [h - 0.02 * u, r * 0.78, r * 0.78, 'vein'], [h - 0.02 * u, 0.001, 0.001, 'vein']], { seg: 22, both: true, stand: [0, z] });
  b.move([x, h, z], posed((turn, _, s) => { turn[1] = (s.time * PALE.whirl) % TAU; }), () => b.pair((s) => { // (each side's about its own middle)
    for (let i = 0; i < 4; i++) b.bl([r * 1.56, 0.1 * u, r * 0.3], [s * x, h + 0.03 * u, z], { rot: [0, (i * TAU) / 8 + 0.2, 0], paint: 'dark', both: false });
    b.drum([s * x, 0], [[h - 0.05 * u, r * 0.24, r * 0.24, 'patch'], [h + 0.16 * u, r * 0.2, r * 0.2, 'accent'], [h + 0.16 * u, 0.001, 0.001, 'accent']], { seg: 10, both: false, stand: [0, z] });
  }), {});
}
/** Its flak: a twin gun on a ring sunk in the deck at `z`, `u` big: a low wedge of a house, two broad square rails with the charge between, their ends cut square. It turns by turret `n`; `way` -1: it is drawn turned about, to look astern. */
function great(b, z, u, name, n, way = 1) {
  const y = D, { drum, move, plate, box, bl, rod } = b;
  drum([0, 0], [[y - 1.2, 7.4 * u, 7.4 * u, 'dark'], [y + 0.5 * u, 7.0 * u, 7.0 * u, 'patch'], [y + 0.5 * u, 6.0 * u, 6.0 * u, 'lamp'], [y + 0.3 * u, 5.8 * u, 5.8 * u, 'dark'], [y + 0.3 * u, 0.001, 0.001, 'dark']], { seg: 26, both: false, stand: [0, z] });
  drum([0, 0], [[y + 0.36 * u, 4.4 * u, 4.4 * u, 'metal'], [y + 0.5 * u, 4.2 * u, 4.2 * u, 'soot'], [y + 0.5 * u, 0.001, 0.001, 'soot']], { seg: 16, both: false, stand: [0, z] }); // the well it leaves
  move([0, y, z], yaws(n), () => {
    const h = folded(b, { W: 5.7 * u, L: 7 * u, z0: z + 0.6 * u, under: y + 0.4 * u, top: y + 4.2 * u, rows: [[-1, 0.62, 0.34], [-0.62, 0.86, 0.86], [-0.2, 1, 1], [0.6, 0.96, 1], [1, 0.72, 0.7]] });
    plate(h, [z - 4.2 * u, z - 0.6 * u], [0.08, 1.9], { rise: 0.24 * u, both: true, slant: 0.6 }); plate(h, [z - 0.2 * u, z + 2.6 * u], [0.08, 1.9], { rise: 0.24 * u, both: true, paint: 'patch' }); plate(h, [z + 3.2 * u, z + 4.4 * u], [-2.9, 2.9], { rise: 0.3 * u, paint: 'accent' });
    box([1.4 * u, 1.0 * u, 2 * u], [3 * u, y + 4.5 * u, z + 0.6 * u], { cut: 0.2 * u, paint: 'dark' }); bl([1.0 * u, 0.5 * u, 0.2 * u], [3 * u, y + 4.6 * u, z - 0.5 * u], { paint: 'lamp' });
    move([0, y + 2.3 * u, z - 5 * u], posed((turn, slide, st) => { turn[0] = way * st.turrets[n].pitch; slide[2] = way * 1.2 * st.turrets[n].kick; }), () => {
      const Y = y + 2.3 * u; box([8.4 * u, 2.6 * u, 2.2 * u], [0, Y, z - 6 * u], { both: false, paint: 'dark', cut: 0.5 * u });
      for (const x of [1.4, 3.0]) box([0.9 * u, 1.9 * u, 13 * u], [x * u, Y, z - 13 * u], { cut: 0.24 * u, both: true, paint: x > 2 ? 'body' : 'patch' });
      bl([0.8 * u, 0.9 * u, 12 * u], [2.2 * u, Y + 0.1 * u, z - 12.8 * u], { paint: 'vein' }); for (const q of [-9, -13, -17]) box([3.3 * u, 2.4 * u, 1.2 * u], [2.2 * u, Y, z + q * u], { paint: q === -17 ? 'accent' : 'dark', cut: 0.3 * u, both: true });
      rod([2.2 * u, Y, z - 19.8 * u], [2.2 * u, Y, z - 19.4 * u], 0.5 * u, { both: true, seg: 8, paint: 'vein' });
    });
  }, { far: true, name });
}
/** Where that gun turns, hinges and fires from, ahead or astern. */
const greatAt = ({ z, u }, way = 1) => ({ at: [0, D + 2.3 * u + HOVER, z], trunnion: 5 * u, muzzles: [2.2, -2.2].map((x) => [x * u, D + 2.3 * u + HOVER, z - way * 19.8 * u]) });
const BARRELS = [[0, 0], [0.7, 0.5], [-0.7, 0.5], [0.7, -0.5], [-0.7, -0.5]];
/** A quick gun let into its shoulder at (x, y, z), a part of its own: a round house half sunk in the armour, five short barrels in one shroud. It turns by turret `n`. */
function quick(b, x, y, z, name, n) {
  const { drum, rod, box, move } = b, Y = y + 1.7, o = { both: false };
  drum([x, 0], [[y - 1, 3.4, 3.4, 'dark'], [y + 0.5, 3.2, 3.2, 'accent'], [y + 0.6, 2.7, 2.7, 'dark'], [y + 0.6, 0.001, 0.001, 'soot']], { seg: 18, both: false, stand: [0, z] });
  move([x, y, z], yaws(n), () => {
    drum([x, 0], [[y + 0.6, 2.6, 2.6, 'dark'], [y + 1.3, 2.6, 2.6, 'body'], [y + 2.7, 1.9, 1.9, 'body'], [y + 3.1, 1.0, 1.0, 'patch'], [y + 3.1, 0.001, 0.001, 'patch']], { seg: 18, both: false, stand: [0, z] });
    box([1.6, 0.5, 0.9], [x, y + 2.9, z + 1.1], { paint: 'lamp', cut: 0.1, ...o });
    move([x, Y, z], lifts(n, 0.5), () => {
      rod([x, Y, z - 1.4], [x, Y, z - 4.4], 1.35, { ...o, seg: 10, paint: 'patch' }); rod([x, Y, z - 4.3], [x, Y, z - 4.9], 1.5, { ...o, seg: 10, paint: 'accent' });
      for (const [s, t] of BARRELS) rod([x + s, Y + t, z - 4.6], [x + s, Y + t, z - 8], 0.32, { ...o, seg: 7, paint: 'metal' });
    });
  }, { far: true, name });
}
/** One step of its command deck, a folded house: a band of glass under a brow round its front, and flat sensors let into its flanks. */
function step(b, { W, L, z0, y, h, glass = 0, panels = [], bow = 0.62 }) {
  const { box, bl, plate } = b, d = folded(b, { W, L, z0, under: y - 1.6, top: y + h, rows: [[-1, bow, 0.3], [-0.72, bow + 0.16, 0.86], [-0.4, 0.94, 1], [0.7, 1, 1], [1, 0.82, 0.8]] });
  plate(d, [z0 - L * 0.36, z0 + L * 0.2], [0.05, 1.9], { rise: 0.24, both: true, slant: 0.6, paint: 'patch' }); plate(d, [z0 + L * 0.28, z0 + L * 0.84], [0.05, 1.9], { rise: 0.24, both: true, slant: 0.6 });
  if (glass) { box([2 * W * (bow + 0.02), glass, 1.2], [0, y + h * 0.42, z0 - L * 0.95], { both: false, paint: 'lamp', cut: 0.2, tail: [1.1, 1] }); box([2 * W * (bow + 0.12), h * 0.3, 2.6], [0, y + h * 0.78, z0 - L * 0.9], { both: false, paint: 'accent', cut: 0.3 }); }
  for (const [q, l] of panels) { const at = [W * 0.93, y + h * 0.52, z0 + q * L], rot = [0, 0, 0.42]; box([0.9, h * 0.74, l + 1], at, { rot, paint: 'dark', cut: 0.2, both: true }); bl([0.5, h * 0.52, l], [at[0] + 0.36, at[1] + 0.16, at[2]], { rot, paint: 'vein' }); for (const e of [-0.25, 0.25]) bl([0.7, h * 0.6, 0.3], [at[0] + 0.4, at[1] + 0.16, at[2] + e * l], { rot, paint: 'dark' }); }
}
/** The crown of it: a low broad blade that leans back over the deck, sensors in both faces. */
function blade(b, z, y, l, h, w) { slab(b, [[z - l * 0.2, y], [z + l * 0.24, y + h], [z + l * 0.8, y + h], [z + l, y]], -w, w, { paint: 'body', ends: ['patch', 'patch'] }); b.bl([2 * w + 0.4, h * 0.44, l * 0.4], [0, y + h * 0.5, z + l * 0.5], { paint: 'vein', both: false }); b.bl([2 * w + 0.5, 0.6, l * 0.5], [0, y + h + 0.2, z + l * 0.52], { paint: 'accent', both: false }); }
/** Its bow: a brow over a slit of light, two great flat cheeks. */
const bow = (b, w, y, z) => { b.box([w * 1.7, 1.3, 1.6], [0, y, z], { both: false, paint: 'lamp', cut: 0.3 }); b.box([w * 2.1, 1.5, 4.4], [0, y + 1.6, z + 1.2], { both: false, paint: 'accent', cut: 0.4 }); b.box([w * 2, 1.6, 3], [0, y - 1.7, z + 0.5], { both: false, paint: 'dark', cut: 0.4 }); };
const citadel = (b) => b.turned(([x, y, z]) => [x, y + HOVER, z], () => {
  shoe(b);
  const h = folded(b, { W, L, under: 2.6, top: D, rows: [[-1, 0.4, 0.42], [-0.94, 0.52, 0.7], [-0.56, 0.8, 0.94], [-0.14, 0.98, 1], [0.5, 1, 1], [0.88, 0.9, 0.95], [1, 0.72, 0.7]], o: { paint: () => 'dark' } });
  armour(b, h, [-0.92, -0.7, -0.42, -0.14, 0.14, 0.42, 0.7, 0.97], 0.04, 1.95); armour(b, h, [-0.95, -0.6, -0.2, 0.2, 0.6, 0.97], 2.04, 2.96, 1); armour(b, h, [-0.95, -0.5, 0, 0.5, 0.97], 3.04, 3.94, 2);
  bow(b, 8, 6, -L + 0.4); b.plate(h, [-L * 0.74, -L * 0.68], [-2.96, 2.96], { rise: 0.6, paint: 'accent' });
  for (const at of PALE.fans) fan(b, at);
  step(b, { W: 15.4, L: 15.4, z0: 5, y: D, h: 5, panels: [[-0.3, 9], [0.42, 9]], bow: 0.8 }); step(b, { W: 11.4, L: 11, z0: 6, y: D + 5, h: 4, glass: 1.5, panels: [[0.1, 8]], bow: 0.7 }); step(b, { W: 8, L: 7, z0: 7, y: D + 9, h: 2.8, glass: 1.1, bow: 0.8 }); blade(b, 4.4, D + 11.2, 9, 2.4, 5.6);
  great(b, PALE.fore.z, PALE.fore.u, 'flak', 0);
  b.turned(([x, y, z]) => [-x, y, 2 * PALE.aft.z - z], () => great(b, PALE.aft.z, PALE.aft.u, 'flak-aft', 1, -1));
  b.box([1.2, 1.6, 8], [17.2, D - 1.2, 4.4], { paint: 'soot', cut: 0.2, both: true });
  for (const s of [1, -1]) { quick(b, s * PALE.quick.x, PALE.quick.y, PALE.quick.z, s > 0 ? 'quick' : 'quick-left', s > 0 ? 2 : 3); flares(b, PALE.flares.at, PALE.flares.u, s < 0); }
  b.vent([W * 1.1, 0.7 * 2.6], [0, 6, L + 0.1], { rot: [0, Math.PI, 0], slats: 0, deep: 0.5, frame: 'metal', both: false }); // a wide slot across the stern with its fire in it
});

// ---------- what the sim is told of them ----------

const LAID = [0, 1.35], WAY = [-2.2, 2.2], SWIFT = [4.5, 4.5]; // (a flak gun of the Compact's lays no lower than its deck, nor round into the keep)
const both = (part, name, [x, y, z], more = {}) => [1, -1].map((s) => ({ ...part, ...more, name: s > 0 ? name : `${name}-left`, at: [s * x, y, z], side: s }));
/** How far a quick gun on flank `s` turns: out and back, and `inside` radians across its own hull, no further into what stands there. */
const outward = (s, inside) => (s > 0 ? [-3, inside] : [-inside, 3]);
const quickAt = (n, x, y, z, muzzles) => ({ at: [x, y, z], trunnion: 0, muzzles, pitch: [-0.35, 1.4], rate: SWIFT, of: n });
/** What takes a hit, how much (at sector 1) and how far round its middle: `flares` a rack, `quick` a quick gun, `flak` the flak gun, of which the Compact has two half as strong. */
const TAKES = Object.freeze({ flares: { kind: 'flares', hull: 120, radius: 5 }, quick: { kind: 'quick', hull: 90, radius: 4 }, flak: { kind: 'flak', hull: 200, radius: 7.5 }, twin: { kind: 'flak', hull: 100, radius: 6.5 } });
const ironFlak = { at: [0, 19.5, -13.2], trunnion: 0, muzzles: [1, -1].map((s) => [s * 4.4, 20.9, -25.2]), pitch: LAID, rate: [2.4, 1.8], of: 'flak' };
/**
 * By navy, beside what any vehicle's drawing is (vehicles.js): `turrets`, each its place, hinge, muzzles and limits (a `yaw` where it would turn into the bridge or the keep), and `of` which part it is; `boxes`, its hull as shots meet it; `parts`, what can be shot off: its `name` in the drawing, `kind`, `hull`, `radius` and where it stands (`side` 1 right, -1 left), a rack's `mouth`.
 */
export const CRAWLERS = Object.freeze({
  hegemony: {
    draw: iron, foot: 8, reach: 30, swings: 4,
    turrets: [ironFlak, ...[1, -1].map((s) => { const { at, hinge, muzzles } = trackerAt([s * IRON.quick.x, IRON.quick.y, IRON.quick.z], IRON.quick.u); return { ...quickAt(s > 0 ? 'quick' : 'quick-left', ...at, muzzles), trunnion: hinge, yaw: outward(s, 0.6) }; })],
    boxes: [[0, 7.5, -4, 14, 7.5, 32.5], [0, 20.5, 5.4, 5.4, 8.5, 6.4], [0, 16.5, 18.8, 5.6, 4, 5.6]],
    parts: [{ ...TAKES.flak, name: 'flak', at: [0, 19.6, -14], side: 0 }, ...both(TAKES.quick, 'quick', [IRON.quick.x, IRON.quick.y + 1, IRON.quick.z]), ...both(TAKES.flares, 'flares', IRON.flares.at, { mouth: mouthOf(IRON.flares.at, IRON.flares.u) })],
  },
  compact: {
    draw: citadel, foot: 8, reach: 38, swings: 4,
    turrets: [
      { ...greatAt(PALE.fore), pitch: LAID, yaw: WAY, rate: [1.8, 1.4], of: 'flak' }, { ...greatAt(PALE.aft, -1), face: [0, 0, 1], pitch: LAID, yaw: WAY, rate: [2.2, 1.6], of: 'flak-aft' },
      ...[1, -1].map((s) => { const x = s * PALE.quick.x, y = PALE.quick.y + 1.7 + HOVER, { z } = PALE.quick; return { ...quickAt(s > 0 ? 'quick' : 'quick-left', x, y, z, [[x, y, z - 8.1]]), yaw: outward(s, 1.4) }; }),
    ],
    boxes: [[0, 6.6, 6.5, 20.5, 6.4, 30.5], [0, 6.4, -30.5, 12, 5.4, 6.5], [0, 14.6, 5, 14, 3.4, 13], [0, 20, 7, 9.5, 4, 9.5]],
    parts: [
      { ...TAKES.twin, name: 'flak', at: [0, D + 2.4 + HOVER, PALE.fore.z], side: 0 }, { ...TAKES.twin, name: 'flak-aft', radius: 5.5, at: [0, D + 1.8 + HOVER, PALE.aft.z], side: 0 },
      ...both(TAKES.quick, 'quick', [PALE.quick.x, PALE.quick.y + 1.7 + HOVER, PALE.quick.z]), ...both(TAKES.flares, 'flares', [17.4, D - 0.5 + HOVER, 4.4], { mouth: mouthOf([17.4, D - 0.5 + HOVER, 4.4], PALE.flares.u) }),
    ],
  },
});
