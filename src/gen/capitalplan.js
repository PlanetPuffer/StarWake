// The capital ships' plans (see docs/superpowers/specs/2026-11-26-capital-ships-design.md): each a fixed layout of
// simple solids (see sim/solids.js) in the ship's own frame (its nose along -Z, its top +Y), the same solids it is
// drawn from and collides as, so what you see is what you hit, and every gap you see you can fly through.
//
// The Meridian carrier (the Compact's): a long box spine through three rings, a round prow, hangar slots cut into
// both flanks of the spine between the rings, an engine block of three nozzles at the stern and a bridge on its back.
// Each solid names its `part`, for the look.
import { Quaternion, Vector3 } from 'three';

const Z = new Vector3(0, 0, 1);

const LENGTH = 550;
const NOSE = -LENGTH / 2;
const STERN = LENGTH / 2;
const SPINE = { x: 40, y: 25 };         // the spine's half-width and half-height
const CORE = 8;                         // the spine's core between its flanks' bays: half-width
const DECK = 7;                         // a bay's floor and ceiling plates: thickness
const RINGS = Object.freeze([-150, 0, 150].map((z) => Object.freeze({ z, inner: 90, outer: 108, half: 9 })));
const SPOKE = { from: 35, to: 92, half: 5 };  // a ring's four spokes, diagonal from the spine's corners
const BAY_LENGTH = 40;
/** Along each bay section, from its fore end: bulkhead, bay, bulkhead, bay, bulkhead. */
const SECTION = [15, BAY_LENGTH, 20, BAY_LENGTH, 15];
const SECTIONS = Object.freeze([[-140, -10], [10, 140]]);

const box = (part, center, half, turn = null) => ({ type: 'box', part, center, half, turn });

function meridianSolids() {
  const solids = [
    { type: 'cylinder', part: 'prow', center: [0, 0, NOSE + 30], radius: 30, half: 30 },
    box('spine', [0, 0, -190], [SPINE.x, SPINE.y, 30]),   // fore block
    box('spine', [0, 0, 195], [SPINE.x, SPINE.y, 35]),    // aft block
    box('core', [0, 0, 0], [CORE, SPINE.y, 160]),          // the core through the bay sections
    box('engine', [0, 0, 246], [50, 32, 16]),             // the engine block
    box('bridge', [0, 40, 190], [12, 15, 20]),
  ];
  for (const x of [-30, 0, 30]) solids.push({ type: 'cylinder', part: 'nozzle', center: [x, 0, 268.5], radius: 13, half: 6.5 });
  for (const r of RINGS) {
    solids.push(box('spine', [0, 0, r.z], [SPINE.x, SPINE.y, r.half + 1])); // the hub under each ring
    solids.push({ type: 'ring', part: 'ring', center: [0, 0, r.z], inner: r.inner, outer: r.outer, half: r.half });
    for (let k = 0; k < 4; k++) {
      const a = Math.PI / 4 + (k * Math.PI) / 2, mid = (SPOKE.from + SPOKE.to) / 2;
      solids.push(box('spoke', [Math.cos(a) * mid, Math.sin(a) * mid, r.z], [(SPOKE.to - SPOKE.from) / 2, SPOKE.half, SPOKE.half + 1], new Quaternion().setFromAxisAngle(Z, a)));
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
  return solids;
}

function meridianBays() {
  const bays = [];
  const depth = (SPINE.x - CORE) / 2, height = SPINE.y - DECK;
  for (const [from] of SECTIONS) {
    let z = from;
    SECTION.forEach((len, i) => {
      if (i % 2 === 1) for (const side of [1, -1]) bays.push({ center: [side * (CORE + depth), 0, z + len / 2], half: [depth, height, len / 2], open: [side, 0, 0] });
      z += len;
    });
  }
  return bays;
}

const freeze = (o) => {
  if (o && typeof o === 'object' && !(o instanceof Quaternion)) {
    Object.values(o).forEach(freeze);
    Object.freeze(o);
  }
  return o;
};

/**
 * The Meridian carrier: its `solids` (specs, see sim/solids.js, each with its `part`), its hangar `bays` (each an
 * opening's centre, half-sizes and the way it opens), its `engines` (each nozzle's mouth and radius), its main `guns`,
 * its `rings` and its colours.
 */
export const MERIDIAN = freeze({
  design: 'meridian', side: 'compact', name: 'Meridian carrier', length: LENGTH,
  solids: meridianSolids(),
  bays: meridianBays(),
  rings: RINGS,
  engines: [-30, 0, 30].map((x) => ({ pos: [x, 0, STERN], radius: 10 })),
  // Its main guns (see sim/capitalfight.js), on its starboard flank (mirrored to port): two on the fore block, two
  // on the aft, clear of the rings and the bays.
  guns: [[SPINE.x + 1, 0, -205], [SPINE.x + 1, 0, -175], [SPINE.x + 1, 0, 180], [SPINE.x + 1, 0, 215]],
  core: [0, 0, 0], // its core, exposed when its hull bar is down (see sim/capitalfight.js): the middle ring's hub
  colors: { hull: 0xebe5d3, stripe: 0x2d8ae6, engine: 0xa9dcff, bay: 0x1d222c, bayGlow: 0x1a3248, trim: 0xc9c2ad },
});

/** Every capital ship's plan by its design. */
export const CAPITAL_PLANS = Object.freeze({ meridian: MERIDIAN });

/**
 * A capital's colours when another side flies it (there is one design so far, so a fleet battle's second capital is
 * a Meridian carrier in its side's paint): the Hegemony's graphite hull and trim, polished bronze stripes and amber
 * engines (as its raiders', see sidepaints.js).
 */
export const CAPITAL_PAINTS = freeze({
  hegemony: { hull: 0x4a5058, stripe: 0xc8964a, engine: 0xffc860, bay: 0x15171b, bayGlow: 0x3a2a14, trim: 0x2c3036 },
});

/** The colours `plan` is painted in for `side`: its own for its own side (or a side with no paint here), else that side's. */
export const capitalPaint = (plan, side) => (side === plan.side ? plan.colors : CAPITAL_PAINTS[side] ?? plan.colors);
