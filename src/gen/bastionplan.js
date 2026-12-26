// The Bastion, the Hegemony's capital ship (docs/superpowers/specs/2026-12-24-capital-look-design.md): an ironclad 900 long,
// its bow in three broad steps, armour rising to a castle with two stacks, a furnace burning in a cleft across its back under
// claws, a deep keel. The same fields as the other capitals' plans (see capitalplan.js MERIDIAN). Its solids are the very
// hulls it is drawn through (capitals/bastionhull.js), each stretch a block of flat faces, its bays cut out of them: what is
// seen is what is hit, and every gap seen can be flown. Each names the `piece` of the ship it comes away with. On each flank
// four hangar bays (the Meridian's size), each behind a door (a solid of its own, see sim/capitaldoors.js), each pair under
// a terrace battery. It is drawn by render/bastionship.js.
import { Vector3 } from 'three';
import { BAY, PD_CONE, basis, box, freeze } from './capitalkit.js';
import { BAYS, CLAWS, COOLANT, ENGINES, FORGE, GUNS, HULL, NODES, POINTS, SECTION, STACKS, TERRACES, casemateKeys } from './capitals/bastionhull.js';
import { baysOf, cyl, gunSolids, mainMount, mount, pointMount, unit, world } from './capitals/fit.js';
import { UNIT, blockOf, flankAt, loftSolids } from './capitals/loft.js';
import { ROLE_RADIUS } from './shipplan.js';

const LENGTH = 900;
const DOOR = 4;          // a door's thickness, flush with its mouth
const WORKS = 80;        // past this from amidships is a works' section, short of it the canyon's

/** What it breaks into, at its joints: its stepped bow, its fore works, its furnace, its after works, and the castle on them. */
export const PIECES = Object.freeze(['bow', 'fore', 'furnace', 'after', 'castle']);
/** Which of them a point of the ship comes away with. */
export const pieceAt = ([, y, z]) => (z > 85 && z < 352 && y > (z < 150 ? 124 : 116) ? 'castle' : z < -220 ? 'bow' : z < -63 ? 'fore' : z < 63 ? 'furnace' : 'after');
/** How far the point `[x, y, z]` of `piece` is from where that tears off the ship. */
export function fromTear(piece, [, y, z]) {
  switch (piece) {
    case 'bow': return Math.abs(z + 220);
    case 'fore': return Math.min(Math.abs(z + 220), Math.abs(z + 63));
    case 'furnace': return Math.min(Math.abs(z + 63), Math.abs(z - 63));
    case 'castle': return Math.abs(y - 118);
    default: return Math.min(Math.abs(z - 63), Math.hypot(Math.max(0, 85 - z, z - 352), Math.max(0, 118 - y))); // the castle stood on the after works
  }
}
/** The section (0 fore works, 1 the canyon, 2 aft works) a part at `z` along it is in. */
const sectionOf = (z) => (z < -WORKS ? 0 : z > WORKS ? 2 : 1);

const bays = baysOf(BAYS);
const mains = GUNS.map(mainMount), points = POINTS.map(pointMount);
/** Its terrace batteries, each naming the two bays whose doors it guards. */
const terraces = TERRACES.map((t, i) => mount(`terrace-${i + 1}`, 'terrace', t, ROLE_RADIUS.terracegun[1], { doors: bays.flatMap((b, door) => (b.open[0] === Math.sign(t.at[0]) && Math.sign(b.center[2]) === Math.sign(t.at[2]) ? [door] : [])) }));
const mounts = [...mains, ...points, ...terraces];
const engines = ENGINES.xs.map((x) => ({ pos: world([x, ENGINES.y, ENGINES.mouth]), radius: UNIT * ENGINES.radius }));
const nodes = [...NODES.map((n) => ({ kind: 'firenode', ...n })), ...COOLANT.map((n) => ({ kind: 'coolant', ...n }))].map(({ kind, at, up }) => ({ kind, section: sectionOf(UNIT * at[2]), pos: world(at), normal: unit(up) }));

/**
 * Its parts' mounts: a point-defence turret on each pd mount, a terrace battery on each terrace mount (naming the doors
 * it guards: down, it jams them open), a bay at the back of each hangar bay (naming it; a pair shares a deck, and burns
 * together), an engine in each nozzle's mouth, its fire-control nodes and its coolant lines. It has no ring shield; every
 * part but an engine is in one of its three sections.
 */
const partMounts = [
  ...points.map((m) => ({ kind: 'pdturret', mount: m.name, pos: m.pos, normal: m.up, section: sectionOf(m.pos[2]), cone: PD_CONE })),
  ...terraces.map((m) => ({ kind: 'terracegun', mount: m.name, pos: m.pos, normal: m.up, doors: m.doors, section: sectionOf(m.pos[2]) })),
  ...bays.map((b, bay) => ({
    kind: 'bay', bay, pos: [b.center[0] - b.open[0] * b.half[0], b.center[1], b.center[2]], normal: b.open,
    section: sectionOf(b.center[2]), twin: `works ${b.open[0]} ${Math.sign(b.center[2])}`,
  })),
  ...engines.map((e) => ({ kind: 'engine', pos: e.pos, normal: [0, 0, 1] })),
  ...nodes,
];

