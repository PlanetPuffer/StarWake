// What a navy's capital ship shows of its improvements (docs/superpowers/specs/2026-12-23-capital-tab-design.md, §4 and
// §9): lit landing decks and crane walls at its bays, engines beside and above its own, a lit ward along its back and two
// gantries over it. They are pieces of the ship's own meshes (see capital.js capitalMeshSteps), so they add no draw; and
// nothing solid, as its small guns are: each keeps clear of the way in and out of a bay, which a ship flies through.
// Plain data in the ship's own frame, its nose along -Z; `color` names one of the plan's.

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

/** An engine `radius` round and `half` long each way at `(x, y, z)`: its body, bands and nozzle, its mouth in light, and the flame it burns. */
function drive(x, y, z, radius, half) {
  const mouth = z + half + 9;
  return {
    hull: [tube('hull', [x, y, z], radius, half), ...[-0.55, 0.35].map((k) => tube('panel', [x, y, z + k * half], radius + 1, 1.6)), tube('trim', [x, y, mouth - 6.5], radius + 1.5, 6)],
    lit: [], engines: [{ pos: [x, y, mouth], radius: radius - 4 }],
  };
}
const hullOnly = (...hull) => ({ hull, lit: [] });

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

/** Each design's pieces, by part and level: lists of `{ hull, lit, engines }`. */
const LOOKS = Object.freeze({
  meridian: {
    bays: [atBays(landingDeck, 80, 0, [-179, -91, 91, 179]), atBays(craneWall, 80, 0, [-179, -91, 91, 179])],
    engines: [
      pair((s) => drive(s * 131, 0, 392, 22, 44)),
      pair((s) => [drive(s * 60, 122, 392, 15, 44), hullOnly(box('trim', [s * 60, 90, 392], [6, 24, 32]))]),
    ],
    decks: [
      [-135, 135].flatMap((z) => pair((s) => gallery('meridian', s, 68, 54, z, 100))),
      [gantry('meridian', -120, 52, 49, 92), gantry('meridian', 120, 52, 49, 92)],
    ],
  },
  bastion: {
    bays: [atBays(landingDeck, 194, -24, [-205, -135, 135, 205]), atBays(craneWall, 194, -24, [-205, -135, 135, 205])],
    engines: [
      pair((s) => [drive(s * 140, -20, 392, 19, 44), hullOnly(box('trim', [s * 136, -20, 384], [22, 28, 30]))]),
      pair((s) => [drive(s * 52, 54, 392, 20, 44), hullOnly(box('trim', [s * 52, 30, 388], [8, 8, 34]))]),
    ],
    decks: [
      [[-160, 62], [175, 95]].flatMap(([z, half]) => pair((s) => gallery('bastion', s, 63, 92, z, half))),
      [gantry('bastion', -85, 76, 63, 146), gantry('bastion', 172, 76, 63, 146)],
    ],
  },
});

/**
 * What `levels` (`{ [part]: 1 or 2 }`: capitalstate.js) show on the ship of `design`, each `of` its part: `hull` and `lit`,
 * its solid-looking pieces and its lights (`{ of, color, at, half }`, a box's three half-sizes; with a `radius`, a round
 * one along the ship `half` long each way), and `engines` (`{ of, pos, radius }`, as a plan's).
 */
export function lookOf(design, levels) {
  const out = { hull: [], lit: [], engines: [] };
  for (const [of, looks] of Object.entries(LOOKS[design] ?? {})) {
    for (const piece of looks.slice(0, levels[of] ?? 0).flat(2)) {
      for (const kind of Object.keys(out)) out[kind].push(...(piece[kind] ?? []).map((p) => ({ of, ...p })));
    }
  }
  return out;
}
