// The Organ (docs/superpowers/specs/2026-12-25-organ-design.md): a fortress that is a bank of nine flared horns, nested like
// pipes and crowned by the tallest, set in slanted armour: a long blade raked up and back on its right, a short cheek on its
// left, six sound satellites in berths along the two, a command tower, a deep keel with the bay in it and a fang before it,
// a ram, and a drawn-out stern. `ORGAN` is its design, as render/warship.js builds it; what the sim flies is planned from the
// same places (`organPlan`). Where everything stands: organlayout.js. What it is built of: organparts.js.
import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { part } from '../parts.js';
import { hash } from './fittings.js';
import { BAY, BERTHS, HORNS, JETS, LEAF, MOUNTS, MUZZLE, NOZZLE, PIVOT, SAT, SATGUN, SEAT, UNIT, bankAt, berthAt, hornAt, mountAt, mouths, rack } from './organlayout.js';
import { antenna, armour, bank, bayDoor, berthFrame, berthLeaf, buriedIn, driver, faceted, horn, insideAny, mid, pipe, skinned, tank, turretHead, turretRing, turretYoke, v3 } from './organparts.js';
import { lerp } from './ringwork.js';

const { add, sub, mul, cross, unit } = v3;
const SIDES = [1, -1];
const world = (p) => p.map((v) => v * UNIT);

// ---------- what works or can be shot off it ----------

