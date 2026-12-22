// The capital ships' plans (see docs/superpowers/specs/2026-11-26-capital-ships-design.md): each a fixed layout of
// simple solids (see sim/solids.js) in the ship's own frame (its nose along -Z, its top +Y), the same solids it is
// drawn from and collides as, so what you see is what you hit, and every gap you see you can fly through. Each side
// that flies one has its own (see sim/capitalraid.js CAPITALS): the Compact the Meridian, the Hegemony the Bastion (its
// plan below the Meridian's).
//
// The Meridian carrier (the Compact's): a long, bulky box spine through three rings, a round prow, hangar slots cut
// into both flanks of the spine between the rings, an engine block of three nozzles at the stern, a bridge on its
// back, and its guns: main batteries on the spine and the rings (each a solid turret and solid barrels) and many small
// point-defence mounts (drawn only: each stands a few units proud of the hull). Each solid names its `part`, for the
// look, and a gun's solids name their `mount`.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { ROLE_RADIUS } from './shipplan.js';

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
/** A point-defence mount's base radius: the biggest turret's that stands on one. */
export const PD_SIZE = ROLE_RADIUS.pdturret[1];

/**
 * A point-defence turret cannot depress within this of the hull it stands on (the capital raid design, §2): low on the
 * hull is the blind side. The cosine of the widest angle off its normal it fires at (see boss.js createMount).
 */
export const DEAD_CONE = 15 * (Math.PI / 180);
const PD_CONE = Math.sin(DEAD_CONE);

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