/** The planes that keep a stretch of its hull from `z0` to `z1` out of its bays: the hull inside them, and what is over and under each. */
function roundBays(z0, z1) {
  const mid = (z0 + z1) / 2;
  if (!BAYS.zs.some((z) => Math.abs(UNIT * z - mid) < BAY.long / 2)) return [[]];
  const back = UNIT * BAYS.mouth - BAY.deep, y = UNIT * BAYS.y, half = BAY.tall / 2;
  return [
    [[1, 0, 0, back], [-1, 0, 0, back]],
    ...[1, -1].flatMap((s) => [[[-s, 0, 0, -back], [0, -1, 0, -(y + half)]], [[-s, 0, 0, -back], [0, 1, 0, y - half]]]),
  ];
}

const bayEnds = BAYS.zs.flatMap((z) => [z - BAYS.long / 2, z + BAYS.long / 2]);
const DECK = [4.5, 5, 2.5, 2.5, 2.5]; // the shelves', their rails and lockers on them
/** Each of its hulls as solids: how thick its armour lies on it by its section's faces, and how it is parted. */
const HULLS = [
  ['fore', 'iron', { proud: [3.2, 6.5, 3, 4, 5, 2], cuts: bayEnds, split: roundBays }], ['aft', 'iron', { proud: [3.2, 6.5, 3, 4, 5, 2], cuts: bayEnds, split: roundBays }],
  ['shelfFore', 'shelf', { proud: DECK, both: true }], ['shelfAft', 'shelf', { proud: DECK, both: true }], ['quarter', 'quarter', { proud: [5, 5, 3.5, 3.5, 3.5], both: true }],
  ['cleft', 'block', { proud: 2 }], ['castle', 'castle', { proud: [2, 3.5, 4, 0] }], ['tower', 'castle', { proud: [2, 3, 4, 0] }], ['top', 'castle', { proud: [2, 2, 2, 0] }],
  ['bow', 'step', { proud: [3, 4, 4, 4, 2] }], ['bowMiddle', 'step', { proud: [3, 4, 4, 4, 2] }], ['bowTop', 'step', { proud: [3, 4, 4, 4, 2] }],
  ['chin', 'chin', { proud: [0, 4.5, 4.5, 3] }], ['keel', 'keel', { proud: [0, 3, 4, 1] }],
];

/** A stack as a block: raked, armoured to nearly half its height (`from` to `to` up it), `w` wide and `l` long there. */
function stackBlock(x, from, to, w, l) {
  const { y, z, back } = STACKS, lean = Math.hypot(1, back), o = [x, y, z].map((v) => v * UNIT);
  const faces = [[[1, 0, 0], w], [[-1, 0, 0], w], [[0, -back / lean, 1 / lean], l / lean], [[0, back / lean, -1 / lean], l / lean]].map(([n, d]) => [...n, n[0] * o[0] + n[1] * o[1] + n[2] * o[2] + d]);
  return blockOf([...faces, [0, 1, 0, o[1] + to], [0, -1, 0, -(o[1] + from)]], { part: 'stack' });
}

