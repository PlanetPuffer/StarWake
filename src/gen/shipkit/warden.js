// The warden (see raiders.js for how the raiders are drawn, and sim/warden.js for what it does): the heavy raider met only
// over a planet, that guards one site. A plough of armour three ships wide goes before it, the hull slung behind on a frame;
// four lift engines hold it up, two a side, each of which can be shot off; twin long guns look out over the plough.
// `state.act`: its guns run out as it rises; `state.spin`: its lift fans; `state.turrets[0]`: its turret.
import { accentBand, engine, spar, truss, wanted } from './raiderparts.js';

/** Where its turret turns and its guns are hinged, how far out each lies and how far on its mouth is: the sim's pivot and mouths are read off these (raiders.js). */
export const DECK = Object.freeze({ at: [0, 3.4, -2.1], out: 0.62, long: 7.4 });
/** Its lift engines, the right side's: the middle of each, by the name it comes off by. */
export const LIFTS = Object.freeze({ lift: [4.7, -0.1, -0.7], 'lift-aft': [4.55, -0.1, 4.5] });
const OUT = 0.9; // its barrels stand this far back in their house as it waits

/**
 * A blade of plough, lofted across: `cuts` a list of { x, z, lo, hi } (its middle at x lies at z, its foot at lo, its lip at
 * hi), its face dished `dish` deep between a foot thrust `foot` ahead and a lip thrust `lip` ahead, `thick` through. `bends` how many
 * faces the dish has (2: a hard chine). Its foot is a dark edge; `belt` the face in the side's colour.
 */
function blade(k, cuts, { dish = 0.7, foot = 1.0, lip = 0.35, thick = 0.5, bends = 5, belt = -1, proud = 0, paint = 'body', edge = 'dark', ends = ['dark', 'dark'], back = 'dark' } = {}) {
  const points = ({ x, z, lo, hi }, close) => { // one loop: down its face, and up its back; closed up to a line where it ends
    const face = Array.from({ length: bends + 1 }, (_, i) => {
      const t = i / bends;
      return [x, hi + (lo - hi) * t, z - lip * (1 - t) ** 2 - foot * t ** 2 + Math.sin(Math.PI * t) * dish - proud];
    });
    const deep = (i) => thick * (0.55 + 0.45 * Math.sin((Math.PI * i) / bends)), shift = (i, d) => { const [px, py, pz] = face[i]; return [px, py, pz + d]; };
    const front = face.map((p, i) => (close ? shift(i, deep(i) / 2) : p)), rear = face.map((p, i) => shift(i, close ? deep(i) / 2 : deep(i))).reverse();
    return [...front, ...rear, front[0]];
  };
  const rows = [points(cuts[0], true), ...cuts.map((c) => points(c, false)), points(cuts.at(-1), true)], last = rows.length - 2;
  k.drape(rows, { paint: (i, j) => (i === 0 || i === last ? ends[i ? 1 : 0] : j === belt ? 'accent' : j < bends ? (typeof paint === 'function' ? paint(i - 1, j) : paint) : j === bends || j === 2 * bends + 1 ? edge : back) });
}
/** `n` + 1 cuts of a blade from `a` to `b` ({ x, z, lo, hi }), its line bowed forward by `bow` in the middle. */
const across = (a, b, n = 1, bow = 0) => Array.from({ length: n + 1 }, (_, i) => {
  const t = i / n, at = (key) => a[key] + (b[key] - a[key]) * t;
  return { x: at('x'), z: at('z') - bow * Math.sin(Math.PI * t), lo: at('lo'), hi: at('hi') };
});
/** The same cuts on the other side, still from left to right. */
const other = (cuts) => cuts.map((c) => ({ ...c, x: -c.x })).reverse();

