// What a navy's capital ship shows of its improvements (docs/superpowers/specs/2026-12-23-capital-tab-design.md, §4 and
// §9): lit landing decks and crane walls at its bays, armour over its engines and its bays, launchers of decoys on its back,
// racks of flares on its flanks, a lit ward along it and gantries over it. They are pieces of the ship's own meshes (see capital.js capitalMeshSteps),
// so they add no draw; and nothing solid, as its small guns are: each keeps clear of the way in and out of a bay, which a
// ship flies through. What its defences put out round it is drawn apart (see capitalguards.js). The ship you left when you
// changed sides fights without any of it, so what would be out round it is laid up on its hull, and what its own upgrades
// work with stands by (LAID_UP): you see all you bought, and that none of it is at work.
// Plain data in the ship's own frame, its nose along -Z; `color` names one of the plan's.
import { LAUNCHERS } from '../sim/capitalguard.js';
import { FLARE_RACKS } from '../sim/capitalflares.js';
import { backAt, browAt } from '../gen/capitals/talonhull.js';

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
/** …and a wall across that deck's after end, `tall` over the mouth's middle, its crane's arm out over the mouth at `arm`. */
const craneWall = (design, tall = 22, arm = 25) => (s, x, y, z) => ({
  hull: [box('hull', [s * (x + 21), y + (tall - 26) / 2, z + 25], [20, (tall + 26) / 2, 3]), box('trim', [s * (x + 24), y + arm, z + 3], [4, 0.12 * arm, 25]), box('stripe', [s * (x + 24), y + arm, z - 23], [5, 0.16 * arm, 2])],
  lit: [box(DECK_LAMP[design], [s * (x + 21), y + 12, z + 21.8], [16, 0.8, 0.4])],
});
/** …the Bastion's shorter, for the shelf over its bays: a dark frame with four slabs hung on it, each through to both its faces. */
const slabbedWall = (s, x, y, z) => {
  const { hull: [wall, ...crane], lit } = craneWall('bastion', 20, 20.5)(s, x, y, z), { at: [ax, ay, az], half: [hx, hy, hz] } = wall;
  const slabs = [-1, 1].flatMap((i) => [-1, 1].map((k) => box('hull', [ax + i * hx * 0.49, ay + k * hy * 0.49, az], [hx * 0.45, hy * 0.45, hz + 0.8])));
  return { hull: [{ ...wall, color: 'trim' }, ...slabs, ...crane], lit };
};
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

/** A plate of armour on the upright edge of the shell over a bay, `x` out and `y` up at `z`, `s` its side; and one on the flank of the stern, a lamp along it. */
const browPlate = (s, x, y, z) => ({ hull: [box('trim', [s * (x + 1), y, z], [3, 7.5, 16])], lit: [] });
const sternPlate = (s, x, y, z) => ({ hull: [box('hull', [s * (x + 4), y, z], [4.5, 18, 19])], lit: [box('stripe', [s * (x + 8.7), y, z], [0.4, 0.9, 16])] });
/** …or, where a shelf stands out over the mouth, a slab of it on the shelf's deck, `x` out and `y` up. */
const deckPlate = (s, x, y, z) => ({ hull: [box('trim', [s * x, y + 1, z], [16, 2.5, 19])], lit: [] });
/** Slabs of armour under the quarters its engines are flared out into and on their roofs, `y0` and `y1` high, a lamp along each. */
const quarterArmour = (x, y0, y1, zs) => zs.flatMap((z) => pair((s) => ({
  hull: [box('hull', [s * x, y0 - 3, z], [17, 4, 17]), box('hull', [s * (x - 13), y1 + 1.5, z], [8, 2.5, 17])],
  lit: [box('stripe', [s * (x + 17.3), y0 - 3, z], [0.4, 0.9, 15])],
})));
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
const launchers = (design) => { const { x, ys, zs } = LAUNCHERS[design]; return zs.flatMap((z, i) => pair((s) => launcher(s, x, ys[i], z))); };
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

/** A gantry over the deck of a shelf at `z`, its legs `x0` and `x1` out: its load, and lamps under its beam. */
const deckGantry = (design, z, x0, x1, foot, top) => pair((s) => ({
  hull: [
    box('trim', [s * (x0 + x1) / 2, top, z], [(x1 - x0) / 2 + 4, 3, 5]), ...[x0, x1].map((x) => box('trim', [s * x, (foot + top) / 2, z], [3, (top - foot) / 2, 4])),
    box('gun', [s * (x0 + 16), top - 5, z], [1, 4, 1]), box('stripe', [s * (x0 + 16), top - 13, z], [5, 5, 4]),
  ],
  lit: [box(WARM[design], [s * (x0 + x1) / 2, top - 3.3, z], [(x1 - x0) / 2 - 5, 0.5, 1.2])],
}));

