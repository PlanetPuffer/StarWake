// The sides you can fly for (see the sides design, docs/superpowers/specs/2026-11-26-sides-design.md). You fly for
// one side at a time, chosen and switched freely between runs, and each side keeps its own standing, earned by the
// runs flown for it (see run.js endRun). Everything you own is shared. A side refits every ship you fly for it: a
// small defensive lean and a small lean toward its kinds of damage, as edits to the ship record (see progress.js
// shipStats), in the perks' `[path, op, value]` form. The Bloom is a side too, but not playable until the creature
// expansion gives it a roster, and rogues never are, so neither is here.

/** The sides you can fly for, in the order they are offered. */
export const SIDE_IDS = Object.freeze(['compact', 'hegemony']);

/**
 * Each playable side: its `name` and `short` name, who they are (`blurb`), how they fight (`fights`), its refit in a
 * line (`refitLine`) and as edits to the ship record (`refit`; `kinds` is the player's damage of each kind, see
 * progress.js shipStats).
 */
export const SIDES = Object.freeze({
  compact: {
    name: 'Meridian Compact', short: 'Compact',
    blurb: 'A federation of the core worlds, ruled by council: ivory hulls, azure stripes, a disciplined high-tech navy.',
    fights: 'Fights in formation and at range, behind heavy shields, with energy weapons.',
    refitLine: '+15% shield, −10% hull; energy weapons +5%.',
    // The design's starting point was −5% hull and energy +10%: with the pulse blasters, a Wayfarer maxed with its
    // guns maxed then made sector 12 cheaper than the curve's reference (tests/curve.test.js), so the hull cut was
    // doubled and the energy lean halved.
    refit: [['shield', 'mul', 1.15], ['hull', 'mul', 0.9], ['kinds.energy', 'mul', 1.05]],
  },
  hegemony: {
    name: 'Corvane Hegemony', short: 'Hegemony',
    blurb: 'The old industrial empire of the shipyard worlds: graphite hulls, polished bronze, rich, proud and heavily armed.',
    fights: 'Rules by firepower: armoured hulls, kinetic and explosive weapons.',
    refitLine: '+10% hull, −5% speed; kinetic and explosive weapons +5%.',
    // The design's starting point was +15% hull and +10% kinetic and explosive: measured on its own kinetic guns, that
    // was worth about a tenth more than the Compact's refit on its pulse blasters (tests/curve.test.js), so both were
    // cut to match it.
    refit: [['hull', 'mul', 1.1], ['speed', 'mul', 0.95], ['kinds.kinetic', 'mul', 1.05], ['kinds.explosive', 'mul', 1.05]],
  },
});

/** The standing points at which a side's ranks 1 to 5 are reached. */
export const STANDING_RANKS = Object.freeze([10, 30, 60, 100, 150]);

/** How many ranks `points` of standing reach (0–5; see STANDING_RANKS). */
export const standingRank = (points) => STANDING_RANKS.filter((at) => points >= at).length;

/** Standing in a line: its rank, its points and the next rank's (none past rank 5), e.g. "Rank 2 · 34 standing · rank 3 at 60". */
export function standingText(points) {
  const rank = standingRank(points);
  const next = rank < STANDING_RANKS.length ? ` · rank ${rank + 1} at ${STANDING_RANKS[rank]}` : '';
  return `Rank ${rank} · ${points} standing${next}`;
}