/** What a lift engine of a round house turns at its mouth: a boss and its blades, `r` across, on the bar over its duct at height `y`. */
function fan(k, s, [x, , z], y, r, blades) {
  k.box([2 * r + 0.1, 0.16, 0.3], [x, y - 0.24, z], { paint: 'dark', both: false, cut: 0 });
  k.move([x, y, z], (t) => ({ turn: [0, s * t.spin, 0] }), () => {
    k.drum([x, 0], [[-0.2, 0.04, 0.04, 'metal'], [-0.2, 0.42, 0.42, 'metal'], [0.12, 0.36, 0.36, 'accent'], [0.28, 0.06, 0.06]], { seg: 12, both: false, stand: [y, z] });
    for (let i = 0, n = k.fine ? blades : 4; i < n; i++) {
      const a = (i * 2 * Math.PI) / n, l = r - 0.36;
      k.box([l, 0.07, 0.42], [x + Math.cos(a) * (0.3 + l / 2), y, z - Math.sin(a) * (0.3 + l / 2)], { paint: 'metal', both: false, rot: [0.5, a, 0], cut: 0 });
    }
  }, { far: true });
}
/** A round lift engine: a turned casing `r` across about `at`, its fan let in on top, its ring of fire under it. */
function roundLift(k, s, at, r, { paint = 'body', ring = 'accent', blades = 9 } = {}) {
  const [x, y, z] = at, w = (f) => r * f;
  k.drum([x, 0], [
    [-1.3, w(0.5), w(0.5), 'fire', 1], [-1.62, w(0.66), w(0.66), 'fire', 1], [-1.3, w(0.72), w(0.72), 'metal'], [-1.36, w(0.84), w(0.84), 'metal'], [-1.12, w(0.86), w(0.86), 'dark'], [-0.8, w(0.95), w(0.95), 'dark'], [-0.62, w(1.0), w(1.0), paint],
    [0.3, w(1.02), w(1.02), ring], [0.62, w(1.0), w(1.0), paint], [0.86, w(0.9), w(0.9), paint], [0.86, w(0.8), w(0.8), 'soot'], [0.35, w(0.76), w(0.76), 'soot'], [0.35, 0.01, 0.01, 'soot']], { seg: 24, both: false, stand: [y, z] });
  k.drum([x, 0], [[-1.35, 0.01, 0.01, 'metal'], [-1.9, 0.05, 0.05, 'metal'], [-1.35, w(0.3), w(0.3), 'metal'], [-1.3, w(0.54), w(0.54), 'fire', 1]].reverse(), { seg: 16, both: false, stand: [y, z] });
  fan(k, s, at, y + 0.72, w(0.78), blades);
  k.detail(() => { for (let i = 0; i < 4; i++) { const a = Math.PI * (0.25 + i / 2); k.box([0.5, 0.5, 0.16], [x + Math.cos(a) * w(1.0), y - 0.1, z - Math.sin(a) * w(1.0)], { paint: 'dark', both: false, cut: 0.04, rot: [0, a + Math.PI / 2, 0] }); } });
}
/** A square lift engine: an armoured duct, shouldered and louvred over, flared to a square mouth that burns under it. */
function squareLift(k, s, [x, y, z], [w, l], { paint = 'body', ring = 'accent', shoulder = 'patch' } = {}) {
  const at = (f, h) => [f * w, h, f * l];
  k.box([w, 1.15, l], [x, y + 0.1, z], { paint, both: false, cut: 0.34, nose: [0.84, 0.9], tail: [0.9, 0.94] });
  k.box([w * 0.8, 0.5, l * 0.86], [x, y + 0.78, z + 0.05], { paint: shoulder, both: false, cut: 0.2, nose: [0.8, 0.5], tail: [0.9, 0.7] }); // its shoulders
  k.box([w + 0.14, 0.66, 0.42], [x, y + 0.1, z - l * 0.24], { paint: ring, both: false, cut: 0.14 });
  k.box([w * 0.6, 0.1, l * 0.56], [x, y + 1.02, z + 0.12], { paint: 'soot', both: false, cut: 0 });
  for (let i = 0, n = k.fine ? 6 : 3; i < n; i++) k.box([w * 0.56, 0.09, (l * 0.46) / n], [x, y + 1.12, z + 0.12 + l * 0.52 * ((i + 0.5) / n - 0.5)], { paint: 'metal', both: false, cut: 0, rot: [0.55, 0, 0] });
  for (const e of [-1, 1]) k.box([0.26, 0.34, l * 0.62], [x + e * w * 0.32, y + 1.06, z + 0.1], { paint: ring, both: false, cut: 0.06 });
  k.detail(() => { for (const f of [-0.12, 0.1, 0.32]) k.box([w + 0.12, 0.5, 0.2], [x, y + 0.06, z + f * l], { paint: 'dark', both: false, cut: 0.08 }); });
  // Its mouth: a neck, a flared skirt, and the fire in it, seen under the rim from any side.
  k.box(at(0.74, 0.5), [x, y - 0.62, z], { paint: 'dark', both: false, cut: 0.1 });
  k.box(at(0.9, 0.42), [x, y - 0.98, z], { paint: 'metal', both: false, cut: 0.1 });
  k.box(at(0.76, 0.34), [x, y - 1.3, z], { paint: 'fire', both: false, cut: 0.1 });
  k.box(at(0.84, 0.12), [x, y - 1.36, z], { paint: 'dark', both: false, cut: 0.04 });
  k.box(at(0.7, 0.1), [x, y - 1.44, z], { paint: 'fire', both: false, cut: 0 });
}
/** Each of its lift engines, a part that comes off by its name: `draw(s, at, name)`; it leans as its ship turns and climbs. */
function lifts(k, draw) {
  for (const [name, [x, y, z]] of Object.entries(LIFTS)) for (const s of [1, -1]) {
    k.move([s * (x - 2.1), y, z], (t) => ({ turn: [0.14 * t.pitch, 0, s * 0.1 * t.yaw + 0.08 * t.roll] }), () => draw(s, [s * x, y, z], name), { far: true, name: s > 0 ? name : `${name}-left` });
  }
}