/** Each design's pieces, by part and level: lists of `{ hull, lit }`. */
const LOOKS = Object.freeze({
  meridian: {
    bays: [landingDeck('meridian'), craneWall('meridian', 21.2, 24), rails('meridian')].map((make) => atBays(make, 81, -1.4, [-184, -91, 91, 179])),
    defences: [[], [], racks('meridian')],
    engines: [[...[-184, -91, 91, 179].flatMap((z) => pair((s) => browPlate(s, browAt(z)[0], 44.5, z))), ...[312, 356].flatMap((z) => pair((s) => sternPlate(s, 146, -4, z)))], launchers('meridian')],
    decks: [
      [[-222, 62], [-76, 46], [46, 66], [205, 60]].flatMap(([z, x]) => pair((s) => gallery('meridian', s, x, backAt(x, z) + 3, z, 24))),
      [-76, 108].map((z) => gantry('meridian', z, 48, backAt(48, z) - 4, backAt(0, z) + 34)),
    ],
  },
  bastion: { // round its shelves: decks and crane walls under them, armour and gantries on them
    bays: [landingDeck('bastion'), slabbedWall, rails('bastion')].map((make) => atBays(make, 147, -24, [-196, -124, 128, 200])),
    defences: [[], [], racks('bastion')],
    engines: [[...atBays(deckPlate, 168, 26, [-196, -124, 128, 200]), ...quarterArmour(152, -56, 20, [306, 352])], launchers('bastion')],
    decks: [
      [...pair((s) => gallery('bastion', s, 61, 85, -200, 36)), ...pair((s) => gallery('bastion', s, 58, 85, -86, 18)), ...pair((s) => gallery('bastion', s, 82, 88, 190, 60))],
      [...deckGantry('bastion', -222, 142, 180, 24, 62), ...deckGantry('bastion', 228, 142, 180, 25, 63)],
    ],
  },
});

/** A shield plate folded flat against the flank amidships, `x` out, `s` its side and `h` half its height, between the ways of its bays: six slabs in a frame, a band across, its clamps. */
const shutPlate = (s, x, y, z, h) => ({
  hull: [
    box('trim', [s * x, y, z], [3, h, 62]),
    ...[-1, 0, 1].flatMap((i) => [-1, 1].map((k) => box('hull', [s * (x + 3.6), y + k * h * 0.51, z + i * 40.5], [1.8, h * 0.4, 18.5]))),
    box('stripe', [s * (x + 3.8), y, z], [1.4, 0.07 * h, 60]),
    ...[-1, 1].flatMap((i) => [-1, 1].map((k) => box('gun', [s * (x - 2), y + k * (h - 3), z + i * 46], [9, 5, 5]))),
  ],
  lit: [],
});
/** A gun platform let down on its deck at `(x, y, z)`: its deck, its rim, its guns laid fore and aft. */
const downPlatform = (x, y, z) => ({
  hull: [
    box('hull', [x, y, z], [24, 5, 24]), box('trim', [x, y - 8, z], [15, 5, 15]), box('stripe', [x, y + 0.5, z], [24.6, 1.4, 24.6]), box('trim', [x, y + 8, z], [9, 4, 10]),
    ...[-4, 4].map((o) => box('gun', [x + o, y + 9, z - 18], [1.5, 1.5, 12])),
  ],
  lit: [],
});
/** Its tug on a cradle at `(x, y, z)`: a hull, its cab's glass dark, two claws folded. */
const cradledTug = (x, y, z) => ({
  hull: [box('trim', [x, y + 1.5, z], [9, 1.5, 13]), box('stripe', [x, y + 7, z + 2], [6, 4, 9]), box('hull', [x, y + 8, z - 6], [4, 3.4, 4]), ...[-5, 5].map((o) => box('gun', [x + o, y + 6, z - 11], [1, 1, 5]))],
  lit: [],
});
/** Its three menders on a rail at `(x, y, z)`. */
const racked = (x, y, z) => ({
  hull: [box('trim', [x, y + 1, z], [4, 1, 17]), ...[-11, 0, 11].flatMap((o) => [box('hull', [x, y + 5, z + o], [3.4, 2.4, 3.4]), box('stripe', [x, y + 7.8, z + o], [1.6, 0.6, 3.6])])],
  lit: [],
});
/** A projector of Shelter's at `(x, y, z)`: a drum on a foot, its face dark. */
const projector = (x, y, z) => ({ hull: [box('trim', [x, y + 4, z], [6, 5, 6]), box('hull', [x, y + 15, z], [10, 6.5, 10]), box('stripe', [x, y + 22, z], [7, 0.8, 7]), box('gun', [x, y + 23.5, z], [4.5, 1, 4.5])], lit: [] });
/** The winch Pull-back hauls you in by, at `(x, y, z)`: a drum between two cheeks. */
const winch = (x, y, z) => ({ hull: [box('trim', [x, y + 2, z], [9, 3, 13]), ...[-11, 11].map((o) => box('hull', [x, y + 10, z + o], [7, 8, 1.8])), box('gun', [x, y + 11, z], [5, 5, 9]), box('stripe', [x, y + 11, z], [5.4, 5.4, 1.4])], lit: [] });
/** The Foundry's shop at `(x, y, z)`: a shed with a stack, its door still warm, what it made in crates beside it. */
const foundry = (x, y, z) => ({
  hull: [box('hull', [x, y + 9, z], [16, 9, 15]), box('trim', [x, y + 19, z], [17, 1.5, 16]), box('gun', [x + 8, y + 27, z - 6], [3, 8, 3]), ...[[-9, 24], [3, 24], [-3, 33]].map(([dx, dz]) => box('stripe', [x + dx, y + 4, z + dz], [4.5, 4, 3.6]))],
  lit: [box(DECK_LAMP.bastion, [x, y + 6, z + 15.4], [7, 4, 0.4])],
});
/** Axe plates for your ship's hull in a rack at `(x, y, z)`: six stood on edge. */
const plateRack = (x, y, z) => ({ hull: [box('trim', [x, y + 2, z], [20, 2, 11]), ...Array.from({ length: 6 }, (_, i) => box(i % 2 ? 'hull' : 'stripe', [x - 15 + 6 * i, y + 13, z], [1.2, 10, 9]))], lit: [] });

