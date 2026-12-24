// What a navy's capital ship shows of its improvements (docs/superpowers/specs/2026-12-23-capital-tab-design.md, §4 and
// §9): lit landing decks and crane walls at its bays, racks of spare plates and a barrel more on every main gun, armour over
// its engines and its bays, a lit ward along its back and two gantries over it. They are pieces of the ship's own meshes
// (see capital.js capitalMeshSteps), so they add no draw; and nothing solid, as its small guns are: each keeps clear of the
// way in and out of a bay, which a ship flies through.
// Plain data in the ship's own frame, its nose along -Z; `color` names one of the plan's.
import { CAPITAL_PLANS } from '../gen/capitalplan.js';

/** Glass lit from inside, by design: the ward and the gantries' lamps. */
const WARM = Object.freeze({ meridian: 0xa8946a, bastion: 0xa07c48 });

const box = (color, at, half) => ({ color, at, half });
const tube = (color, at, radius, half) => ({ color, at, radius, half });
/** `make(1)` and `make(-1)`: a piece to starboard and its like to port. */
const pair = (make) => [make(1), make(-1)].flat();

/** At a bay's mouth `(x, y, z)`, `s` its side: a deck under it, out from the hull, edged with light. */
const landingDeck = (s, x, y, z) => ({
  hull: [box('trim', [s * (x + 22), y - 25, z], [22, 2.5, 22]), box('panel', [s * (x + 10), y - 33, z], [10, 6, 3])],
  lit: [...[-1, 1].map((end) => box('stripe', [s * (x + 22), y - 22, z + end * 19], [20, 0.6, 1])), box('stripe', [s * (x + 44.2), y - 25, z], [0.5, 1.5, 20])],
});
/** …and a wall across that deck's after end, its crane's arm out over the mouth. */
const craneWall = (s, x, y, z) => ({
  hull: [box('hull', [s * (x + 21), y - 2, z + 25], [20, 24, 3]), box('trim', [s * (x + 24), y + 25, z + 3], [4, 3, 25]), box('stripe', [s * (x + 24), y + 25, z - 23], [5, 4, 2])],
  lit: [box('stripe', [s * (x + 21), y + 12, z + 21.8], [16, 1.2, 0.4])],
});
/** Both for every bay of a flank whose mouths are at `x` and `y`, at each of `zs`. */
const atBays = (make, x, y, zs) => zs.flatMap((z) => pair((s) => make(s, x, y, z)));

/** A rack of spare plates on a roof at `(x, y, z)`: four on edge side by side, `gap` apart, a lamp along each foot. */
const plateRack = (x, y, z, gap) => ({
  hull: [box('trim', [x, y + 2, z], [2 * gap, 2, 30]), ...[-1.5, -0.5, 0.5, 1.5].map((k, i) => box(i % 3 ? 'stripe' : 'hull', [x + k * gap, y + 16, z], [0.28 * gap, 12, 27]))],
  lit: [-1, 1].map((s) => box('stripe', [x + s * (2 * gap + 0.2), y + 2, z], [0.4, 0.7, 24])),
});
/** A fourth barrel over the three of main gun `i` of a ship, at its mount `m`, heavier than they are, in a mantlet of its own: turned with them (`gun`). */
function overBarrel({ pos: [x, y, z], up: [, s] }, i) {
  const hull = [box('trim', [x, y + s * 19, z - 12], [8, 6, 8]), tube('gun', [x, y + s * 18, z - 42], 4.6, 24), box('stripe', [x, y + s * 18, z - 65], [6, 6, 4])];
  return { hull: hull.map((piece) => ({ ...piece, gun: i })), lit: [] };
}
/** A plate of armour over a bay's mouth `(x, y, z)`, `s` its side. */
const bayPlate = (s, x, y, z) => ({ hull: [box('trim', [s * (x + 2.5), y + 28, z], [2.5, 7, 23])], lit: [] });
/** Slabs of armour on the flanks, back and belly of an engine block `[hx, hy, hz]` round `(y, z)`, a lamp along each flank's. */
const engineArmour = (y, z, [hx, hy, hz]) => pair((s) => ({
  hull: [
    ...[-1, 1].map((k) => box('hull', [s * (hx + 5), y + k * 0.48 * hy, z], [4.5, 0.44 * hy, hz])),
    ...[-1, 1].map((k) => box('hull', [s * 0.33 * hx, y + k * (hy + 4), z], [0.17 * hx, 4, hz])),
  ],
  lit: [box('stripe', [s * (hx + 9.7), y, z], [0.4, 0.9, hz - 3])],
}));
/** A hood of armour round its nozzles, open aft: `x` and `y` its half-sizes, about height `at`, a lamp along each side. */
const nozzleHood = (at, x, y) => [
  { hull: [-1, 1].flatMap((k) => [box('hull', [0, at + k * y, 437], [x, 5, 12]), box('stripe', [0, at + k * (y + 5.2), 443], [x - 4, 0.4, 2.5])]), lit: [] },
  ...pair((s) => ({ hull: [box('trim', [s * x, at, 437], [5, y + 8, 12])], lit: [box('stripe', [s * (x + 5.2), at, 443], [0.4, y, 1.2])] })),
];