/** Its turret: what stands on its ring (`house`), what tips in its face (`cradle`) and each barrel run out of that (`barrel(s, x, y, z)`, `z` its hinge). */
function guns(k, house, cradle, barrel) {
  const [x0, y, z] = DECK.at;
  k.move(DECK.at, ({ turrets: [t] }) => ({ turn: [0, t.yaw, 0] }), () => {
    house(y, z);
    k.move([x0, y, z], ({ turrets: [t] }) => ({ turn: [t.pitch, 0, 0] }), () => {
      cradle(y, z);
      for (const s of [1, -1]) k.move([s * DECK.out, y, z], (t) => ({ slide: [0, 0, OUT * (1 - t.act) + 0.7 * (t.turrets[0].kick ?? 0)] }), () => barrel(s, s * DECK.out, y, z), { far: true });
    }, { far: true });
  }, { far: true, name: 'turret0' });
}

function* compact(k) {
  // The plough: one swept shell, dished like a ship's bow wave, in five leaves.
  const line = [[0, -9.0, -2.7, 2.0], [1.6, -8.75, -2.72, 2.12], [3.3, -8.05, -2.7, 2.2], [5.0, -6.95, -2.6, 2.2], [6.5, -5.6, -2.35, 2.05], [7.7, -4.1, -1.85, 1.65]].map(([x, z, lo, hi]) => ({ x, z, lo, hi }));
  const shell = [...other(line), ...line.slice(1)], shape = { dish: 0.85, foot: 1.0, lip: 0.5, thick: 0.45 };
  blade(k, shell, { ...shape, belt: 3, ends: ['accent', 'accent'] });
  const near = (x) => { const i = line.findIndex((c) => c.x >= x - 1e-6), b = line[Math.max(1, i)], a = line[Math.max(1, i) - 1]; return across(a, b, 1).reduce((p, q) => ({ ...p, ...Object.fromEntries(Object.keys(p).map((key) => [key, p[key] + ((q[key] - p[key]) * (x - a.x)) / (b.x - a.x)])) })); };
  const strip = (x, w, paint, proud) => { const cuts = [near(x - w), near(x + w)]; for (const c of [cuts, other(cuts)]) blade(k, c, { ...shape, thick: 0.2, proud, paint, edge: paint, back: paint, ends: [paint, paint] }); };
  for (const x of [1.75, 4.6]) strip(x, 0.07, 'dark', 0.03);
  blade(k, [{ x: -0.22, z: -9.12, lo: -2.75, hi: 2.2 }, { x: 0, z: -9.35, lo: -2.8, hi: 2.3 }, { x: 0.22, z: -9.12, lo: -2.75, hi: 2.2 }], { ...shape, paint: 'accent', edge: 'accent', ends: ['accent', 'accent'] });
  for (const s of [1, -1]) k.box([1.3, 0.26, 0.2], [s * 3.3, 1.5, -8.02], { paint: 'lamp', both: false, rot: [0, -s * 0.5, 0], cut: 0 });
  // The frame that carries it.
  for (const [x, y, z, hx, hy, hz] of [[2.0, 0.9, -7.7, 0.9, 0.4, -4.1], [2.0, -1.4, -7.9, 0.9, -0.5, -4.0], [5.6, 0.7, -5.6, 1.4, 0.4, -2.5], [5.6, -1.2, -5.8, 1.4, -0.4, -2.4]]) k.rod([x, y, z], [hx, hy, hz], 0.24, { r1: 0.3, seg: 8, paint: 'metal', both: true });
  // The hull: turned and tapering, a chine down its side.
  const h = k.hull([[-7.2, 0.7, 0.45, 0.5, 0, 0], [-4.6, 1.6, 1.3, 1.15, 0, 0.05], [-1.6, 2.15, 1.85, 1.4, 0, 0.1], [2.6, 2.1, 1.75, 1.4, 0, 0.1], [6.4, 1.6, 1.25, 1.05, 0, 0.15], [8.0, 1.2, 0.85, 0.8, 0, 0.2]], { section: 'fold', smooth: true, steps: 3, paint: (z, s) => (s > 4 ? 'dark' : 'body'), ends: ['dark', 'dark'] });
  accentBand(k, h, -5.2, 0.3); accentBand(k, h, 6.6, 0.3);
  for (const [a, b] of [[1.3, 2.5], [2.7, 3.9], [4.1, 5.3]]) k.plate(h, [a, b], [1.1, 2.7], { rise: 0.06, both: true, paint: a > 2 && a < 3 ? 'patch' : 'body' });
  // Its bridge, a blister set well back, and a fin behind it.
  k.hull([[1.7, 0.3, 0.1, 0.5, 0, 2.2], [2.5, 0.85, 0.8, 0.6, 0, 2.2], [4.3, 0.85, 0.85, 0.7, 0, 2.1], [6.2, 0.2, 0.2, 0.4, 0, 1.6]], { section: 'round', smooth: true, steps: 3, paint: (z, s) => (z < 3.0 && Math.abs(s) < 5 ? 'glass' : 'body'), cuts: [3.0] });
  k.fin([[0, 0], [2.3, 1.7], [2.3, 2.5], [0, 2.7]], 0.2, [0, 2.4, 4.2], 0, { both: false, paint: 'body', edge: 'accent' });
  k.detail(() => { k.rod([0.35, 2.8, 4.2], [0.35, 4.6, 4.5], 0.05, { paint: 'metal', seg: 5 }); k.rod([-0.4, 2.8, 4.4], [-0.4, 4.0, 4.6], 0.04, { paint: 'metal', seg: 5 }); });
  // Blades out to the lift engines.
  for (const [x, y, z] of Object.values(LIFTS)) k.wing([[1.5, y + 0.15, z - 1.5, z + 1.6, 0.95], [x - 1.7, y, z - 0.95, z + 1.1, 0.7]], { paint: (i, c) => (c < 0.16 ? 'accent' : 'body') });
  yield;
  lifts(k, (s, at) => {
    k.box([0.9, 0.7, 1.5], [s * (Math.abs(at[0]) - 2.0), at[1], at[2]], { paint: 'dark', both: false, cut: 0.2 });
    roundLift(k, s, at, 2.1);
  });
  // Its turret: a turned dome on a swelling of the deck, two sleeved barrels.
  k.drum([0, 0], [[-0.2, 1.75, 2.1, 'body'], [0.35, 1.62, 1.8, 'dark'], [0.5, 1.5, 1.6, 'soot'], [0.5, 0.01, 0.01, 'soot']], { seg: 24, both: false, stand: [2.2, DECK.at[2]] });
  yield;
  guns(k, (y, z) => {
    const d = k.hull([[z - 1.55, 0.85, 0.3, 0.45, 0, y - 0.1], [z - 1.0, 1.35, 0.62, 0.62, 0, y - 0.05], [z + 0.3, 1.5, 0.75, 0.62, 0, y - 0.05], [z + 1.5, 1.1, 0.5, 0.5, 0, y - 0.1], [z + 2.5, 0.35, 0.16, 0.2, 0, y - 0.2]], { section: 'round', smooth: true, steps: 3, both: false, ends: ['dark', 'dark'] });
    accentBand(k, d, z + 0.5, 0.3);
    k.box([0.5, 0.14, 0.12], [0, y + 0.55, z - 1.12], { paint: 'lamp', both: false, rot: [0.6, 0, 0], cut: 0 });
  }, (y, z) => k.rod([-1.15, y, z - 0.7], [1.15, y, z - 0.7], 0.62, { paint: 'dark', seg: 14 }), (s, x, y, z) => {
    k.drum([x, y], [[z - 3.3, 0.2, 0.2, 'body'], [z - 3.2, 0.3, 0.3, 'body'], [z - 1.3, 0.4, 0.4, 'body'], [z - 0.4, 0.4, 0.4, 'dark'], [z - 0.4, 0.05, 0.05]], { seg: 14, both: false });
    k.rod([x, y, z - 3.1], [x, y, z - 7.0], 0.19, { paint: 'metal', seg: 10 });
    k.drum([x, y], [[z - DECK.long, 0.1, 0.1, 'soot'], [z - DECK.long, 0.28, 0.28, 'dark'], [z - 6.5, 0.28, 0.28, 'dark'], [z - 6.4, 0.15, 0.15]], { seg: 12, both: false });
  });
  engine(k, [0, 0.2, 8.9], 0.95, 0.75, 6.6, { long: 1.3, both: false });
}

