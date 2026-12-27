// The Crescent's plan, the Bloom's cruiser (docs/mockups/bloom-cruiser/README.md; drawn by gen/warships/crescent.js): its
// solids, a bore left open right through them, and its parts. As gen/cruiserplan.js has the two navies' cruisers: in the
// ship's own frame, forward -Z, up +Y, in the world's units; a part's hull before the sector's scale.
import { Quaternion, Vector3 } from 'three';
import { CRESCENT, DRIFT, UNIT } from './warships/crescent.js';

const X = new Vector3(1, 0, 0), RAD = Math.PI / 180;
/** The curve's radius and its middle along the ship, as it is drawn (the drawing's units). */
const R = 7.2, ZC = -4.6;
/** A box in the drawing's units, laid over `a` degrees about the ship's side. */
const box = (part, center, half, a = 0) => ({ type: 'box', part, center: center.map((v) => v * UNIT), half: half.map((v) => v * UNIT), turn: a ? new Quaternion().setFromAxisAngle(X, -a * RAD) : null });
/** A length of the curve from `from` to `to` degrees round from the stern: `wide` its half width, `back` and `front` how far it stands out and in. */
function arc(from, to, wide, back, front) {
  const a = (from + to) / 2, r = R + (back - front) / 2, long = (Math.abs(to - from) * RAD * (R + back)) / 2;
  return box('curve', [0, Math.sin(a * RAD) * r, ZC + Math.cos(a * RAD) * r], [wide, long, (back + front) / 2], a);
}

/** A spitter fires this far under the plate it stands on (a cosine: some 12 degrees), where the hull leaves it a line. */
const LOW = -0.2;
const HULLS = Object.freeze({ winch: 190, spit: 45, gate: 120, peak: 70, drive: 100 });
/** The sim's role for each kind of part (sim/ai.js ROLE_STATS): its spitters are small guns as its capital's are. */
export const PART_ROLES = Object.freeze({ winch: 'linewinch', spit: 'pdturret', gate: 'sterngate', peak: 'hornpeak', drive: 'sterndrive' });

const parts = CRESCENT.fittings.filter((f) => HULLS[f.kind] || f.name === 'gate').map((f) => {
  const kind = f.name === 'gate' ? 'gate' : f.kind;
  return Object.freeze({ name: f.name, kind, pos: f.at, normal: f.normal, hull: HULLS[kind], vital: kind === 'winch', cone: kind === 'spit' ? LOW : 0 });
});

/** What shuts the bore at the stern, there while the gate is whole: the last of `solids`. */
const PLUG = box('gate', [0, 0, 8.35], [1.0, 1.0, 0.45]);
const SOLIDS = [
  arc(21, 44, 1.45, 1.65, 1.0), arc(44, 66, 1.2, 1.4, 0.9), arc(66, 88, 0.9, 1.0, 0.7), arc(88, 106, 0.45, 0.5, 0.4),
  arc(-21, -42, 1.45, 1.55, 0.95), arc(-42, -62, 1.05, 1.15, 0.8), arc(-62, -84, 0.5, 0.6, 0.45),
  ...[1, -1].flatMap((y) => [box('hull', [0, y * 1.5, 4.0], [1.3, 0.55, 3.9]), box('hull', [0, y * 2.4, 1.9], [1.1, 0.7, 1.2])]),
  ...[1, -1].map((x) => box('hull', [x * 1.5, 0, 4.0], [0.42, 0.95, 3.8])),
  box('cradle', [0, 0, -1.7], [1.35, 1.4, 1.7]),
  ...[1, -1].flatMap((x) => [box('engine', [x * 2.5, 1.95, 5.6], [0.6, 0.6, 2.3]), box('engine', [x * 2.85, -1.75, 2.8], [0.6, 0.6, 5.0])]),
];

/** The gate's four petals as they stand open, in its part's own frame (-Z out of the stern): what a shot at it meets, the raider flying out between them. */
const PETALS = [[1, 0], [0, 1], [-1, 0], [0, -1]].map(([x, y]) => box('petal', [x * 1.75, y * 1.75, 0], [x ? 0.75 : 0.7, y ? 0.75 : 0.7, 0.3]));
/** What a shot at the middle of the open gate meets before anything flies out of it: where a missile homes and your guns converge. */
const MOUTH = box('mouth', [0, 0, 0], [1.05, 1.05, 0.3]);

/**
 * `length`, `solids` with the gate shut and `open` ones with it shot off; `parts`, each `vital` one's loss a quarter of the
 * ship; `hull`, what breaks it if you shoot at nothing else; `breaks`, the roots of its horns, and `drift`, how its three
 * pieces go; `fireEvery`, seconds between a spitter's shots: slower than the Hive-ark's, as two or three bear on you at once; `petals`, its open gate's own solids, and `mouth`, what lies between them.
 */
export const CRESCENT_PLAN = Object.freeze({
  design: 'crescent', side: 'bloom', name: 'Crescent', length: CRESCENT.length, hull: 1700,
  petals: Object.freeze(PETALS), mouth: MOUTH, solids: Object.freeze([...SOLIDS, PLUG]), open: Object.freeze(SOLIDS), parts: Object.freeze(parts),
  breaks: Object.freeze(CRESCENT.fittings.filter((f) => f.kind === 'break').map((f) => f.at)), drift: DRIFT,
  fireEvery: Object.freeze({ pdturret: 3.2 }),
});
