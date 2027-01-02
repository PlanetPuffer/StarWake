// Where everything on the prison barge stands (docs/superpowers/specs/2026-12-29-prison-barge-design.md): her drums, her holding beam, her
// scrap guns, the solids a shot, a ship or her own beam meets, and what she breaks into. In the units she is drawn in, UNIT of the
// world's; forward is -z, up +y. What draws her (barge.js) and what flies and fires her (sim/bargefight.js) both read it here.
import { Euler, Quaternion, Vector3 } from 'three';
import { part } from '../parts.js';

/** Her hull as it is drawn, from her prows to her engines' mouths, in the world's units: her whole size, and shorter than any capital ship. All else of her follows it. */
export const LENGTH = 850;
const DRAWN = 141.4; // …and in the units she is drawn in
export const UNIT = LENGTH / DRAWN;
const SIDES = [-1, 1], DEG = Math.PI / 180;
const world = (p) => p.map((v) => v * UNIT);

/** One of her drums' rockets, its nose toward -z, its middle at the origin: rows as kit.js `drum` has them, [z, half width, paint of the band that follows]. Half as wide as the tube it lies in. */
export const ROCKET = [[-4.5, 0.01, 'primer'], [-4.2, 0.26, 'primer'], [-3.15, 0.63, 'primer'], [-2.25, 0.8, 'mark'], [-1.72, 0.82, 'patch'], [1.95, 0.82, 'accent'], [2.4, 0.82, 'patch'], [3.45, 0.72, 'dark'], [3.45, 0.48, 'soot'], [3.15, 0.01, 'lamp']];
/** How far along its tube its middle lies, and out from the drum's own. */
export const LIES = [-2.7, 4.3];
/** A turret's frame on her roof (`up` 1) or hung under her (-1): its right, up and aft in hers. */
const frameOf = (up) => [[up, 0, 0], [0, up, 0], [0, 0, 1]];
/** Her three rocket drums: where each one's foot stands, and which way up. `high`: its trunnions over its foot; `s`: its size, the one number every part of it follows; `tubes`: how many are bored in it; `rests`: how far along it the head of a rocket in one lies. */
export const DRUM = { s: 0.585, high: 13.8, round: 13.2, pitch: [-20 * DEG, 78 * DEG], rate: [0.5, 0.4], mouth: [0, 4.3, -14.6], tubes: 8, rests: -5.8 };
export const DRUMS = [{ at: [25, 9.6, -26], up: 1 }, { at: [-25, 9.6, -12], up: 1 }, { at: [0, -12.6, 18], up: -1 }].map((d) => ({ ...d, frame: frameOf(d.up), pivot: [d.at[0], d.at[1] + d.up * DRUM.high * DRUM.s, d.at[2]] }));
/**
 * Her holding beam's emitter, on a tower at her stern that lifts it over her own gantries and drums: the tower's foot and head, the
 * trunnions, how low and high it tips and how fast it turns and tips (radians a second), and its mouth, clear of its jaws.
 */