function* hegemony(k) {
  // The plough: three flat slabs a side, each lapped behind the last, on a heavy stem between two tusks.
  const slabs = [[0.35, 2.95, -8.7, 1.75], [2.75, 5.35, -7.45, 2.05], [5.1, 7.75, -6.1, 1.8]], slope = 0.52;
  slabs.forEach(([x0, x1, z, hi], i) => {
    const cut = (x) => ({ x, z: z + (x - x0) * slope, lo: -2.7 + i * 0.22, hi }), cuts = [cut(x0), cut(x1)];
    for (const c of [cuts, other(cuts)]) {
      blade(k, c, { bends: 2, dish: -0.1, foot: 0.85, lip: -0.45, thick: 0.75, paint: (_, j) => (j ? 'body' : i === 1 ? 'patch' : 'body') });
    }
    const band = [x0 + 0.25, x1 - 0.12].map((x) => { const c = cut(x); return { x, z: c.z - 0.42, lo: -1.75 + i * 0.16, hi: -0.95 + i * 0.12 }; });
    for (const c of [band, other(band)]) blade(k, c, { bends: 1, dish: 0, foot: 0.2, lip: 0, thick: 0.1, paint: 'accent', edge: 'accent', back: 'accent', ends: ['accent', 'accent'] });
    for (const s of [1, -1]) {
      const c = cut((x0 + x1) / 2), yaw = -s * Math.atan(slope);
      k.box([x1 - x0 - 0.3, 0.3, 0.7], [s * c.x, hi + 0.02, c.z + 0.55], { paint: 'dark', both: false, rot: [0, yaw, 0], cut: 0.08 }); // its coping
      k.detail(() => { for (const e of [-0.34, 0.34]) k.box([0.3, 0.3, 0.2], [s * (c.x + e * (x1 - x0)), hi - 0.55, c.z + e * (x1 - x0) * slope + 0.2], { paint: 'dark', both: false, rot: [0.25, yaw, 0], cut: 0.05 }); });
    }
  });
  k.box([0.9, 4.9, 1.5], [0, -0.35, -8.5], { paint: 'dark', both: false, cut: 0.2, nose: [0.5, 0.94] });
  k.box([0.5, 1.0, 2.6], [1.15, -1.9, -9.0], { paint: 'accent', nose: [0.5, 0.45], cut: 0.08 });
  k.box([1.4, 0.3, 0.2], [1.75, 1.3, -7.86], { paint: 'lamp', rot: [0, -Math.atan(slope), 0], cut: 0 });
  // Its frame: square beams from the hull to each slab.
  for (const [x, z, l, yaw] of [[1.6, -6.2, 3.4, 0.1], [3.3, -4.7, 4.6, -0.75]]) for (const y of [0.75, -1.25]) k.box([0.5, 0.5, l], [x, y, z], { paint: 'metal', rot: [0, yaw, 0], cut: 0.08 });
  // The hull: a stepped slab under lapped armour.
  const h = k.hull([[-5.6, 1.5, 0.8, 1.1], [-4.6, 2.1, 1.45, 1.5], [5.6, 2.3, 1.6, 1.6], [7.6, 1.8, 1.1, 1.2, 0, 0.1]], { section: 'belt', paint: (z, s) => (s > 4 ? 'dark' : 'body'), ends: ['dark', 'dark'] });
  for (const z of [0.2, 1.9, 3.6]) k.plate(h, [z, z + 1.55], [1.2, 3], { rise: 0.09, lift: 0.22, both: true });
  k.box([3.0, 1.2, 4.0], [0, 1.95, 3.8], { both: false, nose: [0.82, 0.8], tail: [0.9, 0.8], cut: 0.24 });
  k.box([2.1, 1.0, 2.3], [0, 2.9, 3.7], { both: false, nose: [0.8, 0.8], cut: 0.2 });
  k.box([1.7, 0.2, 0.14], [0, 3.02, 2.72], { paint: 'lamp', both: false, rot: [0.1, 0, 0], cut: 0 });
  k.box([2.2, 0.16, 1.7], [0, 3.42, 3.8], { paint: 'accent', both: false, cut: 0.04 });
  k.detail(() => { k.rod([0.5, 3.4, 4.3], [0.5, 5.3, 4.5], 0.06, { paint: 'metal', seg: 5 }); k.box([0.9, 0.1, 0.16], [0.5, 4.7, 4.42], { paint: 'dark', both: false, cut: 0 }); for (const z of [3.2, 3.8, 4.4]) k.box([0.12, 0.16, 0.34], [1.0, 2.95, z], { paint: 'lamp', cut: 0 }); });
  // Shelves out to the lift engines, and the skirt between them.
  for (const [x, y, z] of Object.values(LIFTS)) k.box([x - 2.6, 1.0, 1.9], [(x + 0.3) / 2 + 0.2, y, z], { paint: 'dark', cut: 0.2 });
  k.box([0.6, 0.8, 7.2], [2.45, -0.4, 1.9], { cut: 0.14 });
  yield;
  lifts(k, (s, at, name) => {
    squareLift(k, s, at, name === 'lift' ? [4.0, 4.4] : [3.7, 4.5]);
    k.box([0.3, 0.8, 1.9], [at[0] + s * (name === 'lift' ? 2.0 : 1.86), at[1] + 0.1, at[2] + 0.5], { paint: 'patch', both: false, cut: 0.1 });
  });
  // Its turret: a stepped house of slabs, two square-sleeved barrels.
  k.box([3.5, 1.1, 3.6], [0, 2.1, DECK.at[2] + 0.1], { both: false, cut: 0.4, nose: [0.86, 0.9] });
  k.drum([0, 0], [[0, 1.45, 1.45, 'dark'], [0.16, 1.42, 1.42, 'soot'], [0.16, 0.01, 0.01, 'soot']], { seg: 20, both: false, stand: [2.7, DECK.at[2]] });
  yield;
  guns(k, (y, z) => {
    k.box([2.9, 1.15, 3.1], [0, y, z + 0.25], { both: false, cut: 0.26, nose: [0.78, 0.7], tail: [0.86, 0.8] });
    k.box([2.96, 0.3, 0.9], [0, y + 0.44, z + 0.5], { paint: 'accent', both: false, cut: 0.08 });
    k.box([0.5, 0.9, 1.7], [1.5, y - 0.05, z + 0.1], { cut: 0.14, nose: [0.8, 0.7] });
    k.box([0.62, 0.16, 0.14], [0, y + 0.52, z - 1.12], { paint: 'lamp', both: false, rot: [0.4, 0, 0], cut: 0 });
  }, (y, z) => k.box([2.1, 0.8, 1.6], [0, y, z - 0.9], { paint: 'dark', both: false, cut: 0.16, nose: [0.96, 0.8] }), (s, x, y, z) => {
    k.box([0.72, 0.72, 2.6], [x, y, z - 2.0], { paint: 'dark', both: false, cut: 0.12, nose: [0.84, 0.84] });
    k.box([0.4, 0.44, 3.9], [x, y, z - 5.0], { paint: 'metal', both: false, cut: 0.08 });
    k.box([0.62, 0.6, 0.95], [x, y, z - DECK.long + 0.48], { paint: 'accent', both: false, cut: 0.1 });
    k.box([0.26, 0.26, 0.05], [x, y, z - DECK.long - 0.02], { paint: 'soot', both: false, cut: 0 });
  });
  engine(k, [1.0, 0, 8.6], 0.72, 0.8, 6.4, { ring: 'square', long: 1.2 });
  k.fin([[0, 0], [1.7, 1.1], [1.7, 2.0], [0, 2.4]], 0.26, [1.7, 1.2, 5.0], 0.2, { paint: 'accent' });
}

