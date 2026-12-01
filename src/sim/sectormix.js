// The sector mix (the objective sectors design, "The sector mix"): what kind of sector a route card is, apart from
// who holds its space (territory.js). The owner's split over a run, with the front line in the middle:
// - solo, about 40%: your ship against whoever holds the space;
// - squadron, about 30%: you with a few of your side's wingmen, attacking into the rival's space or defending your own;
// - special, about 30%: objective sectors, capital raids and fleet battles, each claiming its part when its PR lands
//   (SPECIAL_KINDS). Until a kind has, its part falls back to solo.
// The war decides around it: the line's distance from the middle raises the squadron's share (SQUADRON_SWING), out of
// solo's, and its side picks attack (pushed forward) or defence (pushed back), ATTACK_SWING. Sectors before MIX_FROM
// are solo, and so is every sector of a pilot flying for no side.
import { SIDE_IDS } from './sides.js';
import { LINE_END } from './campaign.js';
import { BLOOM_FIELD, BORDER_FIELD, bloomHeld } from './territory.js';
import { OBJECTIVES, objectiveSizing } from './objectives.js';

/** The owner's shares of a run's sectors, measured over a run of ordinary length (ORDINARY_REACH), the line in the middle. */
export const SECTOR_MIX = Object.freeze({ solo: 0.4, squadron: 0.3, special: 0.3 });

/**
 * The special kinds on the route, each `[id, share, wingOdds, wing]`: its share of a run (as SECTOR_MIX's), out of
 * SECTOR_MIX.special, which they never sum past, the odds its card brings a wing of your side's, and how many. A kind
 * claims its part by adding its entry here: its sectors are drawn from the odds solo held for it, and no other card's
 * draw moves. Escort is the first (the objective sectors' PR 1, see objectives.js), then defend (PR 2), after it so
 * no escort's draw moves; intercept, capital raids and fleet battles add theirs.
 */
export const SPECIAL_KINDS = Object.freeze(['escort', 'defend'].map((id) => Object.freeze([id, OBJECTIVES[id].share, OBJECTIVES[id].wingOdds, OBJECTIVES[id].wing])));

/** Sectors before this are solo, so a run opens simply. */
export const MIX_FROM = 3;
/** A run of ordinary length reaches one of these sectors, evenly (as the war's pace model has it, tests/warpace.test.js). */
export const ORDINARY_REACH = Object.freeze([4, 10]);
/**
 * A share of a run in odds a sector from MIX_FROM: the sectors flown over those drawn, over an ordinary run, since
 * sectors before MIX_FROM are all solo.
 */
const LIFT = (() => {
  let flown = 0, drawn = 0;
  for (let n = ORDINARY_REACH[0]; n <= ORDINARY_REACH[1]; n++) {
    flown += n;
    drawn += n - MIX_FROM + 1;
  }
  return flown / drawn;
})();
/** What odds `odds` (a sector's from MIX_FROM) come to over an ordinary run: the inverse of the lift above. */
export const runShare = (odds) => odds / LIFT;

/**
 * At either end of the line the squadron's share is this much more of itself, evenly from the middle (the war at an
 * end is all-in), out of solo's. Bounded by the owner's half to one and a half times, and so that solo keeps odds of
 * its own once every special kind has claimed its share.
 */
export const SQUADRON_SWING = 0.25;
/** A squadron is an attack with odds of a half in the middle, this much more at the forward end and less at the back. */
export const ATTACK_SWING = 0.4;

/** A squadron's wing: two to four wingmen of your side (see world.js wingArrival). */
export const SQUADRON_WING = Object.freeze([2, 4]);
/**
 * A squadron sector is a bigger battle: its waves are 1 + SQUADRON_BASE + SQUADRON_STEP a wingman times a solo
 * sector's, and its field holds SQUADRON_FIELD more enemies at once (over world.js MAX_ENEMIES) for each wingman, who
 * keep them busy. (The sides design's front line. Most of the size is in the base, little in the step, so a wing of
 * two still fights a battle big enough for the gunned floor and a wing of four's stays inside the kill-time ceiling,
 * with no room on the field beyond the wing's own: see the objective sectors design, "Built: the sector mix".)
 */
export const SQUADRON_BASE = 0.08;
export const SQUADRON_STEP = 0.02;
export const SQUADRON_FIELD = 1;
/**
 * With your side's capital in it (see yourcapital.js) a squadron sector's field holds CAPITAL_FIELD more enemies at
 * once, by its design, for what the capital adds to your side (its turrets' cover, a Colonel's regulars): its waves as
 * they were, more of them on you at a time. The Meridian's cover lands about 60% more than the Bastion's (whose guns
 * face up and down, its bays out), though the Bastion's wing loses less flying from it, so the Meridian's holds 2 and
 * the Bastion's 1. Not its waves: larger, they would lengthen the fight into the kill-time ceiling (a Compact pilot's
 * squadron with your capital sits within 4% of it). Each is where every band holds (the harness,
 * tests/curve.test.js): one fewer for the Meridian and a Compact Colonel's gunned floor falls under (0.89); one more
 * for the Bastion and a Hegemony pilot's attrition sits within 2% of its ceiling before any gear or roster.
 */