export const CATCH = { foot: [8, 9.6, 57], at: [8, 22, 57], high: 13, round: 7, pitch: [-32 * DEG, 80 * DEG], rate: [0.9, 0.7], mouth: [0, 0, -21.4], frame: frameOf(1), pivot: [8, 35, 57] };
/** Her scrap guns, nine short fat barrels across the head of her yard: each one's mouth, and the three banks they stand in, any of which can be shot off. */
export const BARRELS = [0, 1].flatMap((row) => Array.from({ length: 5 - row }, (_, i) => [(i - (4 - row) / 2) * 6.6, -7.6 + row * 6, -52 + row * 2]));
export const BANKS = [{ at: [-11, -5, -49.6], half: [5.2, 6, 3.6], barrels: [0, 1, 5] }, { at: [0, -4, -49.6], half: [5.6, 7, 3.6], barrels: [2, 6, 7] }, { at: [11, -5, -49.6], half: [5.2, 6, 3.6], barrels: [3, 4, 8] }];
/** Her engines' mouths, and how wide. */
export const BELLS = [-21, -7, 7, 21].map((x) => [x, 0, 74]);
/** How many fuel drums stand in her yard. */
export const FUEL = 72;
/** Her cells' windows along each flank: how many in a deck, the decks, from one to the next, from a deck to that over it, and the middle of the wall's foot, on her right. */
export const CELLS = { across: 28, decks: 2, pitch: 2.93, tall: 6, at: [33.6, -6.4, 3] };
/** Where the ribs across her flanks stand, each `RIB` to either side; and the boards nailed over her left flank, each its middle's height, how far aft, how tall, how long, its paint and tilt. */
export const RIBS = [-41, -19.5, 3, 25.5, 47], RIB = 2.6;
export const BOARDS = [[2, 10, 8, 9, 'accent', 0.1], [-2.6, 17, 7, 8, 'primer', -0.12], [3, 20, 6, 6, 'patch', 0.2]];
/** The windows of flank `s` (1 her right, -1 her left) that look out free, bow first: `deck` 0 or 1, `at` the middle of its glass. */
const windowsOf = (s) => Array.from({ length: CELLS.across * CELLS.decks }, (_, i) => {
  const deck = i % CELLS.decks, [x, y, z] = CELLS.at;
  return { deck, at: [s * (x - 0.1), y + deck * CELLS.tall + 3.1, z + (Math.floor(i / CELLS.decks) - (CELLS.across - 1) / 2) * CELLS.pitch] };
}).filter(({ at: [, y, z] }) => RIBS.every((rib) => Math.abs(z - rib) > RIB + 0.8) && (s > 0 || BOARDS.every(([up, aft, high, long]) => Math.abs(y - up) > high / 2 + 1 || Math.abs(z - aft) > long / 2 + 0.8)));
export const WINDOWS = { 1: windowsOf(1), [-1]: windowsOf(-1) };
/** How far out from her keel a shot from a window is clear of the ribs beside it. */
export const FLANK = 37;
/** The hatch in the face of her stern, at the back of her yard: how wide (half), its sill and its head, how deep it is before her wall, and the way out of it, over the yard's drums and up between her gantries, `out` its last. */
export const HATCH = { wide: 7.4, sill: -3.2, head: 4.6, face: 38.2, back: 43.6, way: [[0, 0.7, 41.8], [0, 0.6, 36], [0, 2.4, 29], [0, 12, 24], [0, 34, 20]] };
/** The rack on her stern her fire drums lie across, on their sides, and roll off aft: where the first lies, from one to the next, how many, and the house they come out of. */
export const RACK = { x: 24, y: 12.6, first: 70.4, apart: 3.1, holds: 6, end: 73.4, house: [46, 52] };
/** Her side chutes, that let fire drums go at one hard by her: under the outer edge of each cell block, and through the floor of her yard; each one's mouth, which way it opens, and the block it hangs on. */
export const CHUTES = [{ at: [38.2, -11.6, 14], way: [1, 0, 0], side: 1 }, { at: [-38.2, -11.6, 14], way: [-1, 0, 0], side: -1 }, { at: [0, -14.6, -24], way: [0, -1, 0], side: 0 }];
const port = (at, way, side, deep) => ({ at, way, side, wide: 0.9, deep });
/** Her ports, short square mouths of plate that throw scrap at whoever stays hard by her (sim/bargeflak.js): each one's mouth, the way it looks, half how wide it is, how deep its throat (her plate is no nearer its mouth), and the block it goes with (0: her stern, which stays). On her roof, on the ribs of her flanks, under her and in the walls of her yard. */
export const PORTS = [
  ...[[1, [-3, 11, 27, 41]], [-1, [-34, 8, 27, 41]]].flatMap(([s, along]) => along.map((z) => port([s * 31, 13, z], [0, 1, 0], s, z === 27 ? 1.6 : 2.8))), // clear of her drums
  ...SIDES.flatMap((s) => [
    port([s * 26, 12.4, -53], [0, 1, 0], s, 2.5), port([s * 30.4, 12, 58], [0, 1, 0], 0, 2.1),
    ...[-19.5, 25.5].map((z) => port([s * 38, 4, z], [s, 0, 0], s, 1.4)),
    ...[-33, -8, 32].map((z) => port([s * 26, -10.8, z], [0, -1, 0], s, z === 32 ? 1.1 : 1.4)), port([s * 22, -11.8, 57], [0, -1, 0], 0, 1.7),
    ...[-8, 2, 28].map((z) => port([s * 13.8, 7, z], [-s, 0, 0], s, 3.1)), // in the walls of her yard, over its drums
  ]),
];

// ---------- her solids ----------