const burns = (at, out, r, long, smoke = 0) => ({ at: world(at), out, r, long, smoke });
/** A mount's or a berth's right, up and aft, in the hull's frame. */
const axes = (m) => { const q = new Quaternion().setFromRotationMatrix(new Matrix4().extractRotation(m)); return [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((v) => new Vector3(...v).applyQuaternion(q).toArray()); };
const put = (m, p) => new Vector3(...p).applyMatrix4(m).toArray();
/**
 * In the order the sim has a part at each: its turrets; its satellites (`open` shuts the doors over the empty berth); the bay in
 * its keel (`open` swings its doors, `heat` lights it); then what only works: the drivers in its horns (`open` pumps them), and what shows where it breaks.
 */
const FITTINGS = [
  ...MOUNTS.map((m, i) => ({ name: `gun-${i + 1}`, kind: 'organgun', at: world(m.p), normal: m.n, frame: axes(mountAt(m)), size: [26, 26], wound: burns(sub(m.p, mul(m.n, 1.6 * m.s)), m.n, 12, 18, i % 3 ? 0 : 140) })),
  ...BERTHS.map((b, i) => { const m = berthAt(b), out = mul(axes(m)[2], -1); return { name: `sat-${i + 1}`, kind: 'organsat', at: world(put(m, SEAT)), normal: out, size: [60, 60], wound: burns(put(m, [0, 0, 2.5]), out, 18, 24) }; }),
  { name: 'bay', kind: 'organbay', at: world([0, (BAY.sill + BAY.roof) / 2, (BAY.fore + BAY.aft) / 2]), normal: [0, -1, 0], size: [76, 88], wound: null },
  { name: 'horns', kind: 'horns', at: world(HORNS[0].at), normal: [0, 0, -1], size: [200, 180], wound: null },
  ...[['blade', [21, 2, 4], [1, 0.3, 0]], ['cheek', [-20, 0, 4], [-1, 0.2, 0]], ['keel', [0, -13.4, 6], [0, -1, 0.3]]].map(([name, at, out]) => ({ name: `break-${name}`, kind: 'break', at: world(at), normal: out, size: [90, 90], wound: burns(at, unit(out), 30, 40, 240) })),
];
/** Where its hull itself opens as it is worn down. */
const SCARS = [
  { name: 'blade', wound: burns([37, 8.6, 2], unit([0.1, 0.7, -0.4]), 17, 24, 200) },
  { name: 'cheek', wound: burns([-31, -10, 3], unit([-0.3, -0.9, 0]), 15, 20) },
  { name: 'tower', wound: burns([6.2, 23, 14], unit([0.9, 0.3, -0.3]), 14, 30, 260) },
  { name: 'stern', wound: burns([-8, 7, 31], unit([-0.8, 0.6, 0]), 17, 24, 220) },
  { name: 'fang', wound: burns([1.6, -22, -8], unit([0.9, 0, -0.2]), 13, 18) },
  { name: 'flank', wound: burns([18, 9, 9], unit([0.7, 0.7, 0]), 17, 26, 200) },
];

// ---------- as the sim has it ----------

const solid = (center, half, turn = null) => ({ type: 'box', center: world(center), half: world(half), turn });
/** A box of the hull by its spans across, up and along it. */
const span = ([x0, x1], [y0, y1], [z0, z1]) => solid([(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2]);
const turnOf = (m) => new Quaternion().setFromRotationMatrix(new Matrix4().extractRotation(m));
/** Its hull. The bay in its keel is a hollow, its shut doors the last solid. */
const SOLIDS = [
  span([-17, 19], [-8, 9], [-4, 16]), span([-12, 14], [-11.5, 12.6], [-4, 16]), span([-9, 12], [-5, 10], [16, 24]), span([-4, 8], [9, 18], [-1, 12]),
  ...HORNS.map((h) => solid(put(hornAt(h), [0, 0, (h.deep + 3) / 2]), [h.w * 0.44, h.h * 0.44, (h.deep + 3) / 2], turnOf(hornAt(h)))),
  // What lies between the horns and beside the keel, where a ship would else be caught (tests/organ.test.js).
  span([-16, 19], [-6, 12], [-12, -4]), span([-5, 10], [8, 19], [-10.5, -1]), span([-10, 14], [-12.5, -6], [-11, -4]),
  span([-17, -9], [-14.4, -7], [-5, 13]), span([11, 17], [-13, -7], [-5, 13]), span([-9, 12], [-7, -5], [16, 24]), span([-4, 8], [10, 12], [16, 25]),
  // The blade, the cheek and the collars of their berths.
  span([15, 24], [-9, 10], [-5.5, 13.5]), span([24, 32], [-6, 11], [-4, 13]), span([32, 40], [-2, 13], [-2.5, 13]), span([40, 48], [4, 15.5], [0.5, 13]), span([48, 52], [10.5, 17], [4.5, 13.5]), span([52, 57], [14.5, 18], [8, 13.5]),
  span([-24, -15], [-11, 10], [-5.5, 13.5]), span([-32, -24], [-11, 7], [-3.5, 12.5]), span([-39, -32], [-9, 2.5], [-0.5, 11.5]), span([-45, -39], [-9.5, -2.5], [3, 11]),
  ...BERTHS.map((b) => solid(put(berthAt(b), [0, 0, 2.6]), [5.6, 5.4, 4.2], turnOf(berthAt(b)))),
  // The keel round its bay, the two fangs, the ram.
  span([-10, 12], [-14.4, -7], [-4, 24]), ...SIDES.flatMap((s) => [[9.6, -19, -14.4], [8.4, -22, -19]].map(([x, y0, y1]) => span(s > 0 ? [6.8, x] : [-x, -6.8], [y0, y1], [-3, 18]))), span([-6.8, 6.8], [-22, -14.4], [-3, -1]), span([-6.8, 6.8], [-22, -14.4], [14.6, 16.4]),
  span([-2.2, 2.2], [-20, -10], [-11.5, -3]), span([-1.5, 1.5], [-28, -20], [-13, -5]), span([-0.8, 0.8], [-37, -28], [-14.2, -9]), span([-1.6, 1.6], [-21, -10], [16.4, 26]), span([-1, 1], [-28, -21], [19, 25]),
  span([-3.4, 3.4], [-17, -9.6], [-12, 3]), span([-2.4, 2.4], [-17, -11.6], [-25, -12]), span([-1.2, 1.2], [-16.4, -13], [-37, -25]),
  // The stern, its bells, its tanks; the tower.
  span([-8, 11], [-3.6, 10.4], [22, 40]), span([-6.5, 9.5], [0.4, 6.6], [40, 46]), span([-16, -9], [-8, -1], [9, 22]),
  span([-4, 8], [12, 21], [9, 25]), span([-1.9, 5.9], [21, 27.5], [13, 22.4]), span([-2.6, 6.6], [27.5, 30.2], [14.6, 21]),
  // The pods its side jets' nozzles stand in; what each turret stands on.
  ...JETS.map((j) => solid(put(bankAt(j), [0, 0, 0.4]), [(j.count * NOZZLE.apart) / 2 + 0.6, 2, 3], turnOf(bankAt(j)))),
  ...MOUNTS.map((m) => { const foot = sub(m.p, mul(m.n, (PIVOT + 0.4) * m.s)), d = sub(foot, m.from), l = Math.hypot(...d); return solid(mid([foot, m.from]), [2.2, l / 2 + 0.3, 2.2], new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(...unit(d)))); }),
  span([-6.8, 6.8], [-22.6, -22], [-1, 14.6]),
];

/** What it falls into (sim/breakup.js), by what a point of it is on: its heart with the horns, the tower and the stern; the blade; the cheek; the keel with the ram. It is so great that they part (`out`) some four times as fast as another's, or it would not be seen. */
const HEART = 0, BLADE = 1, CHEEK = 2, KEEL = 3;
const PIECES = [];
PIECES[HEART] = { at: [1, 3, 8], out: [0, 1, 1.6], spheres: [[1, 1, 2, 12], [2, 3, 20, 9], [2, 20, 14, 7], [2, 1, -10, 8]] };
PIECES[BLADE] = { at: [36, 6, 5], out: [4, 1.1, 0], spheres: [[25, 0, 3, 8], [36, 6, 4, 7], [47, 12, 7, 5]] };
PIECES[CHEEK] = { at: [-30, -2, 4], out: [-4, 0.3, 0.3], spheres: [[-24, -1, 3, 8], [-36, -4, 4, 6]] };
PIECES[KEEL] = { at: [0, -18, 4], out: [0, -3.6, -0.8], spheres: [[0, -17, 8, 8], [0, -15, -16, 4], [0, -26, -9, 4]] };
const pieceOf = (p) => {
  const [x, y, z] = p.map((v) => v / UNIT);
  if (x > 19.5 || (x > 16 && z > -4)) return BLADE;
  if (x < -19.5 || (x < -16 && z > -4)) return CHEEK;
  return y < -13.2 || (Math.abs(x) < 5.2 && y < -9 && z < 2) ? KEEL : HEART;
};
/** Its end: each of its satellites bursts this long into it, in their order… */
export const SAT_ENDS = BERTHS.map((_, i) => 0.25 + 0.32 * i);
/** …while blasts walk the bank from the small horns to the great one, `[when, where, how big, which of its parts, if it is one's]`; then a great one at each place it breaks. */
const RUNS = [...HORNS.toReversed().map((h, i) => [0.12 + 0.25 * i, world(put(hornAt(h), [0, 0, 2])), i === HORNS.length - 1 ? 16 : 8 + (i % 3)]), ...BERTHS.map((b, i) => [SAT_ENDS[i], world(put(berthAt(b), SEAT)), 6, MOUNTS.length + i])].sort((a, b) => a[0] - b[0]);
export const REACHES = 357; // the ball that holds its hull, about its middle; the turret at the blade's tip stands a little out of it

/** What it is planned from, for shipplan.js to finish: a mount for each turret, each satellite, in their order, and the bay, and its side jets, each bank's nozzles in turn. */
export function organPlan() {
  return {
    design: 'organ', reach: REACHES, warship: 1, solids: SOLIDS, breaks: PIECES.map(({ at, out, spheres }) => ({ center: world(at), out, spheres: spheres.map(world) })), falls: { runs: RUNS, at: [...PIECES.slice(1).map((_, i) => FITTINGS.at(i - 3).at), world([0, 2, 0])], large: 14 },
    mounts: FITTINGS.filter((f) => f.kind in RADII).map((f) => ({ kind: f.kind, variant: 'warship', pos: [...f.at], normal: [...f.normal], size: RADII[f.kind] / REACHES })),
    parts: SOLIDS.map(({ center, half, turn }) => part('hull', 'box', half.map((v) => 2 * v), center, turn ? { rot: new Euler().setFromQuaternion(turn).toArray().slice(0, 3) } : {})),
    thrusters: JETS.flatMap((j) => mouths(j).map((at) => ({ at: world(at), dir: [...j.n], size: 33, slim: 0.34 }))),
    guns: [], engines: [],
  };
}
/** One of its turrets as the sim has it: what a shot hits, a ball about its trunnions; its two muzzles, one over the other, `unit` the world's to one of its own drawing's; how low and high it lifts and how fast it turns and lifts (radians a second). */
export const GUN = Object.freeze({ radius: 11, unit: MOUNTS[0].s * UNIT, pitch: Object.freeze([0, (86 * Math.PI) / 180]), rate: Object.freeze([1.3, 0.9]) });
/** A satellite as the sim has it: a ball about its body, that stands out of its berth's mouth, and its own small cannon's two muzzles. */
export const SAT_RADIUS = 14;
const SAT_UNIT = SAT * UNIT, SAT_PIVOT = [SATGUN.at[0], SATGUN.at[1] + PIVOT * SATGUN.s, SATGUN.at[2]].map((v) => v * SAT_UNIT);
export const organSat = () => ({
  design: 'organsat', reach: SAT_RADIUS, engines: [], parts: [part('case', 'box', [22, 22, 22], [0, 0, 0])],
  guns: SIDES.map((y) => add(SAT_PIVOT, [0, y * MUZZLE.apart * SATGUN.s * SAT_UNIT, -MUZZLE.ahead * SATGUN.s * SAT_UNIT])),
  pivots: [{ at: SAT_PIVOT, guns: [0, 1], yaw: [-1.4, 1.4], pitch: [-0.5, 1.4], rate: [1.6, 1.2], kick: 0.5 * SATGUN.s * SAT_UNIT }],
});
/** The bay as the sim has it once it is open: the hollow in its keel, from its sill to its roof. */
export const BAY_RADIUS = 30;
export const organBay = () => {
  const half = [BAY.half, (BAY.roof - BAY.sill) / 2, (BAY.aft - BAY.fore) / 2].map((v) => v * UNIT);
  return { design: 'organbay', reach: BAY_RADIUS, engines: [], guns: [], parts: [part('bay', 'box', half.map((v) => 2 * v), [0, 0, 0])], solids: [{ type: 'box', center: [0, 0, 0], half, turn: null }] };
};
const RADII = { organgun: GUN.radius, organsat: SAT_RADIUS, organbay: BAY_RADIUS };
export const organGun = () => ({
  design: 'organgun', reach: GUN.radius, engines: [],
  parts: [part('turret', 'chamfer', [18, 18, 18], [0, 0, 0]), part('barrel', 'box', [4, 12, 26], [0, 0, -22])],
  guns: SIDES.map((y) => [0, y * MUZZLE.apart * GUN.unit, -MUZZLE.ahead * GUN.unit]),
  pivots: [{ at: [0, 0, 0], guns: [0, 1], yaw: null, pitch: [...GUN.pitch], rate: [...GUN.rate], kick: 0.5 * GUN.unit, stow: 0.25 }],
});

// ---------- its drawing ----------

/** `draw()` stood by matrix `m`. */
const stood = (k, m, draw) => { const v = new Vector3(); k.turned((p) => v.set(...p).applyMatrix4(m).toArray(), draw); };
const shifted = (k, at, s, draw) => k.turned((p) => p.map((v, i) => v * s + at[i]), draw);

/** The hull's eleven-cornered section at z: scaled, and lifted. */
const SECTION = [[-18, -8], [-9, -12.5], [6, -13], [17, -9], [23, -1], [20, 9], [11, 14], [2, 16], [-8, 12.5], [-17, 9], [-21, 1]];
const section = (z, sx, sy, dy = 0, dx = 0) => SECTION.map(([x, y]) => [x * sx + dx, y * sy + dy, z]);

function hull(k, mass) {
  mass([section(-3, 0.82, 0.8), section(3, 1.04, 1), section(13, 0.92, 0.9, 1), section(22, 0.56, 0.62, 2, 1), section(29, 0.24, 0.32, 3, 1.5)], { salt: 2, stripe: (j, i) => i === 1 && (j === 4 || j === 9) });
}
function face(k, mass) {
  // The face the horns stand on: dished forward in facets, with ribs out to every horn and from each to its neighbour.
  mass([section(-3, 0.82, 0.8), section(-5.4, 0.44, 0.44)], { salt: 5, cell: 3 });
  const [great, ...rest] = HORNS.map((h) => [h.at[0], h.at[1], h.at[2] + h.deep]);
  rest.sort((a, b) => Math.atan2(a[1] - great[1], a[0] - great[0]) - Math.atan2(b[1] - great[1], b[0] - great[0]));
  rest.forEach((h, i) => {
    const next = rest[(i + 1) % rest.length];
    k.rod([great[0], great[1], -5.6], h, 0.85, { seg: 4, paint: 'patch' });
    k.rod([great[0], great[1], -6.3], [h[0], h[1], h[2] - 0.7], 0.3, { seg: 4, paint: 'metal' });
    k.rod(h, next, 0.6, { seg: 4, paint: 'metal' });
    k.rod(mid([h, next]), [great[0], great[1], -5.4], 0.32, { seg: 4, paint: 'dark' });
  });
  // The spine the crown's pipes lie along, falling away to the stern.
  mass([[[-6, 11, -1], [10, 11, -1], [8, 17, -1], [-3, 16, -1]], [[-5, 11, 9], [9, 11, 9], [6, 19.5, 9], [-1, 18.5, 9]], [[-2, 9, 19], [6, 9, 19], [4, 14, 19], [0, 14, 19]], [[0, 7, 26], [3, 7, 26], [2.6, 9, 26], [0.6, 9, 26]]], { salt: 9 });
}

/** A six-cornered section of a blade at x: from y0 to y1, sharp before and behind. */
const edged = (x, y0, y1, z0, z1) => { const y = (y0 + y1) / 2, a = (z1 - z0) * 0.3; return [[x, y0, z0 + a], [x, y, z0], [x, y1, z0 + a], [x, y1, z1 - a], [x, y, z1], [x, y0, z1 - a]]; };

/** The long blade raked up and back on its right… */
function rightBlade(k, mass) {
  mass([edged(15, -12, 11, -7, 15), edged(28, -8, 10, -5.5, 14), edged(40, -1, 15, -1.5, 14), edged(50, 9, 17.5, 4, 14), edged(58, 17, 18.6, 11, 14)], { salt: 40, stripe: (j) => j === 1 });
}
/** …the short cheek on its left, each carrying three berths… */
function leftCheek(k, mass) {
  mass([edged(-15, -12, 11, -7, 15), edged(-27, -13, 9.5, -5, 13), edged(-37, -9, 4, -1, 12), edged(-45, -10, -5, 4, 11)], { salt: 60, stripe: (j) => j === 0 });
}
/** …and each berth sits in a collar of armour that runs back into its blade. */
function collars(k) {
  for (const b of BERTHS) stood(k, berthAt(b), () => {
    const hex = (r, z) => Array.from({ length: 6 }, (_, i) => [Math.cos((i * Math.PI) / 3) * r, Math.sin((i * Math.PI) / 3) * r, z]);
    for (let j = 0; j < 6; j++) {
      const m = (j + 1) % 6, a = [hex(6.9, 1.2)[j], hex(6.9, 1.2)[m], hex(5.7, 1.2)[m], hex(5.7, 1.2)[j]], c = [hex(6.2, 7)[j], hex(6.2, 7)[m], hex(5.3, 7)[m], hex(5.3, 7)[j]];
      skinned(k, [a, c], (e) => (e === 0 ? 'patch' : 'dark'), ['body', 'dark']);
    }
  });
}

/** The keel: deep under the belly, the bay's walls in it, a fang hanging before it and a tail behind. */
function keel(k, mass) {
  const { half: X, sill, roof, fore, aft } = BAY;
  // Its root, seven-cornered and drawn to a point aft, so the stern reads as no box.
  mass([[[-11, -7, -5], [12, -7, -5], [16, -7, 7], [10, -7, 22], [0.5, -6, 29], [-9, -7, 22], [-14, -7, 7]], [[-X, roof + 0.3, fore - 2], [X, roof + 0.3, fore - 2], [X + 2.6, roof + 0.3, 6], [X + 1, roof + 0.3, aft + 2], [0, roof + 0.3, aft + 6], [-X - 1, roof + 0.3, aft + 2], [-X - 2.6, roof + 0.3, 6]]], { salt: 71 });
  // Its two walls, swept: long along the roof, short at the sill, bellied out between.
  for (const s of [-1, 1]) mass([[[s * (X + 2.6), roof, fore - 7], [s * X, roof, fore - 0.5], [s * X, roof, aft + 0.5], [s * (X + 2.6), roof, aft + 9], [s * (X + 3.8), roof, 8]], [[s * (X + 0.9), sill, fore - 1], [s * X, sill, fore - 0.5], [s * X, sill, aft + 0.5], [s * (X + 0.9), sill, aft + 1.2], [s * (X + 1.6), sill, 8]]], { salt: 80 + s });
  for (const [z, d] of [[fore, -1], [aft, 1]]) mass([[[-X, roof, z], [X, roof, z], [X, roof, z + d * 2.4], [-X, roof, z + d * 2.4]], [[-X, sill, z], [X, sill, z], [X, sill, z + d * 1.1], [-X, sill, z + d * 1.1]]], { salt: 85 + d });
}
/** …its fang and its tail, and the bay's roof, its rails and its hangers. */
function keelBlades(k, mass) {
  const { half: X, sill, roof, fore, aft } = BAY;
  const blade = (y, z0, z1, w) => [[0, y, z0], [w, y, (z0 + z1) / 2], [0, y, z1], [-w, y, (z0 + z1) / 2]];
  mass([blade(-10, -10, -2, 3.2), blade(-20, -12, -2.6, 2.6), blade(-28, -13.4, -7, 1.5), blade(-38, -14.4, -13.8, 0.15)], { salt: 90, stripe: (j, i) => i === 1 });
  mass([blade(-10, 15, 27, 2.4), blade(-21, 16, 25, 1.6), blade(-29, 24, 25, 0.15)], { salt: 95 });
  // The bay's roof, its rails and a hanger for each of the twenty-five.
  k.box([2 * X, 0.7, aft - fore], [0, roof - 0.2, (fore + aft) / 2], { paint: 'dark', both: false });
  for (let c = 0; c < 5; c++) {
    const x = rack(c, 0)[0];
    for (const dx of [-0.55, 0.55]) k.rod([x + dx, roof - 0.9, fore], [x + dx, roof - 0.9, aft], 0.17, { seg: 4, paint: 'metal' });
    for (let r = 0; r < 5; r++) {
      const [, y, z] = rack(c, r);
      k.box([1.4, 0.4, 0.55], [x, roof - 1.0, z], { paint: 'patch', both: false, cut: 0 });
      k.rod([x, roof - 1.0, z], [x, y + 0.5, z], 0.13, { seg: 4, paint: 'metal', ends: false });
      k.box([0.7, 0.3, 0.7], [x, y + 0.55, z], { paint: 'accent', both: false, cut: 0 });
    }
  }
  for (const x of [-3.75, -1.25, 1.25, 3.75]) for (let n = 0; n < 4; n++) k.box([0.28, 0.2, 1.6], [x, roof - 0.65, fore + 1.8 + n * 3.8], { paint: 'lamp', both: false, cut: 0 });
  for (const s of [-1, 1]) for (let n = 0; n < 6; n++) k.box([0.2, 0.9, 0.9], [s * (X - 0.05), sill + 1.4, fore + 1.4 + n * 2.5], { paint: n % 2 ? 'vein' : 'soot', both: false, cut: 0 });
}

/** The stern: a drawn-out engine house with three great bells, and tanks on the cheek's side. */
function stern(k, mass) {
  const house = (z, w, y0, y1) => [[1.5 - w * 0.55, y0, z], [1.5 + w * 0.55, y0, z], [1.5 + w, (y0 + y1) / 2, z], [1.5 + w * 0.6, y1, z], [1.5 - w * 0.6, y1, z], [1.5 - w, (y0 + y1) / 2, z]];
  mass([house(20, 9, -4, 11), house(30, 11.5, -4.5, 11), house(40, 9.5, -2.5, 9)], { salt: 120, stripe: (j, i) => i === 1 && (j === 2 || j === 5) });
  for (const [x, y, z, r] of [[1.5, 3.2, 46, 4.2], [8.2, 2.4, 43.5, 2.4], [-5.2, 2.4, 43.5, 2.4]]) {
    k.rod([x, y, 39], [x, y, z - r * 0.95], r * 0.72, { seg: 8, paint: 'metal' });
    k.bell([x, y, z], r, r, { seg: 10, long: 1.0, both: false, still: true });
  }
  for (const [x, y] of [[-13.8, -7], [-15.8, -3]]) {
    tank(k, [x, y, 9], [x * 0.66, y * 0.7 + 1, 23], 1.8, 'body');
    for (const t of [0.2, 0.75]) k.rod([x * lerp(1, 0.66, t), lerp(y, y * 0.7 + 1, t), lerp(9, 23, t)], [x * 0.3, y * 0.3, lerp(9, 23, t)], 0.4, { seg: 4, paint: 'metal' });
  }
}

/** The ram: a long faceted beak run out forward under the horns, so it has a prow from the side. */
function prow(k, mass) {
  const cut = (z, w, y0, y1) => [[0, y0, z], [w, (y0 + y1) / 2, z], [w * 0.55, y1, z], [-w * 0.55, y1, z], [-w, (y0 + y1) / 2, z]];
  mass([cut(4, 5, -17, -8), cut(-10, 4, -18, -10.5), cut(-24, 2.4, -17.5, -12.5), cut(-38, 0.15, -15.2, -14.8)], { salt: 130, stripe: (j, i) => i === 1 && (j === 1 || j === 3) });
  k.rod([0, -12.5, -24], [0, -14.8, -38], 0.45, { seg: 4, paint: 'accent' });
}

/** The command tower: raked, stepped, aft of the crown of horns, with its rows of lit ports and its mast. */
function tower(k, mass) {
  const floor = (y, x0, x1, z0, z1) => [[x0, y, z0 + 2], [(x0 + x1) / 2, y, z0], [x1, y, z0 + 2], [x1, y, z1], [x0, y, z1]];
  mass([floor(12, -5, 9, 7, 25), floor(21, -3.5, 7.5, 10, 25)], { salt: 140 });
  mass([floor(21, -2.4, 6.4, 12, 22), floor(27.5, -1.4, 5.4, 15, 22.5)], { salt: 150, cell: 2.6 });
  mass([floor(27.5, -3, 7, 14, 21), floor(30, -2.4, 6.4, 15, 21)], { salt: 160, cell: 2.4 });
  for (let i = -2; i <= 2; i++) k.box([1.1, 0.55, 0.3], [2 + i * 1.6, 28.8, 14.6 + Math.abs(i) * 0.7], { paint: 'lamp', both: false, cut: 0 });
  antenna(k, [3, 20, 24.5], [3.5, 31, 28], { r: 0.28, wide: 1.8 });
}

/** The pylon under a turret, from the face it stands on out to its ring. */
function pylon(k, mass, m) {
  const out = m.p.map((v, i) => v - m.n[i] * (PIVOT + 0.4) * m.s), back = add(m.from, mul(sub(m.from, out), 0.25));
  const d = unit(sub(out, back)), a = unit(cross(d, Math.abs(d[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1])), b = cross(d, a);
  const hex = (p, r) => Array.from({ length: 6 }, (_, i) => add(p, add(mul(a, Math.cos((i * Math.PI) / 3) * r), mul(b, Math.sin((i * Math.PI) / 3) * r))));
  mass([hex(back, 3), hex(out, 1.7 * m.s)], { salt: Math.round(m.p[0] + m.p[1]), cell: 3.6, rise: 0.14 });
  k.rod(sub(out, mul(d, 0.3)), add(out, mul(d, 0.25)), 2.25 * m.s, { seg: 6, paint: 'metal' });
}

const LEAF_OPEN = 1.52, BAY_OPEN = 2.45; // how far (radians) a berth's door leaf is drawn back along its wall, and a door of the bay swings out
/** Turret `i`: its ring, which stays; what turns about its foot's way out, and what lifts on that, about its trunnions. Its fitting's `yaw`, `pitch` and `kick` are the sim's part's. */
function gun(k, rig, i) {
  const m = MOUNTS[i], name = `gun-${i + 1}`, frame = mountAt(m), [right, up, aft] = axes(frame);
  stood(k, frame, () => turretRing(k));
  rig.act(name, {}, () => k.move(m.p, ({ fittings }) => ({ turn: mul(up, fittings[name].yaw) }), () => {
    stood(k, frame, () => turretYoke(k));
    k.move(m.p, ({ fittings }) => ({ turn: mul(right, fittings[name].pitch), slide: mul(aft, 0.5 * m.s * fittings[name].kick) }), () => stood(k, frame, () => shifted(k, [0, PIVOT, 0], 1, () => turretHead(k))));
  }));
  // What is left of one: a cheek torn off short, and a spar of the other.
  rig.act(name, { when: 'gone' }, () => stood(k, frame, () => {
    for (const s of SIDES) k.rod([s * 0.9, 0.3, 0.3 * s], [s * (0.7 + hash(i, s) * 0.5), 1.3 + hash(i, s + 4), 0.5 * s], 0.3, { r1: 0.1, seg: 4, paint: s > 0 ? 'metal' : 'dark' });
    k.box([0.4, 0.5, 1.6], [0.2, 0.5, -0.3], { paint: 'soot', both: false, cut: 0, rot: [0.3, 0.6, 0.4] });
  }));
}

/** Berth `i`: its lit well, and its doors drawn back along its walls. The satellite in it is drawn by organsats.js. */
function berth(k, rig, i, seen) {
  const m = berthAt(BERTHS[i]), name = `sat-${i + 1}`;
  seen(() => stood(k, m, () => berthFrame(k)));
  for (const s of SIDES) {
    const hinge = [s * LEAF.x, 0, LEAF.z];
    rig.act(name, { when: 'always', how: 'turn', hinge: put(m, hinge), axis: axes(m)[1], turn: -s * LEAF_OPEN }, () => stood(k, m, () => stood(k, new Matrix4().makeRotationY(s * LEAF_OPEN).setPosition(...hinge), () => berthLeaf(k, s))));
  }
}

/** What shows where it breaks: on each side of the break a bulkhead, dark, with the hull's ribs torn off short round it. `at(u, v)`: the face of it, over -1 to 1 both ways; `out`: the way off it. */
function torn(k, rig, name, at, out, salt) {
  rig.act(`break-${name}`, { when: 'gone' }, () => {
    const rim = Array.from({ length: 8 }, (_, i) => { const a = ((i + 0.5) / 8) * Math.PI * 2, r = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) ** 0.7; return [Math.cos(a) * r, Math.sin(a) * r]; });
    for (const s of SIDES) {
      const off = (p, d) => add(p, mul(out, s * d)), loop = (d) => rim.map(([u, v]) => off(at(u, v), d));
      skinned(k, [loop(0.15), loop(0.75)], () => 'dark', ['soot', 'soot']);
      rim.forEach(([u, v], i) => k.rod(off(at(u * 0.9, v * 0.9), 0.4), off(at(u * (0.7 + 0.3 * hash(i, salt)), v * (0.7 + 0.3 * hash(i, salt + s))), -0.8 - 1.4 * hash(i, salt + 5)), 0.35, { r1: 0.12, seg: 4, paint: i % 2 ? 'metal' : 'patch' }));
    }
  });
}

function* draw(k, rig) {
  // Its masses first, in the air: where one lies deep in another, none of its plates are laid, and what lies whole in one of them is not drawn.
  const sections = [hull, face, rightBlade, leftCheek, collars, keel, keelBlades, stern, prow, tower], masses = [], air = new Proxy({}, { get: () => () => {} });
  for (const section of sections) section(air, (loops) => masses.push(loops));
  yield;
  const sunk = insideAny(masses), mass = (loops, o) => faceted(k, loops, { ...o, hidden: (p) => sunk(p) });
  const hidden = buriedIn([...masses, ...HORNS.map((h) => pipe(h).map((loop) => loop.map((p) => put(hornAt(h), p))))]), seen = (draw) => k.without(hidden, draw);
  for (const section of sections) { seen(() => section(k, mass)); yield; }
  seen(() => {
    for (const j of JETS) stood(k, bankAt(j), () => bank(k, j));
    for (const m of MOUNTS) pylon(k, mass, m);
  });
  yield;
  for (const [i, h] of HORNS.entries()) {
    const m = hornAt(h), small = Math.min(h.w, h.h);
    seen(() => stood(k, m, () => horn(k, h)));
    // Its driver, that pumps as the horn sounds, each a little after the last.
    rig.act('horns', { when: 'always', how: 'slide', way: mul(axes(m)[2], -0.13 * small), delay: i / HORNS.length }, () => stood(k, m, () => shifted(k, [0, 0, h.deep - 1.2], small / 10, () => driver(k))));
    if (i % 3 === 2) yield;
  }
  for (let i = 0; i < BERTHS.length; i++) { berth(k, rig, i, seen); yield; }
  for (let i = 0; i < MOUNTS.length; i++) gun(k, rig, i);
  yield;
  for (const s of SIDES) {
    const hinge = [s * (BAY.half + 0.1), BAY.sill, (BAY.fore + BAY.aft) / 2];
    rig.act('bay', { when: 'always', how: 'turn', hinge, axis: [0, 0, 1], turn: s * BAY_OPEN }, () => shifted(k, hinge, 1, () => bayDoor(k, s)));
  }
  torn(k, rig, 'blade', (u, v) => [19.5, 0.5 + v * 8, 4 + u * 8], [1, 0, 0], 3);
  torn(k, rig, 'cheek', (u, v) => [-19.5, -1 + v * 8, 4 + u * 8], [-1, 0, 0], 7);
  torn(k, rig, 'keel', (u, v) => [1 + u * 8, -13.2, 8 + v * 10], [0, -1, 0], 11);
}

const freeze = (o) => { if (o && typeof o === 'object') { Object.values(o).forEach(freeze); Object.freeze(o); } return o; };
/** What of it is whoever holds it's: its trim, and its lights. */
export const ORGAN_PAINTS = freeze({
  compact: { accent: 0x2d7fd6, vein: 0x9fd8ff, lamp: 0x58c8ff, fire: 0x9fd8ff },
  hegemony: { accent: 0xf48a28, vein: 0xffc070, lamp: 0xff9a2a, fire: 0xffb050 },
});
/** Its design, as the Storm Fort's (stormfort.js). In no side's paint it is a worn pale grey with one calm accent, a verdigris. */
export const ORGAN = freeze({
  id: 'organ', name: 'Organ', unit: UNIT, length: 565, fittings: FITTINGS, scars: SCARS, pieces: PIECES.length, pieceOf, draw,
  look: {
    paints: { body: 0xcac7bc, patch: 0xa8aba9, dark: 0x767b81, metal: 0xb0b6bc, accent: 0x6fae9f, mark: 0x5f77a3, flesh: 0xd8d4c6, soot: 0x34383d, glass: 0x0a1118, vein: 0xbfe6dc, lamp: 0xc8fff0, fire: 0xc8fff0 },
    fill: 0.4, window: 0.9, lamp: 2.4, flame: { color: 0xc8fff0, long: 60, radius: 120, burn: 0.7 },
  },
});
