// What of the Gate a shot and a ship can touch (docs/superpowers/specs/2026-12-27-starwake-boss-design.md): the solids of its hull and
// of the parts that can be shot off it, each on a piece of its rig (rig.js), and its plan. Its ring is a ring: what flies through its open
// door touches nothing. Lengths are its drawing's.
import { Quaternion, Vector3 } from 'three';
import { DEG, HELD, HOLDS, HORN, HORNS, HULLS, N, PETALS, REST, UNIT, along, clamp, createStand, mix, on, standGate } from './rig.js';

const Z = new Vector3(0, 0, 1), turned = (a) => new Quaternion().setFromAxisAngle(Z, a);
const box = (center, half, turn = null) => ({ type: 'box', center, half, turn });

// ---------- its hull ----------

const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));
/** The solids of its hull, each on its piece: `ring` those of the ring, which drift off with its arcs. */
export const HULL = Object.freeze([
  { on: 'body', solid: { type: 'ring', center: [0, 0, 0.5], inner: 28, outer: 31.4, half: 7.5 } }, // the throat; its coat, once it is grown (gatebody.js)
  ...range(N, (i) => [-22, 0, 22].map((d) => ({ on: `arc${i}`, ring: true, solid: box(on(d * DEG, 39.8, 0), [12, 9.2, 12.4], turned(d * DEG)) }))).flat(),
  ...HULLS.map((i) => ({ on: `arc${i}`, ring: true, solid: { type: 'cylinder', center: [39, 0, 27.5], radius: 10.5, half: 15.5 } })), // its great drives
  ...HORNS.map((i) => ({ on: `arc${i}`, ring: true, solid: box(on(-14 * DEG, 42, 20), [8, 10, 9], turned(-14 * DEG)) })), // its horns' roots
  ...HULLS.map((i) => ({ on: `ship${i}`, ring: true, solid: HOLDS[i] === 'last' ? box([0, 1, -20], [13.5, 12, 30]) : box([0, 1, -17], [14, 12.5, 27]) })), // a warship to where its bow comes off, in its sheath
].map(Object.freeze));

// ---------- what can be shot off it ----------

const BOW = { bastion: [box([0, -3, -58], [12, 7.5, 12])], talon: [box([0, 0, -54], [9, 7.5, 9]), box([0, -0.5, -68.5], [5.5, 5.5, 6.5])] };
const GUNS = { bastion: [box([0, 8, -54], [7.2, 3, 11])], talon: [box([0, 9.5, -48], [3.4, 2.6, 12])] };
/** A horn, in lengths that turn as it curves. */
const HORN_SOLIDS = [[-4, 10], [10, 23], [23, 36], [36, 50], [50, 65]].map(([a, b]) => {
  const s = (a + b) / 2, [x, y, z, way] = along(s), t = clamp((s + 6) / (HORN + 6));
  return box([x, y, z], [mix(8.6, 0.8, t ** 1.1) + 1.4, (b - a) / 2 + 0.6, mix(9.6, 0.7, t ** 1.2) + 1.4], turned(way));
});
const name = (i) => HELD[HOLDS[i]].name;
/** Its parts, in the sim's order: `role`, the piece each is `on`, where it is aimed at (`middle`) and its `solids`, all in that piece's frame; `root`: where its gap is, once it is off, on piece `root.on`. */
export const PARTS = Object.freeze([
  ...HULLS.map((i) => ({ role: 'gatebow', arc: i, on: `ship${i}`, middle: [0, 0, -60], solids: BOW[name(i)], root: { on: `ship${i}`, at: [0, 0, -45], out: [0, 0, -1] } })),
  ...HULLS.map((i) => ({ role: 'gategun', arc: i, on: `ship${i}`, middle: [0, 9, -50], solids: GUNS[name(i)], root: { on: `ship${i}`, at: [0, 9, -40], out: [0, 1, 0] } })),
  ...HULLS.map((i) => ({ role: 'gatehood', arc: i, on: `ship${i}`, middle: [0, 5, -8], solids: [box([0, 3, -34], [16.5, 13.5, 38])], root: { on: `ship${i}`, at: [0, 14, -6], out: [0, 1, 0] } })),
  ...HORNS.map((i) => ({ role: 'gatehorn', arc: i, on: `horn${i}`, middle: along(24).slice(0, 3), solids: HORN_SOLIDS, root: { on: `arc${i}`, at: on(-10 * DEG, 50, 2), out: [1, 0, 0] } })),
  ...range(PETALS, (j) => ({ role: 'gatepetal', arc: null, on: `petal${j}`, middle: [-10, 0, -5], solids: [box([-6.5, 0, -3.5], [6.3, 10, 3.5]), box([-19.5, 0, -8.5], [6.5, 4.5, 3])], root: { on: `petal${j}`, at: [0, 0, 0], out: [0, 0, -1] } })),
  { role: 'gateeye', arc: null, on: 'body', middle: [0, 0, 6], solids: null, root: null },
  { role: 'gateheart', arc: null, on: 'heart', middle: [0, 0, 0], solids: [box([0, 0, 0], [9, 9, 16])], root: null },
].map((p, n) => Object.freeze({ ...p, key: `${p.role} ${p.on}`, n })));
/** How deep a sheath's hoods lie over its warship, shut and drawn back: the middle and the half length of what is hit of them. */
export const HOODED = Object.freeze([[-34, 38], [-3, 11]]);
/** How far off the middle of a gap a hit still lands in it (the world's units). */
export const GAP = 150;

// ---------- its plan ----------

const world = (p) => p.map((v) => v * UNIT), _v = new Vector3(), _q = new Quaternion(), _p = new Vector3(), _s = new Vector3();
/** Solid `spec` of piece matrix `m` in the whole's frame and the world's units. */
function stood(spec, m) {
  m.decompose(_p, _q, _s);
  const center = world(_v.fromArray(spec.center).applyMatrix4(m).toArray()), turn = spec.turn ? _q.clone().multiply(spec.turn) : _q.clone();
  return spec.type === 'box' ? { type: 'box', center, half: world(spec.half), turn } : { ...spec, center, turn, half: spec.half * UNIT, ...(spec.radius ? { radius: spec.radius * UNIT } : { inner: spec.inner * UNIT, outer: spec.outer * UNIT }) };
}
const REACHES = 820; // how far its hull goes, asleep: what is drawn round it on a map, and how far off it is met

/** The Gate as the sim flies it: its hull at rest, a mount for each part. */
export function gatePlan() {
  const stand = standGate(REST, createStand());
  return {
    design: 'greatgate', reach: REACHES, warship: 1, solids: HULL.map(({ on: piece, solid }) => stood(solid, stand[piece])), // stood anew as it moves (sim/gatebody.js)
    mounts: PARTS.map(({ role, key, n }) => ({ kind: role, variant: `gate${n}`, joint: key, pos: [0, 0, 0], normal: [0, 1, 0] })),
    parts: [], guns: [], engines: [],
  };
}
/** Part `n` of PARTS as the sim has it: its solids about its own middle. */
export const gatePart = (n) => () => {
  const { role, middle, solids } = PARTS[n];
  const own = solids?.map((s) => ({ ...s, center: world(s.center.map((v, c) => v - middle[c])), half: world(s.half), turn: s.turn }));
  return { design: role, reach: role === 'gateeye' ? 60 : 120, ...(own && { solids: own }), parts: [], guns: [], engines: [] };
};