/** What each design's ship has laid up on it: by part, what its levels would put out round it, null for one that shows as it is; by upgrade, what only its side's has. */
const LAID_UP = Object.freeze({
  meridian: {
    defences: [pair((s) => shutPlate(s, 92, -2, 0, 25)), [downPlatform(0, 56, -388), downPlatform(0, 67, -326)]],
    engines: [null, null, [racked(-46, 107, -20)]],
    decks: [null, null, [cradledTug(46, 107, -20)]],
    shelter: pair((s) => projector(s * 110, 90, 196)),
    pullback: pair((s) => winch(s * 88, 57, -186)),
  },
  bastion: {
    defences: [pair((s) => shutPlate(s, 139, -2, 2, 38)), pair((s) => downPlatform(s * 44, 38, -396))],
    engines: [null, null, [racked(-168, 27, 164)]],
    decks: [null, null, [cradledTug(168, 27, 164)]],
    foundry: [foundry(62, 22, -14)],
    armour: [plateRack(-62, 22, -20), plateRack(-62, 22, 14)],
  },
});

/**
 * What `levels` (`{ [part]: 1 to 3 }`: capitalstate.js) show on the ship of `design`, each `of` its part: `hull` and `lit`,
 * its solid-looking pieces and its lights (`{ of, color, at, half, on }`, a box's three half-sizes, and where what it is fitted to
 * stands: its first box's middle, by which all of it comes away with one piece of a ship that breaks up). `laidUp`: and what
 * else was bought for it, its `own` upgrades among it, laid up on it.
 */
export function lookOf(design, levels, { laidUp = false, own = [] } = {}) {
  const out = { hull: [], lit: [] };
  const show = (of, pieces) => {
    for (const piece of pieces) for (const kind of Object.keys(out)) out[kind].push(...piece[kind].map((p) => ({ of, ...p, on: piece.hull[0].at })));
  };
  for (const [of, looks] of Object.entries(LOOKS[design] ?? {})) show(of, looks.slice(0, levels[of] ?? 0).flat(2));
  if (laidUp) for (const [of, things] of Object.entries(LAID_UP[design] ?? {})) show(of, own.includes(of) ? things : things.slice(0, levels[of] ?? 0).filter(Boolean).flat());
  return out;
}
