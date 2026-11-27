// The capital ships' plans (see docs/superpowers/specs/2026-11-26-capital-ships-design.md): each a fixed layout of
// simple solids (see sim/solids.js) in the ship's own frame (its nose along -Z, its top +Y), the same solids it is
// drawn from and collides as, so what you see is what you hit, and every gap you see you can fly through.
//
// The Meridian carrier (the Compact's): a long, bulky box spine through three rings, a round prow, hangar slots cut
// into both flanks of the spine between the rings, an engine block of three nozzles at the stern, a bridge on its
// back, and its guns: main batteries on the spine and the rings (each a solid turret and solid barrels) and many small
// point-defence mounts (drawn only: each stands a few units proud of the hull). Each solid names its `part`, for the
// look, and a gun's solids name their `mount`.
import { Matrix4, Quaternion, Vector3 } from 'three';

const Z = new Vector3(0, 0, 1);

const LENGTH = 900;
const NOSE = -LENGTH / 2;
const STERN = LENGTH / 2;
const SPINE = { x: 80, y: 50 };               // the spine's half-width and half-height
const BAY = { long: 40, tall: 36, deep: 32 }; // a hangar slot: a player ship lands in it comfortably
const CORE = SPINE.x - BAY.deep;              // the spine's core between its flanks' bays: half-width
const DECK = SPINE.y - BAY.tall / 2;          // a bay's floor and ceiling plates: thickness
const RINGS = Object.freeze([-270, 0, 270].map((z) => Object.freeze({ z, inner: 170, outer: 200, half: 15 })));
const SPOKE = { from: 62, to: 176, half: 8 }; // a ring's four spokes, diagonal from inside the spine (their inner corners too) into the ring
const HUB = 16;                               // the middle ring's hub: half-length (the outer rings sit on the fore and aft blocks)
/** Along each bay section, from its fore end: bulkhead, bay, bulkhead, bay, bulkhead. */
const SECTION = [55, BAY.long, 48, BAY.long, 55];
const SECTIONS = Object.freeze([[-254, -HUB], [HUB, 254]]);
/** A main battery: its housing's radius and half-height, its barrels' half-sizes (width, height, length). */
const MAIN = { radius: 18, half: 7, barrels: [10, 4, 35] };
const PD_SIZE = 3; // a point-defence mount's base radius

const box = (part, center, half, turn = null) => ({ type: 'box', part, center, half, turn });

/** The turn that takes a solid's (or a fitting's) own y to `y` and its own z to `z` (null if it is none). */
export function basis(y, z) {
  const u = new Vector3(...y), a = new Vector3(...z);
  const q = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(new Vector3().crossVectors(u, a), u, a));
  return Math.abs(q.w) > 1 - 1e-12 ? null : q;
}

/** The main batteries: on the fore block's back and belly, the aft block's belly and the rings' outer faces, all aimed along the nose. */
const MAINS = [
  ['main-fore-dorsal', [0, SPINE.y, -310], [0, 1, 0]],
  ['main-fore-ventral', [0, -SPINE.y, -310], [0, -1, 0]],
  ['main-aft-ventral', [0, -SPINE.y, 360], [0, -1, 0]],
  ['main-ring1-dorsal', [0, RINGS[0].outer, RINGS[0].z], [0, 1, 0]],
  ['main-ring2-ventral', [0, -RINGS[1].outer, RINGS[1].z], [0, -1, 0]],
  ['main-ring3-dorsal', [0, RINGS[2].outer, RINGS[2].z], [0, 1, 0]],
].map(([name, pos, up]) => ({ name, kind: 'main', pos, up, aim: [0, 0, -1], size: MAIN.radius }));

/** The point-defence mounts: along the blocks' back and belly edges, round each ring's outer face and on the bay sections' flanks. */
function pdMounts() {
  const at = [];
  for (const z of [-335, -295, 300, 345]) for (const x of [-70, 70]) for (const y of [-SPINE.y, SPINE.y]) at.push([[x, y, z], [0, Math.sign(y), 0]]);
  for (const r of RINGS) for (let k = 0; k < 4; k++) {
    const a = Math.PI / 4 + (k * Math.PI) / 2, c = Math.cos(a), s = Math.sin(a);
    at.push([[c * r.outer, s * r.outer, r.z], [c, s, 0]]);
  }
  for (const z of [-135, 135]) for (const x of [-SPINE.x, SPINE.x]) for (const y of [-34, 34]) at.push([[x, y, z], [Math.sign(x), 0, 0]]);
  return at.map(([pos, up], i) => ({ name: `pd-${i + 1}`, kind: 'pd', pos, up, aim: [0, 0, -1], size: PD_SIZE }));
}

