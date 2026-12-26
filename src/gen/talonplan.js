// The Meridian carrier, the Compact's capital ship (docs/superpowers/specs/2026-12-24-capital-look-design.md, where its shape
// is called the Talon): a slim keeled hull 900 long with a gallery of four bays down each flank, three shells of armour lapping
// down its back, each wider than the one ahead and each with its fellow underneath, a raked prow, a solid armoured stern with
// three engines sunk in it. Its solids are the very shells and hulls it is drawn through (capitals/talonhull.js): what is seen is
// what is hit, and every gap seen can be flown. Each names the `piece` of the ship it comes away with; a shell is a layer of its
// own on the hull it lies on, for its finisher tears it loose (see sim/finisher.js). It is drawn by render/talonship.js.
import { PD_CONE, basis, box, freeze } from './capitalkit.js';
import { add, mirror } from './capitals/armour.js';
import { baysOf, cyl, gunSolids, mainMount, mount, pointMount, unit, world } from './capitals/fit.js';
import { UNIT, blockRound, flankAt, loftSolids, parted } from './capitals/loft.js';
import { BAYS, EMITTERS, ENGINES, FLANK, GUNS, HOOD, LANE, LEAD, NODES, OVER, PLINTH, POINTS, PROW, RUNS, STERN, UNDER, WELL, coreRing, coreStations, leavesOf, opening, plinthRing, sternRing, sternWall } from './capitals/talonhull.js';

const LENGTH = 900;
const CUTS = [-135, 135]; // where its hull breaks, and where its sections meet
/** What it breaks into: its bow, its middle and its stern, and the three shells over them, each with what stands on it. */
export const PIECES = Object.freeze(['bow', 'middle', 'stern', 'shell1', 'shell2', 'shell3']);
const SHELLS = PIECES.slice(3);
/** The section (0 fore, 1 midship, 2 aft) a part at `z` along it is in: its emitters' shield covers it. */
const sectionOf = (z) => (z < CUTS[0] ? 0 : z < CUTS[1] ? 1 : 2);

/** Which of its PIECES a point of its hull under the shells comes away with. */
export const hullAt = ([, , z]) => PIECES[sectionOf(z)];
/** Which of its PIECES a point of the ship comes away with, whatever is there. */
export function pieceAt([X, Y, Z]) {
  const [x, y, z] = [Math.abs(X) / UNIT, Y / UNIT, Z / UNIT], hull = PIECES[sectionOf(Z)];
  if (y < 3) return hull;
  const on = OVER.map((s) => { // where it stands to each shell: -1 clear of it, 0 of it, 1 over it
    const fore = s.rows[0].O[3], aft = s.rows.at(-1).O[3];
    let e = z, w = fore[0];
    for (let i = 0; i < 5; i++) { w = s.wide(e); e = z + LEAD * (1 - x / w); }
    if (e < fore[2] - 0.6 || e > aft[2] + 0.6 || x > w + 1.8) return -1;
    if (x > w - 1.7) return 0;
    const at = Math.min(aft[2], Math.max(fore[2], e)) - LEAD * (1 - x / w);
    return y < (s.at(at, x, true) ?? 0) - 0.75 ? -1 : y < (s.at(at, x) ?? 0) + 0.4 ? 0 : 1;
  });
  const over = on.indexOf(1);
  let own = on.lastIndexOf(0);
  if (own > 0 && on[own - 1] === 0 && x > OVER[own - 1].rows.at(-1).O[2][0] - 3.4) own--; // at their brows the one ahead lies over the next
  if (own >= 0) return SHELLS[own];
  return over >= 0 ? SHELLS[over] : y > 13 && z > 20 ? 'shell3' : hull; // and the after guns' muzzles, which reach out past the last
}
/** How far the point `[x, y, z]` of `piece` is from where that tears off the ship: a shell, all of it off the hull it lay on. */
export function fromTear(piece, [, y, z]) {
  const [fore, aft] = CUTS;
  switch (piece) {
    case 'bow': return Math.abs(z - fore);
    case 'middle': return Math.min(Math.abs(z - fore), Math.abs(z - aft));
    case 'stern': return Math.abs(z - aft);
    default: return Math.max(0, y - 36);
  }
}