/** The point-defence mounts, six a section: the blocks' back and belly corners, each ring's flanks and the bay sections'. */
function pdMounts() {
  const at = [];
  for (const z of [-335, 345]) for (const x of [-70, 70]) for (const y of [-SPINE.y, SPINE.y]) at.push([[x, y, z], [0, Math.sign(y), 0]]);
  const ring = (r, k) => {
    const a = Math.PI / 4 + (k * Math.PI) / 2, c = Math.cos(a), s = Math.sin(a);
    at.push([[c * r.outer, s * r.outer, r.z], [c, s, 0]]);
  };
  RINGS.forEach((r, i) => [0, 2].forEach((k) => ring(r, i === 1 ? k + 1 : k)));
  for (const [z, x, y] of [[-135, 1, 1], [-135, -1, -1], [135, -1, 1], [135, 1, -1]]) at.push([[x * SPINE.x, y * 34, z], [x, 0, 0]]);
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

/** A section's fire-control node: on the spine's back under the fore and aft rings, on its belly under the middle one. */
const NODES = Object.freeze(RINGS.map((r, i) => Object.freeze({ kind: 'firenode', section: i, pos: [0, i === 1 ? -SPINE.y : SPINE.y, r.z], normal: [0, i === 1 ? -1 : 1, 0] })));

/**
 * Its parts' mounts (see sim/bossparts.js and boss.js createMount), the breakable ships the world pins on: a
 * point-defence turret on each pd mount (naming it), a bay at the back of each hangar slot (on the core wall, facing out
 * of its mouth, naming the slot; the two a section's spine runs through are twins, which burn together), an engine in
 * each nozzle's mouth, facing aft, two shield emitters on each ring's outer face, abeam (naming the ring whose section
 * they shield), and a fire-control node a section. Every turret, bay and node is in a ring's `section`.
 */
function meridianParts(mounts, bays, engines) {
  return [
    ...mounts.filter((m) => m.kind === 'pd').map((m) => ({ kind: 'pdturret', mount: m.name, pos: m.pos, normal: m.up, section: sectionOf(m.pos[2]), cone: PD_CONE })),
    ...bays.map((b, bay) => ({
      kind: 'bay', bay, pos: [b.center[0] - b.open[0] * b.half[0], b.center[1], b.center[2]], normal: b.open, section: sectionOf(b.center[2]), twin: `bays ${b.center[2]}`,
    })),
    ...engines.map((e) => ({ kind: 'engine', pos: e.pos, normal: [0, 0, 1] })),
    ...RINGS.flatMap((r, shields) => [1, -1].map((x) => ({ kind: 'emitter', shields, pos: [x * r.outer, 0, r.z], normal: [x, 0, 0] }))),
    ...NODES,
  ];
}

/** Its three sections, fore to aft: each its `name` as the raid says it, and its middle along the ship. */
const SECTIONS_NAMED = [['FORE SECTION', RINGS[0].z], ['MIDSHIP', RINGS[1].z], ['AFT SECTION', RINGS[2].z]].map(([name, z]) => ({ name, z }));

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
 * hangar `bays` (each an opening's centre, half-sizes and the way it opens), its bays' `doors` (none: its defence is its
 * rings' shield), its `engines` (each nozzle's mouth and radius), its main `guns` (where its broadsides leave from, see
 * sim/capitalfight.js), its `core`, its `rings`, its gun `mounts` (each named, `main` or `pd`, standing at `pos` on the
 * hull with its `up` out of it, its rest `aim` and its `size`: a main battery's housing radius, a point-defence mount's
 * base radius; a main battery's solids are those naming it), its `partMounts` (the mounts of its breakable parts, see
 * meridianParts), its three `sections` (see sim/capitalraid.js), `where` each step's parts are (as the raid says it: once, or one a section),
 * `fireEvery` (seconds between shots by gun role), its colours, and its `partColors`: the paint its parts wear (and its guns' mounts where it
 * carries none), its side's colours apart from its hull's, with the glow of their tips and the rim round them.
 */
export const MERIDIAN = freeze({
  design: 'meridian', side: 'compact', name: 'Meridian carrier', length: LENGTH,
  solids: meridianSolids(),
  bays: BAYS,
  doors: [],
  rings: RINGS,
  engines: ENGINES,
  mounts: MOUNTS,
  partMounts: meridianParts(MOUNTS, BAYS, ENGINES),
  sections: SECTIONS_NAMED,
  where: { shield: 'ON ITS RING, ONE EACH SIDE', control: ['ON TOP OF THE SPINE, AT ITS RING', 'UNDER THE SPINE, AT ITS RING', 'ON TOP OF THE SPINE, AT ITS RING'], bay: 'IN ITS FLANKS' },
  fireEvery: { pdturret: 1.4 },
  // Its broadsides' spots (see sim/capitalfight.js), on its starboard flank (mirrored to port): two on the fore block,
  // two on the aft, clear of the rings and the bays; each shifted 30 along it stays inside the hull.
  guns: [[SPINE.x + 1, 0, -330], [SPINE.x + 1, 0, -295], [SPINE.x + 1, 0, 300], [SPINE.x + 1, 0, 345]],
  core: [0, 0, 0], // its core, exposed when its hull bar is down (see sim/capitalfight.js): the middle ring's hub
  colors: {
    hull: 0xebe5d3, stripe: 0x2d8ae6, engine: 0xa9dcff, bay: 0x1d222c, bayGlow: 0x1a3248, trim: 0xc9c2ad,
    gun: 0x9a968c, panel: 0x5d5a52, window: 0xfff4d8, port: 0xff4636, starboard: 0x3cff78, marker: 0xffe2a0,
  },
  fill: 0.06, // what its shaded side gives off of its own (see render/capital.js filled): a little lighter than the Bastion's
  partColors: { body: 0x1f56a8, accent: 0xd4ecff, dark: 0x16233a, glow: 0x28d2ff, rim: 0x28d2ff }, // azure and ice on its ivory, lit cyan
});

// The Bastion (the Hegemony's): a terraced fortress, as bulky as the Meridian is long. A base keep runs most of its
// length with a keel stepping down under it and two terraces stepping up over it, the top one carrying a citadel; a
// canyon cut across both terraces amidships holds its forge core, glowing; two prongs reach forward from the keep with
// a slot between them; an engine block of four nozzles closes its stern. On each flank two armoured sponsons each hold
// two hangar bays (the Meridian's size), each behind a door (a solid of its own, see sim/capitaldoors.js) and under a
// terrace battery on the sponson's roof. Its main batteries stand on its terraces, prongs and keel; its point-defence
// mounts line the terraces' edges and the keep's belly.
const B_BASE = { half: [130, 40, 315], center: [0, -20, 15] };  // the keep: x ±130, y −60…20, z −300…330
const B_TERRACES = [ // from the top down: each its top, its half-width; the keep is the lowest
  { top: 108, half: 60 },
  { top: 64, half: 100 },
  { top: B_BASE.center[1] + B_BASE.half[1], half: B_BASE.half[0] },
];
const B_CANYON = [55, 70];                 // the forge canyon's half-length through the lower terrace and the upper
const B_SPONSON = { inner: 130, outer: 194, bottom: -60, top: 12 };
const B_BAY_Y = -24;                       // a bay's middle, height
const B_SPONSONS = Object.freeze([-170, 170]); // each sponson's middle along the ship, both flanks
const B_SECTION = [30, BAY.long, 30, BAY.long, 30]; // along a sponson from its fore end: bulkhead, bay, bulkhead, bay, bulkhead
const B_DOOR = 4;                          // a door's thickness, flush with its mouth
const B_NOZZLES = [-78, -26, 26, 78];
const B_BATTERY = ROLE_RADIUS.terracegun[1]; // a terrace battery's base radius, as PD_SIZE
const B_WORKS = 80;                        // past this from amidships is a works' section, short of it the canyon's
const B_COOLANT = { x: 58, y: 42 };        // a coolant line's place on a canyon wall
const B_CORE = [0, 30, 0];                 // the forge core, in the canyon's floor

/** Its main batteries: on the upper terrace, the lower terrace's shoulders, the prongs and the keel, all aimed along the nose. */
const B_MAINS = [
  ['main-fore-1', [0, 108, -220], [0, 1, 0]],
  ['main-fore-2', [0, 108, -120], [0, 1, 0]],
  ['main-aft', [0, 108, 140], [0, 1, 0]],
  ['main-shoulder-port', [-80, 64, -250], [0, 1, 0]],
  ['main-shoulder-starboard', [80, 64, -250], [0, 1, 0]],
  ['main-prong-port', [-85, 10, -370], [0, 1, 0]],
  ['main-prong-starboard', [85, 10, -370], [0, 1, 0]],
  ['main-keel-fore', [0, -110, -150], [0, -1, 0]],
  ['main-keel-aft', [0, -110, 150], [0, -1, 0]],
].map(([name, pos, up]) => ({ name, kind: 'main', pos, up, aim: [0, 0, -1], size: MAIN.radius }));

/** The bays' sponsons along each flank: each bay's middle along the ship. */
function bastionBayZ() {
  const out = [];
  for (const mid of B_SPONSONS) {
    let z = mid - B_SECTION.reduce((a, b) => a + b, 0) / 2;
    B_SECTION.forEach((len, i) => {
      if (i % 2 === 1) out.push(z + len / 2);
      z += len;
    });
  }
  return out;
}

/** Its point-defence mounts, four a section: on the lower terrace's shoulders, the keep's back edge and its belly. */
function bastionPd() {
  const at = [];
  const up = (x, y, z, way = 1) => at.push([[x, y, z], [0, way, 0]]);
  const shoulder = 64, keep = B_TERRACES[2].top, belly = B_BASE.center[1] - B_BASE.half[1];
  for (const [x, z] of [[-80, -180], [80, -180], [-80, 200], [80, 200]]) up(x, shoulder, z);
  for (const [x, z] of [[-105, -200], [105, -200], [-105, 200], [105, 200], [-105, 0], [105, 0]]) up(x, belly, z, -1);
  for (const [x, z] of [[-115, -70], [115, 70]]) up(x, keep, z);
  return at.map(([pos, up], i) => ({ name: `pd-${i + 1}`, kind: 'pd', pos, up, aim: [0, 0, -1], size: PD_SIZE }));
}

const B_BAYS = bastionBayZ().flatMap((z) => [1, -1].map((s) => ({
  center: [s * (B_SPONSON.outer - BAY.deep / 2), B_BAY_Y, z], half: [BAY.deep / 2, BAY.tall / 2, BAY.long / 2], open: [s, 0, 0],
})));

/** Its terrace batteries: one on each sponson's roof, naming the two bays whose doors it guards. */
const B_TERRACE_GUNS = B_SPONSONS.flatMap((z) => [1, -1].map((s) => [z, s])).map(([z, s], i) => ({
  name: `terrace-${i + 1}`, kind: 'terrace', pos: [s * 170, B_SPONSON.top, z], up: [0, 1, 0], aim: [0, 0, -1], size: B_BATTERY,
  doors: B_BAYS.flatMap((b, door) => (b.open[0] === s && Math.sign(b.center[2]) === Math.sign(z) ? [door] : [])),
}));

function bastionSolids() {
  const terrace = (i, from, to) => box('terrace', [0, (B_TERRACES[i].top + B_TERRACES[i + 1].top) / 2, (from + to) / 2], [B_TERRACES[i].half, (B_TERRACES[i].top - B_TERRACES[i + 1].top) / 2, (to - from) / 2]);
  const solids = [
    box('keep', B_BASE.center, B_BASE.half),
    box('keel', [0, -85, 0], [80, 25, 250]),
    terrace(1, -295, -B_CANYON[0]), terrace(1, B_CANYON[0], 315),
    terrace(0, -260, -B_CANYON[1]), terrace(0, B_CANYON[1], 280),
    box('bridge', [0, 133, 230], [30, 25, 40]), // the citadel, on the upper terrace aft
    { type: 'cylinder', part: 'forge', center: [0, 32, 0], radius: 34, half: 12, turn: basis([0, 0, 1], [0, 1, 0]) }, // standing up out of the canyon's floor
    ...[-85, 85].map((x) => box('prong', [x, -25, -375], [45, 35, 75])),
    box('engine', [0, -20, 378], [115, 45, 48]),
    ...B_NOZZLES.map((x) => ({ type: 'cylinder', part: 'nozzle', center: [x, -20, 438], radius: 22, half: 12 })),
  ];
  const { inner, outer, bottom, top } = B_SPONSON, deck = top - (B_BAY_Y + BAY.tall / 2);
  const len = B_SECTION.reduce((a, b) => a + b, 0);
  for (const mid of B_SPONSONS) for (const s of [1, -1]) {
    const back = outer - BAY.deep;
    solids.push(box('sponson', [s * (inner + back) / 2, (top + bottom) / 2, mid], [(back - inner) / 2, (top - bottom) / 2, len / 2])); // its back wall, at the keep's flank
    solids.push(box('deck', [s * (back + outer) / 2, top - deck / 2, mid], [BAY.deep / 2, deck / 2, len / 2]));
    solids.push(box('deck', [s * (back + outer) / 2, bottom + deck / 2, mid], [BAY.deep / 2, deck / 2, len / 2]));
    let z = mid - len / 2;
    B_SECTION.forEach((l, i) => {
      if (i % 2 === 0) solids.push(box('bulkhead', [s * (back + outer) / 2, B_BAY_Y, z + l / 2], [BAY.deep / 2, BAY.tall / 2, l / 2]));
      z += l;
    });
  }
  for (const m of B_MAINS) solids.push(...gunSolids(m));
  return solids;
}

/** Its bays' doors: a slab flush with each mouth, as tall and long as the opening, naming its bay (see sim/capitaldoors.js). */
const B_DOORS = B_BAYS.map((b, door) => ({
  ...box('door', [b.center[0] + b.open[0] * (b.half[0] - B_DOOR / 2), b.center[1], b.center[2]], [B_DOOR / 2, b.half[1], b.half[2]]), door,
}));

/** The Bastion's section (0 fore works, 1 the canyon, 2 aft works) a part at `z` along it is in. */
const bastionSection = (z) => (z < -B_WORKS ? 0 : z > B_WORKS ? 2 : 1);

/**
 * Its fire-control nodes, a section's each (the fore works' on the keep's fore end, between the prongs; the canyon's on
 * the keel's belly; the aft works' on the keep's back), and the two coolant lines inside the canyon, one on each wall,
 * at opposite ends.
 */
const B_NODES = [
  { kind: 'firenode', section: 0, pos: [0, -20, B_BASE.center[2] - B_BASE.half[2]], normal: [0, 0, -1] },
  { kind: 'firenode', section: 1, pos: [0, -110, 0], normal: [0, -1, 0] },
  { kind: 'firenode', section: 2, pos: [-115, B_TERRACES[2].top, 225], normal: [0, 1, 0] },
  { kind: 'coolant', section: 1, pos: [-B_COOLANT.x, B_COOLANT.y, -B_CANYON[0]], normal: [0, 0, 1] },
  { kind: 'coolant', section: 1, pos: [B_COOLANT.x, B_COOLANT.y, B_CANYON[0]], normal: [0, 0, -1] },
];

/**
 * Its parts' mounts: a point-defence turret on each pd mount, a terrace battery on each terrace mount (naming the doors
 * it guards: down, it jams them open), a bay at the back of each hangar bay (naming it; a sponson's two share a deck,
 * and burn together), an engine in each nozzle's mouth, its fire-control nodes and its coolant lines. It has no ring
 * shield; every part but an engine is in one of its three sections.
 */
function bastionParts(mounts, bays, engines) {
  return [
    ...mounts.filter((m) => m.kind === 'pd').map((m) => ({ kind: 'pdturret', mount: m.name, pos: m.pos, normal: m.up, section: bastionSection(m.pos[2]), cone: PD_CONE })),
    ...mounts.filter((m) => m.kind === 'terrace').map((m) => ({ kind: 'terracegun', mount: m.name, pos: m.pos, normal: m.up, doors: m.doors, section: bastionSection(m.pos[2]) })),
    ...bays.map((b, bay) => ({
      kind: 'bay', bay, pos: [b.center[0] - b.open[0] * b.half[0], b.center[1], b.center[2]], normal: b.open,
      section: bastionSection(b.center[2]), twin: `sponson ${b.open[0]} ${Math.sign(b.center[2])}`,
    })),
    ...engines.map((e) => ({ kind: 'engine', pos: e.pos, normal: [0, 0, 1] })),
    ...B_NODES,
  ];
}

const B_ENGINES = B_NOZZLES.map((x) => ({ pos: [x, -20, STERN], radius: 18 }));
const B_MOUNTS = [...B_MAINS, ...bastionPd(), ...B_TERRACE_GUNS];

/**
 * The Bastion: the Meridian's fields (see MERIDIAN), with its bays' `doors` (each a solid naming its bay, see
 * sim/capitaldoors.js) and no `rings`; its `terraces` (each its top and half-width, from the top down, for the look);
 * gun `mounts` of a third kind, `terrace` (a terrace battery, naming the `doors` it guards); the Hegemony's colours, and
 * its forge's.
 */
export const BASTION = freeze({
  design: 'bastion', side: 'hegemony', name: 'Bastion', length: LENGTH,
  solids: bastionSolids(),
  bays: B_BAYS,
  doors: B_DOORS,
  rings: [],
  terraces: B_TERRACES,
  engines: B_ENGINES,
  mounts: B_MOUNTS,
  partMounts: bastionParts(B_MOUNTS, B_BAYS, B_ENGINES),
  sections: [['FORE WORKS', -170], ['THE CANYON', 0], ['AFT WORKS', 170]].map(([name, z]) => ({ name, z })),
  where: { batteries: 'ON ITS SPONSON ROOFS', coolant: 'ON THE CANYON WALLS', control: ['ON THE BOW END', 'UNDER ITS BELLY', 'ON THE SHOULDER OF THE KEEP'], bay: 'IN ITS SPONSONS' },
  fireEvery: { pdturret: 1.1, terracegun: 0.55 },
  // Its broadsides' spots (see sim/capitalfight.js), on the keep's starboard flank (mirrored to port): before the fore
  // sponson, either side of the canyon between the sponsons, and aft of the aft one; each shifted 30 along it stays inside.
  guns: [[B_BASE.half[0] + 1, 0, -265], [B_BASE.half[0] + 1, 0, -40], [B_BASE.half[0] + 1, 0, 40], [B_BASE.half[0] + 1, 0, 295]],
  core: B_CORE, // its forge core, exposed when its hull bar is down (see sim/capitalfight.js): struck from above, down the canyon
  colors: {
    hull: 0x7a818a, stripe: 0xe8a94e, engine: 0xffc860, bay: 0x15171b, bayGlow: 0x3a2a14, trim: 0x4e545c,
    gun: 0x86684a, panel: 0x1c1f24, window: 0xffd89a, port: 0xff4636, starboard: 0x3cff78, marker: 0xffb050,
    forge: 0xff7a26, door: 0x8a6236, edge: 0xa9b0b8,
  },
  fill: 0.18, // its graphite is dark, so a bigger share
  partColors: { body: 0xd8a04c, accent: 0x7a2420, dark: 0x1c1d20, glow: 0xffa21e, rim: 0xffa21e }, // polished bronze and oxblood on its graphite, lit amber
});

/** Every capital ship's plan by its design. */
export const CAPITAL_PLANS = Object.freeze({ meridian: MERIDIAN, bastion: BASTION });