function* rogue(k) {
  // The plough: on the right a dozer's curved blade, on the left the plates of two warships and a hangar's door, held on one beam.
  const dozer = [[0.15, -8.6], [2.6, -8.1], [5.2, -6.8], [7.6, -4.9]].map(([x, z]) => ({ x, z, lo: -2.7, hi: 2.0 })), shape = { dish: 0.95, foot: 0.9, lip: 0.6, thick: 0.4 };
  blade(k, dozer, { ...shape, paint: 'patch' });
  for (const i of [0, 1, 2]) { const [a, b] = [dozer[i], dozer[i + 1]], at = across(a, b, 12); blade(k, i ? [at[0], at[1]] : [at[4], at[5]], { ...shape, proud: 0.12, thick: 0.1, paint: 'dark', edge: 'dark' }); }
  blade(k, across(dozer[0], dozer[3], 6, 0.95).map((c) => ({ ...c, lo: 1.55, hi: 2.3, z: c.z - 0.32 })), { bends: 1, dish: 0.1, foot: 0.1, lip: 0.1, thick: 0.35, paint: 'accent', edge: 'dark' });
  const plates = [[0.1, 2.7, -8.5, 'body', 2.45, -2.5], [2.45, 5.2, -7.55, 'patch', 1.7, -2.85], [4.9, 7.7, -5.9, 'body', 2.15, -2.2]];
  plates.forEach(([x0, x1, z, paint, hi, lo], i) => {
    const cut = (x) => ({ x: -x, z: z + (x - x0) * 0.5, lo, hi });
    blade(k, [cut(x1), cut(x0)], { bends: 2, dish: -0.05, foot: 0.6, lip: -0.35, thick: 0.6, paint });
    if (i === 2) for (const [a, b] of [[0.5, 0.95], [1.4, 1.85], [2.2, 2.6]]) { const c = [cut(x0 + b), cut(x0 + a)].map((q) => ({ ...q, lo: lo + 0.35, hi: hi - 0.35, z: q.z - 0.06 })); blade(k, c, { bends: 2, dish: -0.05, foot: 0.52, lip: -0.3, thick: 0.1, paint: 'accent', edge: 'accent', back: 'accent', ends: ['accent', 'accent'] }); }
    k.detail(() => { for (const f of [0.12, 0.88]) for (const y of [0.7, 0.3]) { const c = cut(x0 + f * (x1 - x0)); k.box([0.26, 0.26, 0.3], [c.x, lo + (hi - lo) * y, c.z - 0.1 + (0.6 - y) * 0.6], { paint: 'dark', both: false, cut: 0.05, rot: [0, 0.46, 0] }); } });
  });
  k.box([0.5, 5.2, 1.3], [0, -0.2, -8.35], { paint: 'dark', both: false, cut: 0.12 });
  k.box([1.2, 0.28, 0.2], [2.2, 1.3, -8.5], { paint: 'lamp', both: false, rot: [0, -0.35, 0], cut: 0 });
  k.box([0.8, 0.8, 0.5], [-1.5, 2.65, -7.5], { paint: 'dark', both: false, cut: 0.1 }); k.box([0.56, 0.56, 0.1], [-1.5, 2.65, -7.78], { paint: 'lamp', both: false, cut: 0 }); // a lamp off something bigger
  for (const s of [1, -1]) { spar(k, [s * 0.9, 0.8, -4.4], [s * 5.6, 0.4, -4.9], 0.5, 0.15, { n: 5 }); for (const y of [0.7, -1.2]) k.rod([s * 1.4, y, -6.9], [s * 1.0, y * 0.5, -3.4], 0.26, { seg: 6, paint: 'metal' }); }
  for (const s of [1, -1]) k.rod([s * 5.2, -1.2, -5.0], [s * 1.6, -0.5, -2.6], 0.24, { seg: 6, paint: 'metal' });
  // The hull: a freighter's cab on a girder, a tank and a crate lashed on it, a block of engine behind.
  const c = k.hull([[-5.2, 1.2, 0.7, 0.9], [-4.4, 1.9, 1.4, 1.35], [0.1, 2.0, 1.5, 1.4], [0.7, 1.5, 1.1, 1.1]], { section: 'block', paint: (z, s) => (s > 3 ? 'dark' : 'patch'), ends: ['dark', 'dark'] });
  accentBand(k, c, -3.7, 0.35);
  truss(k, [0, 0.2], 0.2, 4.6, 1.5, { bars: 4, t: 0.26, n: 4 });
  k.box([2.0, 1.4, 3.0], [0.2, 1.0, 2.5], { both: false, cut: 0.18 });
  for (const z of [1.7, 3.3]) k.detail(() => k.box([2.1, 1.5, 0.2], [0.2, 1.0, z], { paint: 'dark', both: false, cut: 0.14 }));
  k.box([1.5, 1.5, 1.9], [-0.35, 2.3, 2.7], { paint: 'patch', both: false, cut: 0.2, nose: [0.86, 0.82] });
  k.box([1.1, 0.36, 0.12], [-0.35, 2.62, 1.74], { paint: 'glass', both: false, rot: [0.2, 0, 0], cut: 0 });
  k.detail(() => { k.rod([0.15, 2.9, 3.2], [0.15, 5.4, 3.5], 0.06, { paint: 'metal', seg: 5 }); k.rod([-0.8, 2.9, 3.0], [-0.8, 4.3, 3.1], 0.05, { paint: 'metal', seg: 5 }); });
  const e = k.hull([[4.0, 1.4, 1.2, 1.2], [4.5, 1.9, 1.6, 1.5], [7.4, 1.8, 1.5, 1.45], [8.0, 1.4, 1.1, 1.1]], { section: 'facet', ends: ['dark', 'dark'] });
  wanted(k, e, [[4.8, 0.3], [5.4, 0.3]], 6.2, 0.45);
  // Arms out to its lift engines: girders right, a plate and a pipe left; two round ones off a dropship, two square off a hauler.
  for (const [x, y, z] of Object.values(LIFTS)) {
    spar(k, [0.8, y, z], [x - 1.7, y, z], 0.7, 0.2, { n: 4 });
    k.box([x - 2.0, 0.5, 1.7], [-(x + 0.2) / 2, y, z], { paint: 'dark', both: false, cut: 0.1 });
  }
  yield;
  lifts(k, (s, at, name) => {
    k.box([0.9, 0.8, 1.6], [s * (Math.abs(at[0]) - 1.95), at[1], at[2]], { paint: 'dark', both: false, cut: 0.12 });
    if ((s > 0) === (name === 'lift')) roundLift(k, s, at, 2.1, { paint: s > 0 ? 'patch' : 'body', ring: 'dark', blades: s > 0 ? 7 : 5 });
    else squareLift(k, s, at, [3.7, 4.2], { paint: s > 0 ? 'body' : 'patch', shoulder: 'body' });
  });
  // Its turret: one house, a long gun off a cruiser beside one in a jacket.
  k.box([3.3, 1.2, 3.4], [0, 2.05, DECK.at[2]], { paint: 'dark', both: false, cut: 0.3 });
  k.drum([0, 0], [[0, 1.45, 1.45, 'metal'], [0.2, 1.42, 1.42, 'soot'], [0.2, 0.01, 0.01, 'soot']], { seg: 14, both: false, stand: [2.7, DECK.at[2]] });
  yield;
  guns(k, (y, z) => {
    k.box([2.5, 1.2, 2.9], [0, y, z + 0.2], { both: false, cut: 0.2, nose: [0.86, 0.74] });
    k.box([0.4, 0.9, 1.9], [1.42, y, z], { paint: 'patch', both: false, cut: 0.1, rot: [0, 0, 0.1] });
    k.box([1.0, 0.7, 0.7], [-0.5, y + 0.4, z + 1.9], { paint: 'patch', both: false, cut: 0.12 });
    k.box([1.1, 0.2, 0.6], [0.4, y + 0.62, z + 0.1], { paint: 'accent', both: false, cut: 0.05 });
    k.box([0.5, 0.18, 0.12], [0, y + 0.52, z - 1.2], { paint: 'lamp', both: false, rot: [0.3, 0, 0], cut: 0 });
  }, (y, z) => k.box([2.0, 0.8, 1.5], [0, y, z - 0.9], { paint: 'dark', both: false, cut: 0.12 }), (s, x, y, z) => {
    if (s > 0) k.box([0.66, 0.66, 2.6], [x, y, z - 2.0], { paint: 'dark', both: false, cut: 0.1 });
    else k.drum([x, y], [[z - 4.9, 0.2, 0.2, 'patch'], [z - 4.8, 0.36, 0.36, 'patch'], [z - 1.1, 0.4, 0.4, 'patch'], [z - 1.0, 0.05, 0.05]], { seg: 10, both: false });
    k.rod([x, y, z - 1.6], [x, y, z - DECK.long + 0.4], s > 0 ? 0.2 : 0.23, { paint: 'metal', seg: 8 });
    k.drum([x, y], [[z - DECK.long, 0.12, 0.12, 'soot'], [z - DECK.long, 0.3, 0.3, 'dark'], [z - 6.6, 0.3, 0.3, 'dark'], [z - 6.6, 0.12, 0.12]], { seg: s > 0 ? 6 : 10, both: false });
  });
  engine(k, [0.75, 0, 8.9], 0.68, 0.68, 6.4, { long: 1.1, both: false }); engine(k, [-0.8, 0.1, 8.7], 0.55, 0.62, 6.4, { ring: 'square', long: 1.1, both: false });
}

const DRAWN = { compact, hegemony, rogue };
export const warden = (k, side) => DRAWN[side](k);