const bays = baysOf(BAYS);
const mains = GUNS.map(mainMount), points = POINTS.map(pointMount), mounts = [...mains, ...points];
const engines = ENGINES.xs.map((x) => ({ pos: world([x, ENGINES.y, ENGINES.mouth]), radius: UNIT * ENGINES.radius }));

/**
 * Its parts' mounts (see sim/bossparts.js and boss.js createMount), the breakable ships the world pins on: a point-defence
 * turret on each pd mount (naming it), a bay at the back of each hangar slot (naming it; the two across a section from each
 * other are twins, which burn together), an engine in each nozzle's mouth, facing aft, two shield emitters a section (naming
 * the section they shield), and a fire-control node a section. Every turret, bay and node is in a section's shield.
 */
const partMounts = [
  ...points.map((m) => ({ kind: 'pdturret', mount: m.name, pos: m.pos, normal: m.up, section: sectionOf(m.pos[2]), cone: PD_CONE })),
  ...bays.map((b, bay) => ({ kind: 'bay', bay, pos: [b.center[0] - b.open[0] * b.half[0], b.center[1], b.center[2]], normal: b.open, section: sectionOf(b.center[2]), twin: `bays ${b.center[2]}` })),
  ...engines.map((e) => ({ kind: 'engine', pos: e.pos, normal: [0, 0, 1] })),
  ...EMITTERS.flatMap((pair, shields) => pair.map(({ at, up }) => ({ kind: 'emitter', shields, pos: world(at), normal: unit(up) }))),
  ...NODES.map(({ at, up }) => ({ kind: 'firenode', section: sectionOf(UNIT * at[2]), pos: world(at), normal: unit(up) })),
];

const PLATE = 2.4; // how thick its plate lies on a face
const proud = (n) => (Math.abs(n[2]) > 0.9 || Math.abs(n[0]) > 1 - 1e-6 ? 0 : PLATE);
const halves = (make) => [make((p) => p), make(mirror)].flat();
/** The plates ([stretch, face] of a shell's) over, aft of, under and fore of its well: opening's sides, in their order. */
const RIMS = [[1, 0], [2, 1], [1, 2], [0, 1]];
/**
 * The solids of shell `i` over the hull: a layer of three plates a flank each stretch of it, down to the hull it lies on, and an emitter's
 * well let into its shoulder. Its shutter is solid as it lies drawn back, in the plate under it, whether it is or not: shut, it is no
 * more than a lid over a hollow, and nothing fights over one.
 */
function shellSolids(s, i) {
  const more = { part: 'shell', piece: SHELLS[i] }, { q, low, n } = opening(s), long = s.rows.at(-1).O[3][2];
  const under = s.rows.map((r) => coreRing(s, long - r.O[3][2])), stack = leavesOf(s).at(-1), lid = stack.open.map((p) => add(p, stack.up, 0.1));
  return halves((flank) => {
    const out = [];
    for (let r = 0; r < s.rows.length - 1; r++) for (let j = 0; j < 3; j++) {
      const face = [[r, j], [r, j + 1], [r + 1, j], [r + 1, j + 1]], floor = r === 1 && j === 1; // …this one is its shoulder's: as low as its well's floor
      const top = face.map(([a, b]) => (floor ? add(s.rows[a].O[b], n, -WELL) : s.rows[a].O[b]));
      const e = RIMS.findIndex(([a, b]) => a === r && b === j), rim = e < 0 ? [] : [q[e], q[(e + 1) % 4], low[e], low[(e + 1) % 4]]; // …and the four beside it reach over to its well, a side of that each
      out.push(blockRound([...top, ...rim, ...(r === 0 && j === 1 ? lid : []), ...face.map(([a, b]) => under[a][b])].map(flank), more, floor ? undefined : proud));
    }
    return out;
  });
}
/** The hull under it: a block a stretch and a flank, down to the gallery's sills. */
const coreSolids = (s, i) => halves((flank) => coreStations(s, i).slice(1).map((d, r) => blockRound([coreRing(s, coreStations(s, i)[r]), coreRing(s, d)].flat().map(flank), { part: 'core' })));
/** A fellow under the hull, whole: its plate and the hull in it up to the gallery's sills. */
const underSolids = (s) => halves((flank) => s.rows.slice(1).map((b, r) => blockRound([s.rows[r], b].flatMap(({ O }) => {
  const w = O[3][0], z = O[3][2], lies = (x) => [x, FLANK.under, z - LEAD * (1 - x / w)];
  return [...O, lies(Math.min(w, FLANK.deck)), lies(0)];
}).map(flank), { part: 'under' }, proud)));

