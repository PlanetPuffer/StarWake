// What a navy's capital ship shows of its improvements (docs/superpowers/specs/2026-12-23-capital-tab-design.md, §4 and
// §9): lit landing decks and crane walls at its bays, armour over its engines and its bays, launchers of decoys on its back,
// racks of flares on its flanks, a lit ward along it and two gantries over it. They are pieces of the ship's own meshes (see capital.js capitalMeshSteps),
// so they add no draw; and nothing solid, as its small guns are: each keeps clear of the way in and out of a bay, which a
// ship flies through. What its defences put out round it is drawn apart (see capitalguards.js).
// Plain data in the ship's own frame, its nose along -Z; `color` names one of the plan's.
import { LAUNCHERS } from '../sim/capitalguard.js';
import { FLARE_RACKS } from '../sim/capitalflares.js';

/** Glass lit from inside, by design: the ward and the gantries' lamps. */
const WARM = Object.freeze({ meridian: 0xa8946a, bastion: 0xa07c48 });

/** The lamps along its landing decks and their walls: lit, with no glare. */
const DECK_LAMP = Object.freeze({ meridian: 0x3f7fae, bastion: 0x8a6430 });

const box = (color, at, half) => ({ color, at, half });
/** `make(1)` and `make(-1)`: a piece to starboard and its like to port. */
const pair = (make) => [make(1), make(-1)].flat();

/** At a bay's mouth `(x, y, z)`, `s` its side: a deck under it, out from the hull, edged with light. */
const landingDeck = (design) => (s, x, y, z) => ({
  hull: [box('trim', [s * (x + 22), y - 25, z], [22, 2.5, 22]), box('panel', [s * (x + 10), y - 33, z], [10, 6, 3])],
  lit: [...[-1, 1].map((end) => box(DECK_LAMP[design], [s * (x + 22), y - 22.2, z + end * 19], [20, 0.4, 0.6])), box(DECK_LAMP[design], [s * (x + 44.2), y - 25, z], [0.5, 0.8, 20])],
});
/** …and a wall across that deck's after end, its crane's arm out over the mouth. */
const craneWall = (design) => (s, x, y, z) => ({
  hull: [box('hull', [s * (x + 21), y - 2, z + 25], [20, 24, 3]), box('trim', [s * (x + 24), y + 25, z + 3], [4, 3, 25]), box('stripe', [s * (x + 24), y + 25, z - 23], [5, 4, 2])],
  lit: [box(DECK_LAMP[design], [s * (x + 21), y + 12, z + 21.8], [16, 0.8, 0.4])],
});
/** The launch rails run this far out of a mouth, a small lamp at each of these along them (they run in turn as you launch: see capitalcrew.js). */
export const RAIL_OUT = 80;
export const RAIL_LAMPS = Object.freeze(Array.from({ length: 7 }, (_, i) => 5 + 12 * i));
/** Those lamps at rest: too dim to glow. */
const RAIL_LAMP = Object.freeze({ meridian: 0x2a5f8a, bastion: 0x74501f });
/** …and two launch rails out along the deck and past it, dark. */
const rails = (design) => (s, x, y, z) => ({
  hull: [-1, 1].map((k) => box('panel', [s * (x + RAIL_OUT / 2), y - 20.6, z + k * 9], [RAIL_OUT / 2, 1.2, 1.6])),
  lit: [-1, 1].flatMap((k) => RAIL_LAMPS.map((out) => box(RAIL_LAMP[design], [s * (x + out), y - 19.25, z + k * 9], [0.8, 0.15, 0.35]))),
});
/** Both for every bay of a flank whose mouths are at `x` and `y`, at each of `zs`. */
const atBays = (make, x, y, zs) => zs.flatMap((z) => pair((s) => make(s, x, y, z)));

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
/** A launcher of decoys on the roof at `(x, y, z)`, `s` its side: a squat box, four tubes out of its outer face, a lamp along its top. */
const launcher = (s, x, y, z) => ({
  hull: [
    box('trim', [s * x, y + 9, z], [11, 9, 9]), box('stripe', [s * x, y + 9, z], [11.4, 2, 9.4]),
    ...[4.5, 13.5].flatMap((up) => [-4.2, 4.2].map((at) => box('gun', [s * (x + 13), y + up, z + at], [3, 2.6, 2.6]))),
  ],
  lit: [box('stripe', [s * x, y + 18.4, z], [7, 0.4, 1])],
});
/** A rack of flares on the flank at `(x, y, z)`, `s` its side: a flat box, two rows of short tubes out of its face. */
const flareRack = (s, x, y, z) => ({
  hull: [box('trim', [s * (x + 3), y, z], [3, 7, 13]), ...[-3.5, 3.5].map((up) => box('gun', [s * (x + 7), y + up, z], [1.6, 2, 10.5]))],
  lit: [box('stripe', [s * (x + 6.2), y, z], [0.3, 0.4, 11])],
});
/** Those of `design`, where the sim throws them from: of decoys, and of flares. */
const launchers = (design) => { const { x, y, zs } = LAUNCHERS[design]; return atBays(launcher, x, y, zs); };
const racks = (design) => { const { x, y, zs } = FLARE_RACKS[design]; return atBays(flareRack, x, y, zs); };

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

/** Each design's pieces, by part and level: lists of `{ hull, lit }`. */
const LOOKS = Object.freeze({
  meridian: {
    bays: [landingDeck, craneWall, rails].map((make) => atBays(make('meridian'), 80, 0, [-179, -91, 91, 179])),
    defences: [[], [], racks('meridian')],
    engines: [[...atBays(bayPlate, 80, 0, [-179, -91, 91, 179]), ...engineArmour(0, 403, [110, 70, 21])], launchers('meridian')],
    decks: [
      [-135, 135].flatMap((z) => pair((s) => gallery('meridian', s, 68, 54, z, 100))),
      [gantry('meridian', -120, 52, 49, 92), gantry('meridian', 120, 52, 49, 92)],
    ],
  },
  bastion: {
    bays: [landingDeck, craneWall, rails].map((make) => atBays(make('bastion'), 194, -24, [-205, -135, 135, 205])),
    defences: [[], [], racks('bastion')],
    engines: [[...atBays(bayPlate, 194, -24, [-205, -135, 135, 205]), ...engineArmour(-20, 378, [115, 45, 44])], launchers('bastion')],
    decks: [
      [[-160, 62], [175, 95]].flatMap(([z, half]) => pair((s) => gallery('bastion', s, 63, 92, z, half))),
      [gantry('bastion', -85, 76, 63, 146), gantry('bastion', 172, 76, 63, 146)],
    ],
  },
});

/**
 * What `levels` (`{ [part]: 1 to 3 }`: capitalstate.js) show on the ship of `design`, each `of` its part: `hull` and `lit`,
 * its solid-looking pieces and its lights (`{ of, color, at, half }`, a box's three half-sizes).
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