/** A main battery's two solids: its housing (a cylinder standing on the hull, round its up) and its barrels (a box along its aim). */
function gunSolids(m) {
  const at = (h, along) => m.pos.map((p, i) => p + m.up[i] * h + m.aim[i] * along);
  return [
    { type: 'cylinder', part: 'turret', mount: m.name, center: at(MAIN.half, 0), radius: MAIN.radius, half: MAIN.half, turn: basis(m.aim, m.up) },
    { ...box('barrels', at(MAIN.half + 2, MAIN.barrels[2]), MAIN.barrels, basis(m.up, m.aim)), mount: m.name },
  ];
}

function meridianSolids() {
  const fore = [-360, RINGS[0].z + RINGS[0].half + 1], aft = [RINGS[2].z - RINGS[2].half - 1, 385];
  const solids = [
    { type: 'cylinder', part: 'prow', center: [0, 0, NOSE + 50], radius: SPINE.y, half: 50 },
    box('spine', [0, 0, (fore[0] + fore[1]) / 2], [SPINE.x, SPINE.y, (fore[1] - fore[0]) / 2]), // fore block, under ring 1
    box('spine', [0, 0, (aft[0] + aft[1]) / 2], [SPINE.x, SPINE.y, (aft[1] - aft[0]) / 2]),     // aft block, under ring 3
    box('spine', [0, 0, 0], [SPINE.x, SPINE.y, HUB]),                                           // the middle ring's hub
    box('core', [0, 0, 0], [CORE, SPINE.y, 254]),          // the core through the bay sections
    box('engine', [0, 0, 403], [110, 70, 23]),             // the engine block
    box('bridge', [0, SPINE.y + 30, 340], [24, 30, 35]),
  ];
  for (const x of [-60, 0, 60]) solids.push({ type: 'cylinder', part: 'nozzle', center: [x, 0, STERN - 12], radius: 26, half: 12 });
  for (const r of RINGS) {
    solids.push({ type: 'ring', part: 'ring', center: [0, 0, r.z], inner: r.inner, outer: r.outer, half: r.half });
    for (let k = 0; k < 4; k++) {
      const a = Math.PI / 4 + (k * Math.PI) / 2, mid = (SPOKE.from + SPOKE.to) / 2;
      solids.push(box('spoke', [Math.cos(a) * mid, Math.sin(a) * mid, r.z], [(SPOKE.to - SPOKE.from) / 2, SPOKE.half, r.half + 1], new Quaternion().setFromAxisAngle(Z, a)));
    }
  }
  for (const [from, to] of SECTIONS) {
    const mid = (from + to) / 2, half = (to - from) / 2;
    solids.push(box('deck', [0, SPINE.y - DECK / 2, mid], [SPINE.x, DECK / 2, half]));
    solids.push(box('deck', [0, -SPINE.y + DECK / 2, mid], [SPINE.x, DECK / 2, half]));
    let z = from;
    SECTION.forEach((len, i) => {
      if (i % 2 === 0) solids.push(box('bulkhead', [0, 0, z + len / 2], [SPINE.x, SPINE.y - DECK, len / 2]));
      z += len;
    });
  }
  for (const m of MAINS) solids.push(...gunSolids(m));
  return solids;
}

function meridianBays() {
  const bays = [];
  const depth = BAY.deep / 2, height = BAY.tall / 2;
  for (const [from] of SECTIONS) {
    let z = from;
    SECTION.forEach((len, i) => {
      if (i % 2 === 1) for (const side of [1, -1]) bays.push({ center: [side * (CORE + depth), 0, z + len / 2], half: [depth, height, len / 2], open: [side, 0, 0] });
      z += len;
    });
  }
  return bays;
}

/** The ring section (0 fore, 1 middle, 2 aft) a part at `z` along the ship is in: its ring's shield covers it. */
const sectionOf = (z) => (z < -135 ? 0 : z > 135 ? 2 : 1);

/**
 * Its parts' mounts (see sim/bossparts.js and boss.js createMount), the breakable ships the world pins on: a
 * point-defence turret on each pd mount (naming it), a bay at the back of each hangar slot (on the core wall, facing out
 * of its mouth, naming the slot), an engine in each nozzle's mouth, facing aft, and two shield emitters on each ring's
 * outer face, abeam (naming the ring whose section they shield). Every turret and bay is in a ring's `section`.
 */