const box = ([x0, x1], [y0, y1], [z0, z1], turn = null) => ({ type: 'box', center: world([(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]), half: world([(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2]), turn });
const both = (s, [a, b]) => (s > 0 ? [a, b] : [-b, -a]);
export const SOLIDS = [
  ...SIDES.flatMap((s) => [
    box(both(s, [15.2, 36.6]), [-9.4, 11.6], [-41, 48.6]), // a cell block, its ribs with it
    box(both(s, [16, 34.8]), [-10.7, 11], [-60, -41]), box(both(s, [21, 32.4]), [-7.4, 8.2], [-67.6, -60]), // its prow
    ...[15, 39].map((z) => box(both(s, [10.6, 18.4]), [9, 20], [z - 1.5, z + 1.5])), // a gantry's legs
  ]),
  ...DRUMS.map(({ at: [x, y, z], up }) => { const r = 8.7 * DRUM.s, under = 1.1 * DRUM.s, over = 2.2 * DRUM.s; return box([x - r, x + r], up > 0 ? [y - under, y + over] : [y - over, y + under], [z - r, z + r]); }), // a drum's ring
  box([-16.8, 16.8], [-12.8, -7.2], [-44, 48]),   // the yard's floor
  box([-16.9, 16.9], [-11.6, 3.2], [-46.4, -33.6]), // what her scrap guns stand in, and the heap and chutes behind
  box([-14, 14], [-8, 5.4], [-33.6, -17]),
  ...[15, 39].map((z) => box([-14, 14], [17.2, 21.8], [z - 1.7, z + 1.7])), // her gantries
  box([-32.6, 32.6], [-10.4, 10.6], [43.4, 68.6]), box([-26.6, 26.6], [-5.6, 5.6], [68.6, 80]), // her stern, her engines
  box([-27.4, -10.4], [8, 15.8], [45.6, 68]), box([-26.8, -9.6], [15.8, 31.8], [46.4, 65.8]), box([-27, -19], [31.8, 45], [56, 62]), // her bridge, its masts
  box([0.4, 15.6], [9, 22], [50, 64]), box([-0.6, 16.6], [21.4, 24], [48.4, 65.6]), // her emitter's tower, and its ring
  ...SIDES.map((s) => box(both(s, [HATCH.wide, HATCH.wide + 2.2]), [-7.2, HATCH.head + 1.8], [HATCH.face, 43.4])), box([-HATCH.wide, HATCH.wide], [HATCH.head, HATCH.head + 1.8], [HATCH.face, 43.4]), box([-HATCH.wide, HATCH.wide], [-7.2, HATCH.sill], [HATCH.face, 43.4]), // the frame of her hatch
  ...CHUTES.map(({ at: [x, y, z], side }) => (side ? box(both(side, [30, 37.8]), [-13.6, -9.4], [z - 3, z + 3]) : box([-3, 3], [-14.2, -12.8], [z - 3, z + 3]))), // her chutes
  box([RACK.x - 2.8, RACK.x + 2.8], [10, 14.2], [RACK.house[1], RACK.end]), box([RACK.x - 3.2, RACK.x + 3.2], [10, 15.6], RACK.house), // her fire drums' rack, and their house
];

/** Whether what stands at `at` (the world's units) goes with the cell block of side `s` when that breaks off her: her gantries' legs stay, and all of her stern. */
export const blockSolid = ([x, , z], s) => x * s > 19 * UNIT && z < 48 * UNIT;
/** The middle of a cell block with its prow, on her right. */
export const LOST_AT = [26, 0, -8];

// ---------- what works or can be shot off her ----------

const burns = (at, out, ...sizes) => { const [r, long, smoke = 0] = world(sizes); return { at: world(at), out, r, long, smoke }; };
/** In the order the sim has a part at each: her drums, her holding beam, her scrap guns' banks; then what only shows where she breaks. */
export const FITTINGS = [
  ...DRUMS.map(({ at, pivot, frame }, i) => ({ name: `drum-${i + 1}`, kind: 'rocketdrum', at: world(pivot), normal: frame[1], frame, size: world([19 * DRUM.s, 19 * DRUM.s]), wound: burns([at[0], at[1] + frame[1][1] * 4.4 * DRUM.s, at[2]], frame[1], 6.3 * DRUM.s, 9.4 * DRUM.s, 41.4 * DRUM.s) })),
  { name: 'emitter', kind: 'catchbeam', at: world(CATCH.pivot), normal: [0, 1, 0], frame: CATCH.frame, size: world([14.3, 17.1]), wound: burns([8, 25, 57], [0, 1, 0], 5.1, 8.6, 37) },
  ...BANKS.map(({ at, barrels }, i) => ({ name: `bank-${i + 1}`, kind: 'scrapbank', at: world(at), normal: [0, 0, -1], size: world([11.4, 12.9]), barrels, wound: burns([at[0], at[1], -46], [0, 0.2, -1], 4.9, 5.7, i === 1 ? 0 : 28.6) })),
  { name: 'hatch', kind: 'hatch', at: world([0, 0.7, HATCH.face]), normal: [0, 0, -1], size: world([14.3, 8.6]), wound: burns([0, 0.7, 40], [0, 0.3, -1], 2.9, 4.3) }, // it opens for her riot line, and is no part to shoot off
  ...SIDES.map((s) => ({ name: `break-${s < 0 ? 'left' : 'right'}`, kind: 'break', at: world([s * 16, 0, 6]), normal: [0, 1, 0], size: world([28.6, 12.9]), wound: burns([s * 16, 4, 6], [0, 1, 0], 8.6, 10, 43) })),
  { name: 'cell-lights', kind: 'lights', at: world([0, 0, 3]), normal: [0, 1, 0], size: world([68, 18]), wound: null, heat: 1 }, // the panes of her cells' windows: no part to shoot, only a dial
];
/** Where her hull itself opens as she is worn down. */
export const SCARS = [['prow', [-26, 3, -56], [-0.8, 0.5, -0.2], 4.9, 5.7, 0], ['flank', [36, 1, 22], [1, 0.1, 0], 5.4, 6.3, 37.1], ['cells', [-36, 2, -20], [-1, 0.1, 0], 5.4, 6.3, 0], ['roof', [24, 11, 34], [0, 1, 0], 4.9, 7.1, 40], ['stern', [30, 6, 58], [0.8, 0.6, 0], 5.7, 7.1, 37.1], ['bridge', [-18, 28, 47], [0, 0.3, -1], 4.9, 7.1, 42.9]].map(([name, ...w]) => ({ name, wound: burns(...w) }));

/** Where she is cut across as she dies, between two cells of her blocks: her bow, her middle and her stern go one after another. */
export const CUTS = [-10, 7].map((cells) => (CELLS.at[2] + cells * CELLS.pitch) * UNIT);
/** What she falls into: her left cell block with its prow, what is between, her right block, each from the bow aft (its middle, the way it goes, when, and the spheres that stand for it: twelve in all, as many hulks as there may be, sim/wreck.js). */
const blockPieces = (s) => [
  { at: [s * 26, 0, -46], out: [s * 1.6, 0.5, -4.5], from: 0.6, spheres: [[s * 26, 0, -46, 11]] },
  { at: [s * 26, 0, -2], out: [s * 3.4, 0.7 * s, -0.5], from: 1.5, spheres: [[s * 26, 0, -14, 10], [s * 26, 0, 10, 10]] },
  { at: [s * 26, 0, 34], out: [s * 2.4, -0.7, 2.2], spheres: [[s * 26, 0, 34, 10]] },
];
const PIECES = [
  ...blockPieces(-1),
  { at: [0, -6, -36], out: [0, -1.3, -5.2], from: 0.6, spheres: [[0, -8, -36, 9]] },
  { at: [0, -4, 0], out: [0, -2.6, -0.4], from: 1.5, spheres: [[0, -9, 0, 9]] },
  { at: [0, 2, 54], out: [0, 0.6, 3.4], spheres: [[0, 0, 56, 14], [-19, 20, 56, 10]] },
  ...blockPieces(1),
];
/** …and which of them a cell block is, the left one's and the right one's: she can lose either and fight on. */
export const BLOCKS = [[0, 1, 2], [6, 7, 8]];
const inGantry = (x, y, z) => y > 10.2 * UNIT && Math.abs(x) < 19 * UNIT && (Math.abs(z - 15 * UNIT) < 3 * UNIT || Math.abs(z - 39 * UNIT) < 3 * UNIT);
export function pieceOf([x, y, z], torn = false) {
  let n = torn || z > 48 * UNIT || Math.abs(x) <= 16 * UNIT || inGantry(x, y, z) ? 3 : x < 0 ? 0 : 6;
  for (const cut of CUTS) if (cut < z) n++;
  return n;
}
/** …and the blasts along her as she does, from her bow to her stern: when, where, how large; the largest across her at each cut, as what is before it goes, and last at her stern (`LAST`). */
const RUNS = [
  [0.1, [30, 6, -60], 3.7], [0.25, [-30, 4, -56], 4], [0.4, [0, -4, -44], 4.9], [0.6, [28, 2, -26], 7.4], [0.6, [-28, 2, -26], 7.4], [0.65, [0, -6, -26], 5.7],
  [0.9, [32, 4, -12], 4], [1.05, [-32, 4, -4], 4], [1.25, [0, -4, 4], 4.9], [1.5, [28, 2, 22], 7.4], [1.5, [-28, 2, 22], 7.4], [1.55, [0, -6, 22], 5.7],
  [1.8, [-24, 10, 40], 4.3], [2, [8, 20, 50], 4.6], [2.2, [-19, 24, 56], 5.1], [2.35, [20, 4, 62], 5.1],
].map(([t, at, r]) => [t, world(at), r * UNIT]);
const LAST = [[-20, 6, 58], [0, 2, 48], [20, 4, 58]].map(world);
/** The ball that holds her, about her middle. */
export const REACHES = 80.9 * UNIT;
/** What the sim hits of each kind of part: a ball about a drum's or the emitter's trunnions; a bank by its box. */
export const RADII = { rocketdrum: 9.4 * DRUM.s * UNIT, catchbeam: CATCH.round * UNIT, scrapbank: 6.9 * UNIT };

/** What she is planned from, for shipplan.js to finish: a mount for each fitting the sim has a part at, in their order. */
export const bargePlan = () => ({
  design: 'barge', reach: REACHES, warship: 1, solids: SOLIDS, guns: [], engines: [],
  mounts: FITTINGS.filter((f) => f.kind in RADII).map((f) => ({ kind: f.kind, variant: 'warship', pos: [...f.at], normal: [...f.normal], size: RADII[f.kind] / REACHES })),
  parts: SOLIDS.map(({ center, half }) => part('hull', 'box', half.map((v) => 2 * v), center)),
  breaks: PIECES.map(({ at, out, from, spheres }) => ({ center: world(at), out, ...(from && { from }), spheres: spheres.map(world) })), falls: { runs: RUNS, at: LAST, large: 8.6 * UNIT },
});
/** …and from when the block of side `s` has broken off: its solids, its pieces and the blasts along it are gone; `shed`, which of her lots they were (barge.js `sheds`). */
export const lostPlan = (plan, s) => {
  const { falls } = plan, stays = ([, at]) => !blockSolid(at, s);
  return { ...plan, solids: plan.solids.filter(({ center }) => !blockSolid(center, s)), breaks: plan.breaks.filter(({ center }) => !blockSolid(center, s)), falls: { ...falls, runs: falls.runs.filter(stays) }, shed: s < 0 ? 0 : 1 };
};
const swivel = (design, radius, unit, { mouth, pitch, rate }) => ({
  design, reach: radius, engines: [], parts: [part('turret', 'chamfer', [1.3 * radius, 1.3 * radius, 1.3 * radius], [0, 0, 0]), part('barrel', 'box', [0.4 * radius, 0.4 * radius, radius], [0, mouth[1] * unit, -radius])],
  guns: [mouth.map((v) => v * unit)], pivots: [{ at: [0, 0, 0], guns: [0], yaw: null, pitch, rate, kick: 0 }],
});
/** A rocket drum, its emitter and a bank of scrap guns as the sim has them. */
export const drumPlan = () => swivel('rocketdrum', RADII.rocketdrum, DRUM.s * UNIT, DRUM);
export const catchPlan = () => swivel('catchbeam', RADII.catchbeam, UNIT, CATCH);
export const bankPlan = () => ({ design: 'scrapbank', reach: RADII.scrapbank, engines: [], guns: [], parts: [part('case', 'box', world([10, 11.4, 7.1]), [0, 0, 0])], boxes: [[0, 0, 0, 5.2 * UNIT, 6.4 * UNIT, 3.6 * UNIT]] });

const _q = new Quaternion(), _e = new Euler();
/** Where the mouth of a swivel of hers is with it turned `yaw` and tipped `pitch`, in her own frame, in the world's units. */
export function mouthAt({ pivot, frame, mouth, s = 1 }, yaw, pitch, out = new Vector3()) {
  out.fromArray(mouth).multiplyScalar(s * UNIT).applyQuaternion(_q.setFromEuler(_e.set(pitch, yaw, 0, 'YXZ')));
  if (frame[1][1] < 0) out.set(-out.x, -out.y, out.z);
  return out.add({ x: pivot[0] * UNIT, y: pivot[1] * UNIT, z: pivot[2] * UNIT });
}
