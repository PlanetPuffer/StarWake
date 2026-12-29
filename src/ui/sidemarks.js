// The side marks (see the radar sides design, docs/superpowers/specs/2026-11-26-radar-sides-design.md): whose a ship
// is, on the radar's blips, the HUD's target bracket and scan rings, the edge arrows and the radar's legend. Your side
// is always the ally blue, whichever side you fly for; each other side has its own colour and its own radar shape, so
// a colour-blind player can tell them apart too. A ship's lights keep its type colour (TYPE_COLORS): the light says
// what it does, the mark whose it is. The boss, its parts and ground targets keep their own look (no mark; on a Bloom
// pilot's own ground, what stands there wears its side's too).
import { ALLY_COLOR } from '../gen/palettes.js';
import { SIDES } from '../sim/sides.js';

const mark = (color, shape) => Object.freeze({ color, css: `#${color.toString(16).padStart(6, '0')}`, shape });

/**
 * Each mark's colour (a hex number, and as CSS) and radar shape. Every pair differs in lightness or chroma as well as
 * hue, and each is clear of the type colours (the design's table says by how much).
 */
export const SIDE_MARKS = Object.freeze({
  ally: mark(ALLY_COLOR, 'dot'),    // your side: the wingmen's azure dot
  compact: mark(0xeef3ff, 'delta'), // ice white, a triangle point up
  hegemony: mark(0xd89880, 'nabla'), // pale bronze, a triangle point down
  bloom: mark(0x00d0b0, 'lozenge'), // aqua, a tall narrow diamond
  rogue: mark(0xfff020, 'cross'),   // hazard yellow, a ×
});

/** The marks in the legend's order, yours first; a mark's bit in sidesPresent's mask is its index here. */
export const MARK_ORDER = Object.freeze(['ally', 'compact', 'hegemony', 'bloom', 'rogue']);
const BIT = Object.fromEntries(MARK_ORDER.map((k, i) => [k, 1 << i]));
export const MARK_BIT = new Map(MARK_ORDER.map((k, i) => [SIDE_MARKS[k], 1 << i]));
const NAMES = Object.freeze({ bloom: 'BLOOM', rogue: 'ROGUES' });

/** The mark a ship of `side` wears for a pilot of side `yours` (null: unaligned): yours the ally, else its own. */
export const markKey = (side, yours) => (side === yours ? 'ally' : side);

/**
 * The side mark `ship` wears in `sim` (see SIDE_MARKS), or null where it keeps its own look: the boss, any part of it
 * (riding, flying free, or one of a split boss's ships) and a ground target or a part of one (but on a Bloom pilot's own
 * ground and over your own base, where both sides stand: see landingforce.js, basefight.js). A part on any other ship
 * wears its host's. A fenced ship, which comes for you whatever your side, wears its own side's, even your side's.
 */
export function markOf(ship, sim) {
  const owner = ship.mount?.host ?? ship.falseOf ?? ship; // a false ghost wears the Ghost's
  if ((owner.grounded && !sim.landing && !sim.groundFight) || (sim.boss && owner === sim.boss)) return null;
  return SIDE_MARKS[markKey(owner.side, owner.fenced ? null : sim.player.side)]; // a fenced ship (a boss's brood, a hive's spores) is on no one's side but its own: never yours
}

/**
 * The sides present in `sim` as a mask of MARK_ORDER bits: each side with a live ship anywhere in the sector wearing
 * its mark (see markOf; a hidden one only while a scan runs), your side's by your wingmen (each by its own side: one a
 * rider has turned wears the Bloom's), the freighter and a defend's station (not by you alone). None while your ship is destroyed. Cheap and allocation-free, for each frame.
 */
export function sidesPresent(sim) {
  if (!sim.player.alive) return 0;
  const scanning = sim.scan > 0;
  let mask = 0;
  for (const e of sim.enemies) {
    if (!e.alive || e.onStrip || (e.hidden && !scanning)) continue; // what stands on a carrier's deck is part of it, till it flies
    const m = markOf(e, sim);
    if (m) mask |= MARK_BIT.get(m);
  }
  for (const w of sim.wing) if (w.alive) mask |= MARK_BIT.get(markOf(w, sim)); // yours, or the Bloom's once a rider turns it
  if (sim.freighters.some((f) => f.alive) || sim.station?.alive) mask |= BIT.ally;
  return mask;
}

/**
 * The legend's rows for mask `mask` (sidesPresent's) and a pilot of side `yours`, in MARK_ORDER: each its `key`,
 * `shape`, `color` and `label` (a side's short name; yours under its own, or ALLIES unaligned).
 */
export function legendRows(mask, yours) {
  return MARK_ORDER.filter((k) => mask & BIT[k]).map((key) => {
    const side = key === 'ally' ? yours : key;
    const label = key === 'ally' && yours === null ? 'ALLIES' : NAMES[side] ?? SIDES[side].short.toUpperCase();
    return { key, shape: SIDE_MARKS[key].shape, color: SIDE_MARKS[key].color, label };
  });
}