function meridianParts(mounts, bays, engines) {
  return [
    ...mounts.filter((m) => m.kind === 'pd').map((m) => ({ kind: 'pdturret', mount: m.name, pos: m.pos, normal: m.up, section: sectionOf(m.pos[2]) })),
    ...bays.map((b, bay) => ({
      kind: 'bay', bay, pos: [b.center[0] - b.open[0] * b.half[0], b.center[1], b.center[2]], normal: b.open, section: sectionOf(b.center[2]),
    })),
    ...engines.map((e) => ({ kind: 'engine', pos: e.pos, normal: [0, 0, 1] })),
    ...RINGS.flatMap((r, shields) => [1, -1].map((x) => ({ kind: 'emitter', shields, pos: [x * r.outer, 0, r.z], normal: [x, 0, 0] }))),
  ];
}

const freeze = (o) => {
  if (o && typeof o === 'object' && !(o instanceof Quaternion)) {
    Object.values(o).forEach(freeze);
    Object.freeze(o);
  }
  return o;
};

const BAYS = meridianBays();
const ENGINES = [-60, 0, 60].map((x) => ({ pos: [x, 0, STERN], radius: 20 }));
const MOUNTS = [...MAINS, ...pdMounts()];

/**
 * The Meridian carrier: its `solids` (specs, see sim/solids.js, each with its `part`, a gun's with its `mount`), its
 * hangar `bays` (each an opening's centre, half-sizes and the way it opens), its `engines` (each nozzle's mouth and
 * radius), its main `guns` (where its broadsides leave from, see sim/capitalfight.js), its `core`, its `rings`, its gun
 * `mounts` (each named, `main` or `pd`, standing at `pos` on the hull with its `up` out
 * of it, its rest `aim` and its `size`: a main battery's housing radius, a point-defence mount's base radius; a main
 * battery's solids are those naming it), its `partMounts` (the mounts of its breakable parts, see meridianParts) and its
 * colours.
 */
export const MERIDIAN = freeze({
  design: 'meridian', side: 'compact', name: 'Meridian carrier', length: LENGTH,
  solids: meridianSolids(),
  bays: BAYS,
  rings: RINGS,
  engines: ENGINES,
  mounts: MOUNTS,
  partMounts: meridianParts(MOUNTS, BAYS, ENGINES),
  // Its broadsides' spots (see sim/capitalfight.js), on its starboard flank (mirrored to port): two on the fore block,
  // two on the aft, clear of the rings and the bays; each shifted 30 along it stays inside the hull.
  guns: [[SPINE.x + 1, 0, -330], [SPINE.x + 1, 0, -295], [SPINE.x + 1, 0, 300], [SPINE.x + 1, 0, 345]],
  core: [0, 0, 0], // its core, exposed when its hull bar is down (see sim/capitalfight.js): the middle ring's hub
  colors: {
    hull: 0xebe5d3, stripe: 0x2d8ae6, engine: 0xa9dcff, bay: 0x1d222c, bayGlow: 0x1a3248, trim: 0xc9c2ad,
    gun: 0x9a968c, panel: 0x5d5a52, window: 0xfff4d8, port: 0xff4636, starboard: 0x3cff78, marker: 0xffe2a0,
  },
});

/** Every capital ship's plan by its design. */
export const CAPITAL_PLANS = Object.freeze({ meridian: MERIDIAN });

/**
 * A capital's colours when another side flies it (there is one design so far, so a fleet battle's second capital is
 * a Meridian carrier in its side's paint): the Hegemony's graphite hull and trim, polished bronze stripes and amber
 * engines and lamps (as its raiders', see sidepaints.js).
 */
export const CAPITAL_PAINTS = freeze({
  hegemony: {
    hull: 0x4a5058, stripe: 0xc8964a, engine: 0xffc860, bay: 0x15171b, bayGlow: 0x3a2a14, trim: 0x2c3036,
    gun: 0x5a5148, panel: 0x1e2125, window: 0xffd89a, port: 0xff4636, starboard: 0x3cff78, marker: 0xffb050,
  },
});

/** The colours `plan` is painted in for `side`: its own for its own side (or a side with no paint here), else that side's. */
export const capitalPaint = (plan, side) => (side === plan.side ? plan.colors : CAPITAL_PAINTS[side] ?? plan.colors);