function solids() {
  const out = HULLS.flatMap(([name, section, how]) => loftSolids(HULL[name], SECTION[section], { ...how, part: name, piece: pieceAt }));
  for (const t of TERRACES.filter(({ at }) => at[0] > 0)) out.push(...loftSolids(casemateKeys(t.at), [[0, 1], [0.8, 1], [1, -0.02], [1.06, -1], [0, -1]], { proud: [0.5, 3, 3, 3], both: true, part: 'casemate', piece: pieceAt }));
  // The claws, a box to each plate of one.
  for (const { z, way: pts } of CLAWS) for (const s of [1, -1]) for (let i = 0; i < pts.length - 1; i++) {
    const [a, b] = [pts[i], pts[i + 1]].map(([x, y]) => [s * x * UNIT, y * UNIT]), l = Math.hypot(b[0] - a[0], b[1] - a[1]), way = [(b[0] - a[0]) / l, (b[1] - a[1]) / l, 0];
    out.push(box('claw', [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z * UNIT], [[8.5, 7, 5][i], l / 2 + 1, [9, 8, 7][i]], basis(way, [0, 0, 1])));
  }
  for (const s of [1, -1]) out.push(box('claw', [s * 104, 30, 0], [9, 6, 64])); // the shaft they turn on
  const { foot, crown, radius } = FORGE, { high, wide } = STACKS;
  out.push(cyl('forge', [0, (UNIT * (foot + crown)) / 2, 0], UNIT * radius, (UNIT * (crown - foot)) / 2, basis([0, 0, 1], [0, 1, 0]), {}));
  for (const x of STACKS.xs) out.push(stackBlock(x, -20, 0.43 * UNIT * high, 1.5 * UNIT * wide, 1.7 * UNIT * wide), stackBlock(x, 0.43 * UNIT * high, UNIT * high, 1.18 * UNIT * wide, 1.33 * UNIT * wide));
  for (const { at: [x, y, z] } of COOLANT) out.push(cyl('coolant', world([x, y - 1.6, z]), 9.4, 16, basis([0, 0, 1], [0, 1, 0]), {}));
  out.push(
    box('engine', [0, -20, 401], [113, 37, 29]), ...ENGINES.xs.map((x) => cyl('nozzle', world([x, ENGINES.y, 44]), 21, 10, null, {})), box('engine', [0, 41, 412], [74, 24, 9]), // …and the furnace's draught over them
    ...bays.map((b) => box('sill', [b.open[0] * 142.5, -52.5, b.center[2]], [7.5, 10, 22])), // what each door's lower half slides into
    box('step', [0, 92, -134], [40, 9, 40]),                                     // what the second battery stands on
    box('keel', [0, -162, 64], [7.5, 6, 150]), box('top', [0, 202, 305], [26, 13, 9]), box('castle', [-26, 145, 340], [9, 9, 9]), // its shoe; its vents and dishes
    box('bridge', [0, 211, 242], [49, 15, 20]), box('director', [0, 232, 254], [38, 12, 9]), box('mast', [0, 266, 284], [4, 42, 8]),
  );
  out.push(...mains.flatMap(gunSolids));
  return out.map((s) => ({ design: 'bastion', piece: pieceAt(s.center), ...s }));
}

const SOLIDS = solids();
/** A place on its starboard flank at `y`, `z` (mirrored to port). */
const flank = (y, z, off = 1) => [flankAt(SOLIDS, y, z) + off, y, z];

/**
 * The Bastion: the Meridian's fields, with its bays' `doors` (each a solid naming its bay, see sim/capitaldoors.js); gun `mounts` of a third kind, `terrace` (a terrace battery, naming the `doors` it guards), its main batteries' with
 * the `unit` they are drawn to and how deep their `foot` is; `drawn` (its hull is its own to draw, not its solids');
 * `strobes` (where its white lights flash); the Hegemony's colours, and its forge's.
 */
export const BASTION = freeze({
  design: 'bastion', side: 'hegemony', name: 'Bastion', length: LENGTH, drawn: true,
  solids: SOLIDS,
  bays,
  doors: bays.map((b, door) => ({ ...box('door', [b.center[0] + b.open[0] * (b.half[0] - DOOR / 2), b.center[1], b.center[2]], [DOOR / 2, b.half[1], b.half[2]]), door })),
  engines,
  mounts,
  partMounts,
  sections: [['FORE WORKS', -170], ['THE CANYON', 0], ['AFT WORKS', 170]].map(([name, z]) => ({ name, z })),
  fireEvery: { pdturret: 2.3, terracegun: 0.55 },
  lift: 75, // how high its main batteries raise their barrels, and they follow a rival up (degrees; see sim/mainguns.js)
  leaves: 30, // one further than this under a battery's deck (degrees) it leaves to those on the other face
  // Its flank's spots (see sim/broadside.js), on its starboard flank (mirrored to port): two on its bow, two on its engine quarters.
  guns: [flank(-20, -330), flank(-20, -262), flank(-20, 296), flank(-20, 342)],
  core: [0, 30, 0], // its forge core, exposed when its hull bar is down (see sim/capitalfight.js): struck from above, down the cleft
  strobes: [[0, 2, -447], [0, 306, 287], [0, 66, 420]],
  colors: {
    hull: 0x8c8c8d, stripe: 0xc4621c, engine: 0xffc860, bay: 0x15171b, bayGlow: 0x3a2a14, trim: 0x63676c,
    gun: 0x7a7d80, panel: 0x2c2f33, window: 0xffd89a, port: 0xff4636, starboard: 0x3cff78, marker: 0xffb050,
    forge: 0xff7a26, door: 0x6c6f73,
  },
  // Its plates' paints, by the ship kit's names: iron, and its orange kept to a few bands.
  paints: { body: 0x8c8c8d, accent: 0xc4621c, patch: 0x63676c, dark: 0x3e4247, metal: 0x8a8a88, mark: 0xcfd3d6, glass: 0x0b0d10, soot: 0x08080a, vein: 0xffc070, lamp: 0xffa21e, heat: 0xff5a10, fire: 0xff7a1c },
  fill: 0.49,
  partColors: { body: 0xd07a2c, accent: 0x7a2420, dark: 0x1c1d20, glow: 0xffa21e, rim: 0xffa21e }, // its orange and oxblood on its iron, lit amber
});