/** A gallery's panes, one from the next. */
const PANE = 12;
/** A gallery `half` long each way on the hull at `(x, y, z)`, lit panes all along its outer side. */
function gallery(design, s, x, y, z, half) {
  const n = Math.floor((2 * half - 6) / PANE);
  return { hull: [box('trim', [s * x, y, z], [7, 4.5, half])], lit: Array.from({ length: n }, (_, i) => box(WARM[design], [s * (x + 7.2), y + 0.5, z + (i - (n - 1) / 2) * PANE], [0.5, 2, 0.38 * PANE])) };
}
/** A gantry astride the hull at `z`, from `foot` up to `top`, its legs at `x`: its load, and lamps under its beam. */
const gantry = (design, z, x, foot, top) => ({
  hull: [
    box('trim', [0, top, z], [x + 6, 4, 7]), ...pair((s) => box('trim', [s * x, (foot + top) / 2, z], [4, (top - foot) / 2, 6])),
    box('gun', [18, top - 7, z], [1, 5, 1]), box('stripe', [18, top - 18, z], [7, 7, 6]),
  ],
  lit: [box(WARM[design], [0, top - 4.3, z], [x - 6, 0.5, 1.5])],
});

/** One of `make`'s for every main gun of `design`. */
const atGuns = (make, design) => CAPITAL_PLANS[design].mounts.filter((m) => m.kind === 'main').map(make);

/** Each design's pieces, by part and level: lists of `{ hull, lit }`. */
const LOOKS = Object.freeze({
  meridian: {
    bays: [atBays(landingDeck, 80, 0, [-179, -91, 91, 179]), atBays(craneWall, 80, 0, [-179, -91, 91, 179])],
    defences: [[-180, -60, 60, 180].map((z) => plateRack(0, 50, z, 15)), atGuns(overBarrel, 'meridian')],
    engines: [[...atBays(bayPlate, 80, 0, [-179, -91, 91, 179]), ...engineArmour(0, 403, [110, 70, 21])], nozzleHood(0, 94, 35)],
    decks: [
      [-135, 135].flatMap((z) => pair((s) => gallery('meridian', s, 68, 54, z, 100))),
      [gantry('meridian', -120, 52, 49, 92), gantry('meridian', 120, 52, 49, 92)],
    ],
  },
  bastion: {
    bays: [atBays(landingDeck, 194, -24, [-205, -135, 135, 205]), atBays(craneWall, 194, -24, [-205, -135, 135, 205])],
    defences: [[-180, 135].flatMap((z) => pair((s) => plateRack(s * 115, 20, z, 6.5))), atGuns(overBarrel, 'bastion')],
    engines: [[...atBays(bayPlate, 194, -24, [-205, -135, 135, 205]), ...engineArmour(-20, 378, [115, 45, 44])], nozzleHood(-20, 107, 31)],
    decks: [
      [[-160, 62], [175, 95]].flatMap(([z, half]) => pair((s) => gallery('bastion', s, 63, 92, z, half))),
      [gantry('bastion', -85, 76, 63, 146), gantry('bastion', 172, 76, 63, 146)],
    ],
  },
});

/**
 * What `levels` (`{ [part]: 1 or 2 }`: capitalstate.js) show on the ship of `design`, each `of` its part: `hull` and `lit`,
 * its solid-looking pieces and its lights (`{ of, color, at, half }`, a box's three half-sizes; with a `radius`, a round
 * one along the ship `half` long each way; with a `gun`, one of the barrels of that main gun of the plan's, by its place
 * among them).
 */
export function lookOf(design, levels) {
  const out = { hull: [], lit: [] };
  for (const [of, looks] of Object.entries(LOOKS[design] ?? {})) {
    for (const piece of looks.slice(0, levels[of] ?? 0).flat(2)) {
      for (const kind of Object.keys(out)) out[kind].push(...piece[kind].map((p) => ({ of, ...p })));
    }
  }
  return out;
}