/** The gallery: its spine, the decks over and under its bays, and what stands between them. */
function gallerySolids() {
  const { out, high, over, under, from, to, deck } = FLANK, back = BAYS.mouth - BAYS.deep, half = BAYS.long / 2, W = (part, [x0, x1], [y0, y1], [z0, z1]) => box(part, [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2].map((v) => v * UNIT), [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2].map((v) => v * UNIT));
  const ends = [from, ...BAYS.zs.flatMap((z) => [z - half, z + half]), to], list = [W('spine', [-back, back], [under, over], [from, to]), W('deck', [-deck, deck], [high, over], [from, to]), W('deck', [-deck, deck], [under, -high], [from, to])];
  for (let i = 0; i < ends.length; i += 2) for (const [a, b] of [[back, out], [-out, -back]]) list.push(W('bulkhead', [a, b], [-high, high], [ends[i], ends[i + 1]]));
  return list;
}

/** The stern: its block, the raked walls from it to the shells' edges with their buttresses, its lit gallery and its engines' collars. */
function sternSolids() {
  const all = (points) => [...points, ...points.map(mirror)], out = STERN.slice(1).map((b, i) => blockRound(all([STERN[i], b].flatMap(sternRing)), { part: 'engine' }, proud));
  for (const s of [OVER[2], UNDER[2]]) {
    const { top, low, on } = sternWall(s), y = low[0][1], up = (p, h) => [p[0], p[1] + s.dir * h, p[2]];
    out.push(blockRound(all([...top, ...low, [low[2][0], y, 30], [0, y, 28]]), { part: 'engine' }, (n) => (n[2] > 0.3 ? PLATE : 0)));
    const [a, b] = [on(0, 0.02, 0), on(0, 1, 0)], foot = [0, s.dir * 3.1, 41.3], thick = [on(0, 0.02, 0.95), on(0, 1, 1.25)];
    for (const x of [3.1, -3.1]) {
      const beam = (p, w) => [[x - w, p[1], p[2]], [x + w, p[1], p[2]]];
      out.push(blockRound([...beam(a, 0.65), ...beam(b, 0.85), ...beam(thick[0], 0.65), ...beam(thick[1], 0.85)], { part: 'engine' }));
      out.push(blockRound([...beam(b, 0.85), ...beam(thick[1], 0.85), ...beam(foot, 0.85), ...beam(up(foot, 1.1), 0.85)], { part: 'engine' }));
    }
    if (s.dir > 0) out.push(blockRound([on(-2.4, 0.4, 0), on(2.4, 0.4, 0), on(-2.4, 0.54, 0), on(2.4, 0.54, 0), on(-2.4, 0.4, 1.05), on(2.4, 0.4, 1.05), on(-2.4, 0.54, 1.05), on(2.4, 0.54, 1.05)], { part: 'engine' }));
  }
  for (const { pos: [x, y, z], radius } of engines) out.push(cyl('nozzle', [x, y, z - 24], 1.27 * radius + 1, 24, null, {}));
  for (const x of [31, -31]) out.push(box('engine', [x, -3, 415], [5, 31, 6])); // between their collars
  for (const x of [24, -24]) out.push(box('engine', [x, 90, 340], [4, 7, 5])); // the lamps' brackets on the wall over them
  return out;
}

