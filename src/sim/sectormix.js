// The sector mix (the objective sectors design, "The sector mix"): what kind of sector a route card is, apart from
// who holds its space (territory.js). The split over a run, with the front line in the middle:
// - solo, about 51%: your ship against whoever holds the space;
// - squadron, about 19%: you with a few of your side's wingmen, attacking into the rival's space or defending your own.
//   The owner's 30% (2026-12-08) is of the sectors from MIX_FROM, averaged over the line: 27% at the middle, 33% at an end;
// - special, about 30%: objective sectors, capital raids and fleet battles, each claiming its part when its PR lands
//   (SPECIAL_KINDS). Until a kind has, its part falls back to solo.
// The war decides around it: the line's distance from the middle raises the squadron's share (SQUADRON_SWING), out of
// solo's, and its side picks attack (pushed forward) or defence (pushed back), ATTACK_SWING. Sectors before MIX_FROM
// are solo, and so is every sector of a pilot flying for no side.
import { SIDE_IDS } from './sides.js';
import { LINE_END } from './campaign.js';
import { BLOOM_FIELD, BORDER_FIELD, bloomHeld } from './territory.js';
import { OBJECTIVES, objectiveSizing } from './objectives.js';
import { BATTLE_MIX, BATTLE_ODDS } from './battleroute.js';

/**
 * The shares of a run's sectors, measured over a run of ordinary length (ORDINARY_REACH), the line in the middle. The
 * squadron's is the one whose odds from MIX_FROM (LIFT, 1.4 of it), averaged over the line (SQUADRON_SWING, 1.125 of
 * it), come to the owner's 30%; it was 0.3, and solo's 0.4, until then (47% from MIX_FROM over the line).
 */