export const CAPITAL_FIELD = Object.freeze({ meridian: 2, bastion: 1 });

/** A solo sector's mix. */
export const SOLO = Object.freeze({ kind: 'solo' });

/** Whether `mix` (null: none, a sim with no run) is a squadron's. */
export const isSquadron = (mix) => mix?.kind === 'squadron';

/**
 * The wingmen of your side a sector of `mix` (null: none) brings as you arrive: a squadron's wing, or a special kind's
 * when its card brings one (see drawMix); 0 for none. Its sizing is a squadron's either way.
 */
export const wingOf = (mix) => mix?.wing ?? 0;

/** What a sector of `mix` sizes its waves by: 1 + SQUADRON_BASE + SQUADRON_STEP a wingman where a wing flies, else 1. */
export const waveScale = (mix) => (wingOf(mix) > 0 ? 1 + SQUADRON_BASE + SQUADRON_STEP * wingOf(mix) : 1);

/** The most room a sector adds to the field: an objective's, a squadron's with its biggest wing and your capital, a border's or Bloom space's. */
export const MAX_FIELD_ROOM = Math.max(
  SQUADRON_FIELD * SQUADRON_WING[1] + Math.max(...Object.values(CAPITAL_FIELD)), BORDER_FIELD, BLOOM_FIELD,
  ...Object.values(OBJECTIVES).flatMap((o) => Object.values(o.sizing).map((z) => z.field + o.wingField)),
);
/**
 * The room a sector of `mix` held by `territory` (either null: none) adds to the field: an objective's own in that
 * space (see objectives.js objectiveSizing) and its kind's `wingField` more when its card brings a wing (an escort's
 * wing guards the convoy, so takes one place whatever its count), a squadron's (and your capital's), a border's or Bloom space's (a
 * squadron never flies there: its attack is into rival 1's space, a playable side's; nor an objective: see
 * objectives.js).
 */
export function fieldRoom(territory, mix) {
  const objective = objectiveSizing(mix, territory);
  if (objective) return objective.field + (wingOf(mix) > 0 ? OBJECTIVES[mix.kind].wingField : 0);
  if (wingOf(mix) > 0) return SQUADRON_FIELD * wingOf(mix) + (mix.capital ? CAPITAL_FIELD[mix.capital] : 0);
  if (territory?.kind === 'border') return BORDER_FIELD;
  return bloomHeld(territory) ? BLOOM_FIELD : 0;
}

/**
 * A sector's odds from MIX_FROM with the front line at `line` (your side's view, −LINE_END to LINE_END): `squadron`,
 * of a squadron; `attack`, of a squadron being an attack; `held`, the special share (none of it a squadron's); and
 * `special`, each special kind's `[id, odds]` out of it. Solo has the rest, and whatever `held` no kind has claimed.
 */
export function mixOdds(line) {
  const at = Math.max(-LINE_END, Math.min(LINE_END, line)) / LINE_END;
  return {
    squadron: SECTOR_MIX.squadron * LIFT * (1 + SQUADRON_SWING * Math.abs(at)),
    attack: 0.5 + ATTACK_SWING * at,
    held: SECTOR_MIX.special * LIFT,
    special: SPECIAL_KINDS.map(([id, share, wingOdds, wing]) => [id, share * LIFT, wingOdds, wing]),
  };
}

/**
 * Sector `sector`'s mix for a pilot flying for `side` (null: unaligned) with the front line at `line` (0, the middle,
 * for a run not at war), from `rng`: SOLO, `{ kind: 'squadron', role: 'attack' | 'defence', wing }` or a special
 * kind's `{ kind: id, wing }` (`wing` the kind's own count where the role draw falls under the kind's wing odds, else 0).
 * Always the same three draws (the kind, the role, the wing), so one card's never shift another's; SOLO before MIX_FROM and for a pilot of no side.
 */
export function drawMix(rng, side, sector, line = 0) {
  const x = rng.next(), y = rng.next(), wing = rng.int(...SQUADRON_WING);
  if (sector < MIX_FROM || !SIDE_IDS.includes(side)) return SOLO;
  const odds = mixOdds(line);
  if (x < odds.squadron) return { kind: 'squadron', role: y < odds.attack ? 'attack' : 'defence', wing };
  let upTo = odds.squadron;
  for (const [id, p, wingOdds, count] of odds.special) {
    upTo += p;
    if (x < upTo) return { kind: id, wing: y < wingOdds ? count : 0 };
  }
  return SOLO;
}