/** The bridge: its plinth on the after shell, its hood, the glass under that and its mast. */
function bridgeSolids() {
  const all = (points) => [...points, ...points.map(mirror)], own = (part) => ({ part, piece: SHELLS[2] }), rings = PLINTH.map(plinthRing), [G0, G1] = [12.2, 22.8];
  const roof = HOOD.rows, ends = [roof[0], roof.at(-1)].map(({ O }) => [0, 16.5, O[0][2]]);
  return [
    ...[[0, 1], [1, 2], [2, 3, 4]].map((r) => blockRound(all(r.flatMap((i) => rings[i])), own('bridge'), proud)),
    ...halves((flank) => blockRound([...roof.flatMap(({ O }) => O), ...ends].map(flank), own('bridge'))),
    ...halves((flank) => blockRound([[2.2, 18, 20], [2.6, 18, 20], [2.2, 18, 20.6], [2.6, 18, 20.6], [2.45, 20.7, 21.4], [2.75, 20.7, 21.4], [2.45, 20.7, 21.8], [2.75, 20.7, 21.8]].map(flank), own('bridge'))), // its two whips
    { ...box('bridge', [0, 187, 171], [26, 9, 11]), piece: SHELLS[2] }, // its dish
    blockRound([[1.5, 17.5, G0], [1.5, 15.8, 13.2], [2.9, 17.5, 13.7], [3, 15.8, 14.7], [2.9, 17.5, G1], [3, 15.8, G1]].flatMap((p) => [p, mirror(p)]), own('bridge')),
    { ...box('mast', [0, 193.5, 208], [5, 32.5, 13]), ...own('mast') }, // down to the plinth, into the notch of the hood's after edge
  ];
}

const PROW_SECTION = [[0, 1], [0.42, 1], [1, 0.42], [1, -0.4], [0.42, -1], [0, -1]];
const STEM = [[-45, 0.8, 2.8, 3.5], [-44.3, 1.5, 3.3, 3.9], [-42.6, 1.75, 3.4, 4.0]];

function solids() {
  const hull = [
    ...loftSolids(PROW, PROW_SECTION, { proud: 5, part: 'prow', piece: pieceAt }), ...loftSolids(STEM, PROW_SECTION, { proud: 1, part: 'prow', piece: pieceAt }),
    ...gallerySolids(), ...OVER.flatMap(coreSolids), ...UNDER.flatMap(underSolids), ...sternSolids(),
    ...bays.map((b) => box('sill', [b.open[0] * 92, -22.2, b.center[2]], [9.5, 1.5, 18.5])), // the tongue of deck out of each bay
  ];
  const collars = points.map((m) => cyl('collar', m.pos.map((v, i) => v - 3 * m.up[i]), 7, 3, basis(m.aim, m.up), { piece: pieceAt(m.pos) })); // what each small gun stands on, off its plate
  const guns = mains.flatMap((m) => gunSolids(m).map((s) => ({ ...s, piece: pieceAt(m.pos) })));
  return [...parted(hull, CUTS, ([, , z]) => PIECES[sectionOf(z)]), ...OVER.flatMap(shellSolids), ...bridgeSolids(), ...collars, ...guns].map((s) => ({ design: 'meridian', ...s }));
}

const SOLIDS = solids();
/** A place on its starboard flank at `y`, `z` (mirrored to port). */
const flank = (y, z, off = 1) => [flankAt(SOLIDS, y, z) + off, y, z];