export const SECTOR_MIX = Object.freeze({ solo: 0.51, squadron: 0.19, special: 0.3 });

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
 * The special kinds on the route, each `[id, share, wingOdds, wing]`: its share of a run (as SECTOR_MIX's), out of
 * SECTOR_MIX.special, which they never sum past, the odds its card brings a wing of your side's, and how many. A kind
 * claims its part by adding its entry here: its sectors are drawn from the odds solo held for it, and no other card's
 * draw moves. Escort is the first (the objective sectors' PR 1, see objectives.js), then defend (PR 2) and intercept
 * (PR 3), each after the last so no earlier kind's draw moves; fleet battles last (their PR 4, see battleroute.js):
 * their odds from sector 3 are a card's odds, 1/6, though a battle comes only from sector 7 (before it, and wherever
 * its card rules turn one away, its slice is solo's), so of a run of ordinary length it takes far less than its 0.119
 * held here; 0.001 of the special share is left. Capital raids keep their own draw out of solo's share (see
 * capitalraid.js raidCard).
 */
export const SPECIAL_KINDS = Object.freeze([
  ...['escort', 'defend', 'intercept'].map((id) => Object.freeze([id, OBJECTIVES[id].share, OBJECTIVES[id].wingOdds, OBJECTIVES[id].wing])),
  Object.freeze([BATTLE_MIX.kind, runShare(BATTLE_ODDS), 0, BATTLE_MIX.wing]),
]);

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
/** A squadron's wing this small hunts whole; a larger one at most half at once (see pairs.js). */
export const PAIR = 2;
/**
 * A squadron sector is a bigger battle: its waves are 1 + SQUADRON_BASE + SQUADRON_STEP a wingman times a solo
 * sector's, and its field holds SQUADRON_FIELD more enemies at once (over world.js MAX_ENEMIES) for each wingman, who
 * keep them busy. (The sides design's front line. Most of the size was in the base, little in the step, so a wing of
 * two still fights a battle big enough for the gunned floor and a wing of four's stays inside the kill-time ceiling,
 * with no room on the field beyond the wing's own: see the objective sectors design, "Built: the sector mix".)
 * An objective sector's with a wing are 1 + OBJECTIVE_BASE: its wing fights on its own, where a squadron's waits for
 * you (see pairs.js) and leaves more of the work to you, so its waves are smaller. A wing of two hunts whole and
 * keeps most of its fire, so its waves shrink less (PAIR_BASE); a wing of three or four hunts by halves. These are
 * where every band holds (tests/curve.test.js, tests/squadbands.js): with 0.05 for a pair, a geared Compact pilot's
 * sector 12 falls under its floor (0.89), and between 0.06 and 0.065 whole ships round a pair of veterans' larger
 * waves away; for the others 0.035 to 0.0385 holds, 0.035 with a geared Compact pilot a hair over that floor
 * (0.9002), and at 0.04 a rookie and a veteran in four places pass a Compact pilot's kill time.
 */
export const SQUADRON_BASE = 0.0375;
export const PAIR_BASE = 0.07;
export const OBJECTIVE_BASE = 0.08;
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
/**
 * Your squadron's mates (the war design, §3) bring one more enemy onto the field for every MATE_ROOM of them flying,
 * rounded up: a mate fills their place whatever their tier, where an anonymous elite arrival is half its count, so a
 * squadron is more ships beside you than the wing it replaces. Each veteran flying makes the waves VETERAN_WAVE larger
 * again (of a solo sector's), for a veteran's fire. Together they keep a squadron helping and never carrying (see the
 * war design, "Built: PR 3"). With your capital there, the mates' room is MATE_CAPITAL_ROOM's by its design (over
 * WING_ROOM's, the least a wing brings): the
 * Meridian's as without it (none, and three veterans leave a Compact pilot's stock sector 8 under its floor, 2.97);
 * the Bastion's none (one, and a Hegemony pilot's sector 12 attrition passes its ceiling, 1.51). In an objective
 * sector it is MATE_OBJECTIVE_ROOM's by its kind: an escort's (none, and two veterans leave a gunned Compact pilot's
 * sector 12 under its floor); a defend's by the side attacking it, so by yours, as your capital's is: against the
 * Hegemony (you fly for the Compact) as anywhere (none, and a gunned Compact pilot's sector 12 falls under its floor
 * whoever flies, 0.87 to 0.89); against the Compact none (one, in its small field, and a Hegemony pilot's step into
 * it from a squadron's defence of four places passes its band, to 1.248, and two veterans its sector 12 attrition,
 * 1.54); an intercept's in every space, for both sides (none, and a gunned Compact pilot's sector 12 falls under its
 * floor whoever flies, 0.82 to 0.88).
 */
export const MATE_ROOM = 2;
export const VETERAN_WAVE = 0.005;
/**
 * The least room a squadron's wing brings, whoever flies in it, by your capital there and the wing's size: hunting by
 * halves, three or four leave their sector lighter than the ones around it (without it, a Hegemony pilot's step from an
 * unnamed wing's defence into a defend is 1.25 to 1.29, over its band; from three with the Bastion there, 1.246). Four
 * with the Bastion bring none: their step holds, and one takes that pilot's sector 12 attrition over its own (1.504).
 */
export const WING_ROOM = Object.freeze({
  none: Object.freeze([0, 0, 0, 1, 1]), meridian: Object.freeze([0, 0, 0, 1, 1]), bastion: Object.freeze([0, 0, 0, 1, 0]),
});
export const MATE_CAPITAL_ROOM = Object.freeze({ meridian: true, bastion: false });
export const MATE_OBJECTIVE_ROOM = Object.freeze({ escort: true, defend: Object.freeze({ hegemony: true, compact: false }), intercept: true });
/** Whether your squadron's mates bring room in an objective of `kind` its `holder` attacks (see MATE_OBJECTIVE_ROOM). */
const objectiveMateRoom = (kind, holder) => MATE_OBJECTIVE_ROOM[kind] === true || MATE_OBJECTIVE_ROOM[kind]?.[holder] === true;

/** A solo sector's mix. */
export const SOLO = Object.freeze({ kind: 'solo' });

/** Whether `mix` (null: none, a sim with no run) is a squadron's. */
export const isSquadron = (mix) => mix?.kind === 'squadron';

/**
 * The wingmen of your side a sector of `mix` (null: none) brings as you arrive: a squadron's wing, or a special kind's
 * when its card brings one (see drawMix); 0 for none.
 */
export const wingOf = (mix) => mix?.wing ?? 0;

/**
 * How much over its own brood's a Bloom pilot's home sector with the Hive-ark beside them sizes its waves, by the navy
 * attacking. Against the Compact, the ark's cover would otherwise take a brood of three elders under the gun tracks'
 * floor; the Hegemony's attack is already at its attrition ceiling and takes none (tests/broodbands.test.js holds both).
 */
export const HIVE_WAVE = Object.freeze({ compact: 0.018 });

/**
 * What a sector of `mix` sizes its waves by: 1 + SQUADRON_BASE (PAIR_BASE for a wing of two, OBJECTIVE_BASE in an
 * objective's) + SQUADRON_STEP a wingman where a wing flies, with VETERAN_WAVE more for each of `veterans` of your
 * squadron flying there (see MATE_ROOM); beside the Hive-ark 1 + HIVE_WAVE for its `attacker`; else 1.
 */
export const waveScale = (mix, veterans = 0, attacker = null) => {
  if (mix?.capital === 'hiveark') return 1 + (HIVE_WAVE[attacker] ?? 0);
  const wing = wingOf(mix), base = !isSquadron(mix) ? OBJECTIVE_BASE : wing <= PAIR ? PAIR_BASE : SQUADRON_BASE;
  return wing > 0 ? 1 + base + SQUADRON_STEP * wing + VETERAN_WAVE * Math.min(veterans, wing) : 1;
};

/** The room your squadron's `mates` flying in a wing of `wing` places add (see MATE_ROOM). */
const mateRoom = (wing, mates) => Math.ceil(Math.min(mates, wing) / MATE_ROOM);
/** The room a squadron's wing of `wing` places adds, `mates` of them your squadron's, with your `capital` (a design, or none). */
const squadronRoom = (wing, mates, capital) => SQUADRON_FIELD * wing + (capital ? CAPITAL_FIELD[capital] : 0)
  + Math.max(WING_ROOM[capital ?? 'none'][wing], !capital || MATE_CAPITAL_ROOM[capital] ? mateRoom(wing, mates) : 0);
/** The most ships a rival flight brings (see seating.js): each takes a place of its own on the field. */
export const MAX_FLIGHT = 5;
/**
 * The most room a sector adds to the field: an objective's, a squadron's with its biggest wing all mates (with your
 * capital, either design, or without it), a border's or Bloom space's; and a whole rival flight's beside it.
 */
export const MAX_FIELD_ROOM = MAX_FLIGHT + Math.max(
  ...[null, ...Object.keys(CAPITAL_FIELD)].map((capital) => squadronRoom(SQUADRON_WING[1], SQUADRON_WING[1], capital)), BORDER_FIELD, BLOOM_FIELD,
  ...Object.entries(OBJECTIVES).flatMap(([kind, o]) => Object.values(o.sizing).map((z) => z.field + o.wingField + (MATE_OBJECTIVE_ROOM[kind] ? mateRoom(o.wing ?? 0, o.wing ?? 0) : 0))),
);
/**
 * The room a sector of `mix` held by `territory` (either null: none) adds to the field: an objective's own in that
 * space and its kind's `wingField` more when its card brings a wing (see objectives.js objectiveSizing; an escort's
 * wing guards the convoy, so takes one place whatever its count; with `mates` of it your squadron's, see
 * MATE_OBJECTIVE_ROOM), a squadron's (with `mates` of its places your squadron's, see MATE_ROOM, and your capital's,
 * see MATE_CAPITAL_ROOM), a border's or Bloom space's (a squadron never flies there: its attack is into rival 1's
 * space, a playable side's; nor an objective: see objectives.js).
 */
export function fieldRoom(territory, mix, mates = 0) {
  const objective = objectiveSizing(mix, territory);
  if (objective) return objective.field + (objectiveMateRoom(mix.kind, territory.sides[0]) ? mateRoom(wingOf(mix), mates) : 0);
  if (wingOf(mix) > 0) return squadronRoom(wingOf(mix), mates, mix.capital ?? null);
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

/** A Bloom pilot's planet card is their home ground (see landingforce.js) this often, so a run of ordinary length meets one. */
export const HOME_GROUND = 0.4;

/**
 * A Bloom pilot's home sector (see hivehome.js), from a stream of its own `rng`, as often as a navy pilot's squadron
 * defence comes, or with a `planet` at HOME_GROUND: a squadron's defence with no navy wing, your brood being yours in
 * every sector; else null.
 */
export function homeMix(rng, sector, line = 0, planet = false) {
  const x = rng.next(), y = rng.next(), odds = mixOdds(line);
  const home = planet ? x < HOME_GROUND : x < odds.squadron && y >= odds.attack;
  return sector >= MIX_FROM && home ? { kind: 'squadron', role: 'defence', wing: 0 } : null;
}