/**
 * The Meridian carrier: its `solids` (specs, see sim/solids.js, each with its `part` and its `piece`, a gun's with its
 * `mount`), its hangar `bays` (each an opening's centre, half-sizes and the way it opens), its bays' `doors` (none: its defence
 * is its shield), its `engines` (each nozzle's mouth and radius), its main `guns` (its flank's spots: a broadside leaves from
 * them once no main battery is left to fire it, and lands abreast of them, see sim/broadside.js), its `core`, its gun `mounts`
 * (each named, `main` or `pd`, standing at `pos` on the hull with its `up` out of it, its rest `aim` and its `size`; a main
 * battery's with the `unit` it is drawn to and how deep its `foot` is), its `partMounts` (see above), its three `sections` (see
 * sim/capitalraid.js), `fireEvery` (seconds between shots by gun role), its `shield` (its sleeve's `radii` and `spans` along
 * the ship, a section's each: see render/shield.js); for its finisher its `shells`, bow to stern (each its `piece`, where its
 * `coupling` is and its `edge`, the way the arcs crawl), and the `lane` past them, in the `slot` between the shells' lips and
 * their fellows'; `drawn` (its hull is its own to draw, not its solids'), its colours and its plates' `paints` by the ship
 * kit's names, and its `partColors`: the paint its parts wear, with the glow of their tips and the rim round them.
 */
export const MERIDIAN = freeze({
  design: 'meridian', side: 'compact', name: 'Meridian carrier', length: LENGTH, drawn: true,
  solids: SOLIDS,
  bays,
  doors: [],
  engines,
  mounts,
  partMounts,
  sections: [['FORE SECTION', -270], ['MIDSHIP', 0], ['AFT SECTION', 270]].map(([name, z]) => ({ name, z })),
  fireEvery: { pdturret: 1.8 },
  lift: 75, // how high its main batteries raise their barrels, and they follow a rival up (degrees; see sim/mainguns.js)
  lay: 13, // …and the least they are laid up to fire: over the crown, and over each other's houses where two stand abreast
  shield: { radii: [158, 192, 226], spans: [[-395, -141], [-138, 138], [141, 395]] },
  shells: RUNS.map(({ coupling, edge }, i) => { const m = mount(SHELLS[i], 'coupling', coupling, 0); return { piece: SHELLS[i], coupling: { pos: m.pos, normal: m.up }, edge: edge.map(world) }; }),
  lane: LANE.map(world),
  slot: { x: [81, 235], y: [-60, 55] },
  // Its flank's spots (see sim/broadside.js), on its starboard flank (mirrored to port): two on the prow, two on the stern's block, clear of the bays.
  guns: [flank(0, -345), flank(0, -290), flank(0, 305), flank(0, 345)],
  core: [0, 0, 0],
  coreGlow: [110, 155, 110], // how far its glow reaches: past its back, and out through its open gallery // its core, exposed when its hull bar is down (see sim/capitalfight.js)
  strobes: [[0, 0, -453], [0, 228, 222], [0, -50, 418]],
  colors: {
    hull: 0xf0e9d8, stripe: 0x2a6fc8, engine: 0xa9dcff, bay: 0x1d222c, bayGlow: 0x1a3248, trim: 0xc9c2ad,
    gun: 0x9a968c, panel: 0x5d5a52, window: 0xfff4d8, port: 0xff4636, starboard: 0x3cff78, marker: 0xffe2a0,
  },
  plating: { fine: 1.1, lines: 0.55, wear: 0.35 }, // a kept ship: broad quiet panels, its ivory hardly rubbed or greyed
  paints: { body: 0xf0e9d8, accent: 0x2a6fc8, patch: 0xb3b4b4, dark: 0x3d4654, metal: 0x9aa2aa, mark: 0x2a6fc8, glass: 0x0a1118, soot: 0x07080a, vein: 0xffd9a0, lamp: 0x58c8ff, heat: 0x3aa0ff, fire: 0x9fd8ff },
  fill: 0.3,
  partColors: { body: 0x1f56a8, accent: 0xd4ecff, dark: 0x16233a, glow: 0x28d2ff, rim: 0x28d2ff }, // azure and ice on its ivory, lit cyan
});
