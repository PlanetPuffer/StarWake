// Objective sectors (docs/superpowers/specs/2026-11-26-objective-sectors-design.md): sectors whose goal is not "the
// waves, then the boss". The frame every kind shares, pure: which cards may hold one, what is at stake, how a sector
// settles once its objective is won or lost, and what it counts for in the war. Each kind's own rules are its module's
// (escort.js, defend.js, intercept.js); its numbers that the sector mix and the war read are its entry in OBJECTIVES.
//
// A kind claims its part of the sector mix's special share by its entry here and one line in sectormix.js
// SPECIAL_KINDS (`[id, share, wingOdds, wing]`): its cards are drawn from the odds solo held for it, its mix `{ kind, wing }`.
// With escort's, defend's and intercept's 0.06 each the three objectives take 0.18 of a run; fleet battles hold 0.119
// of the special share (see sectormix.js SPECIAL_KINDS), leaving 0.001.
import { SIDE_IDS } from './sides.js';
import { objectivePay } from './bosspay.js';

/** An objective sector comes from this sector (the design's "from sector 3"). */
export const OBJECTIVE_FROM = 3;
/** A lost objective cuts the sector's kill earnings by this share (of the lost share of it, for a partial result). */
export const DEDUCTION = 0.5;

/**
 * Each kind's frame numbers:
 * - `share`, its share of a run (as sectormix.js SECTOR_MIX's), drawn out of the special share;
 * - `wingOdds`, the odds its card brings a wing of your side's, out of the same draws, and `wing`, how many;
 * - `sizing`, by the kind of space it is in (`rival`, `open`): `weight`, its attackers' as a share of a solo sector's
 *   waves (see run.js planWaves), and `field`, the room it adds to the field (see sectormix.js fieldRoom). Each kind
 *   of space sizes its own: rogues attack in open space, the rival's own forces in its space, and their fire differs.
 *   Both playable sides alike. And `wingWeight` (absent: 1), its attackers' weight when its card brings a wing, as a
 *   share of its own (on top of a squadron's enlargement, see sectormix.js waveScale): a wing that guards a charge (an
 *   escort's, a defend's) fights what comes for it, so 1; a wing that flies with you (an intercept's) fights beside
 *   you, and how much it takes off you differs with the space's field;
 * - `wingField`, the room a wing adds to the field when its card brings one, whatever its count and space;
 * - `slot`, the map slot its card is placed in whatever the map draws (`yours`: your space, as a squadron's defence),
 *   absent for a kind drawn from the map like a solo sector;
 * - `found(territory)`, where it may be;
 * - `won` and `lost`, the war tally's mover it counts for once its sector is cleared (null: nothing; see campaign.js).
 */
export const OBJECTIVES = Object.freeze({
  // Escort (escort.js): your side's convoy across a rival's space or open space. A wing as often as a plain sector
  // brings one (the squadron's share of solo and squadron), so its wing odds do not change how often a wing flies; but
  // at most two wingmen, whatever a squadron's count, so allies never win it for you.
  escort: Object.freeze({
    share: 0.06, wingOdds: 0.19 / 0.7, wing: 2,
    sizing: Object.freeze({ rival: Object.freeze({ weight: 0.96, field: 4 }), open: Object.freeze({ weight: 1, field: 5 }) }),
    wingField: 1,
    found: (t) => t.kind === 'open' || (t.kind === 'rival' && SIDE_IDS.includes(t.sides[0])),
    won: 'rivalCleared', lost: null,
  }),
  // Defend (defend.js): a station of your side's in your own space, held for a set time against the rival named on
  // the card. Its card is placed in your space (`slot`) as a squadron's defence is, and as a front-line sector it
  // always brings a wing, capped so allies never win it for you (see the objective sectors design, "Built: PR 2").
  // Won, a front line held, which moves nothing (as a squadron's defence held); lost, a front line lost.
  defend: Object.freeze({
    share: 0.06, wingOdds: 1, wing: 2,
    sizing: Object.freeze({ yours: Object.freeze({ weight: 0.93, field: 1 }) }),
    wingField: 1,
    slot: 'yours',
    found: (t) => t.kind === 'yours',
    won: null, lost: 'frontLost',
  }),
  // Intercept (intercept.js): a courier of the side holding the space (the rogues' in open space) crossing it to its
  // jump, with its escort. In a playable rival's space, a border it holds (the Bloom runs no couriers) or open space.
  // A wing as an escort's comes (at a plain sector's odds, at most two), flying with you: allies never catch the
  // courier for you. Won, a rival sector cleared wherever it was; lost, nothing.
  intercept: Object.freeze({
    share: 0.06, wingOdds: 0.19 / 0.7, wing: 2,
    sizing: Object.freeze({
      rival: Object.freeze({ weight: 1.04, field: -3, wingWeight: 0.88 }),
      border: Object.freeze({ weight: 1, field: 4 }),
      open: Object.freeze({ weight: 1.16, field: -3, wingWeight: 0.88 }),
    }),
    wingField: 4,
    found: (t) => t.kind === 'open' || ((t.kind === 'rival' || t.kind === 'border') && SIDE_IDS.includes(t.sides[0])),
    won: 'rivalCleared', lost: null,
  }),
  // The first beacon (beacon.js), the story's first sector: an escort of one, in open space, for a pilot of any side or
  // none, with no wing. Never drawn (it has no share): storycard.js puts its card on the route. The war does not hear of it.
  beacon: Object.freeze({
    share: 0, wingOdds: 0, wing: 0,
    sizing: Object.freeze({ open: Object.freeze({ weight: 1, field: 1 }) }),
    wingField: 0,
    found: (t) => t.kind === 'open',
    won: null, lost: null,
  }),
  // The living hull (wound.js), the story's second: a defend in open space, likewise.
  wound: Object.freeze({
    share: 0, wingOdds: 0, wing: 0,
    sizing: Object.freeze({ open: Object.freeze({ weight: 1, field: 4 }) }),
    wingField: 0,
    found: (t) => t.kind === 'open',
    won: null, lost: null,
  }),
  // The standoff (standoff.js), the story's third, likewise, but that your squadron flies it with you.
  standoff: Object.freeze({
    share: 0, wingOdds: 0, wing: 3,
    sizing: Object.freeze({ open: Object.freeze({ weight: 1, field: 8 }) }),
    wingField: 3,
    found: (t) => t.kind === 'open',
    won: null, lost: null,
  }),
  // The story's last sector (voyageend.js), the fifth: the Gate with your squadron, then the duel, one enemy and you alone against it.
  starwake: Object.freeze({
    share: 0, wingOdds: 0, wing: 3,
    sizing: Object.freeze({ open: Object.freeze({ weight: 1, field: 1 }) }),
    wingField: 3,
    found: (t) => t.kind === 'open',
    won: null, lost: null,
  }),
  // The last watch (lastwatch.js), the story's fourth: one enemy, and you alone against him.
  lastwatch: Object.freeze({
    share: 0, wingOdds: 0, wing: 0,
    sizing: Object.freeze({ open: Object.freeze({ weight: 1, field: 1 }) }),
    wingField: 0,
    found: (t) => t.kind === 'open',
    won: null, lost: null,
  }),
});

/** The map slot a card of `mix`'s kind is placed in whatever the map draws (an objective's `slot`; see territory.js drawTerritory), or null. */
export const objectiveSlot = (mix) => (isObjective(mix) ? OBJECTIVES[mix.kind].slot ?? null : null);

/**
 * How an objective sector of `mix` is sized in `territory` (see OBJECTIVES `sizing`): `{ weight, field }`, its space's,
 * and with a wing its `wingWeight` times the weight and its kind's `wingField` more room; or null.
 */
export function objectiveSizing(mix, territory) {
  const z = isObjective(mix) ? OBJECTIVES[mix.kind].sizing[territory?.kind] ?? null : null;
  if (!z) return null;
  const { weight, field, wingWeight = 1 } = z;
  return mix.wing > 0 ? { weight: weight * wingWeight, field: field + OBJECTIVES[mix.kind].wingField } : { weight, field };
}

/** Whether `mix` (null: none) is an objective sector's. */
export const isObjective = (mix) => Object.hasOwn(OBJECTIVES, mix?.kind ?? '');

/**
 * Whether a route card for sector `k` may hold `mix`'s objective: an objective kind, from OBJECTIVE_FROM, never a
 * `planet` sector, never right `after` an objective sector (the run's sector's mix: never two running), and only in a
 * territory its kind is found in. The route applies the rest (no twist, no capital raid, at most one a draw: run.js).
 */
export function objectiveCard(mix, { k, planet, territory, after }) {
  if (!isObjective(mix)) return false;
  return k >= OBJECTIVE_FROM && !planet && !isObjective(after) && OBJECTIVES[mix.kind].found(territory);
}

/** What an objective in sector `s` puts at stake, in credits: a boss's pay of the middle of the sector's band. */
export const objectiveBonus = (s) => objectivePay(s);

/**
 * How an objective sector settles as it clears, in score (credits are the score ÷ 10): `saved` of `total` (an escort's
 * freighters through; a defend's station's health in thirds, see defend.js stationSaved) is `won` with any, and pays that share of the bonus, all of it at the clear (there is no kill or
 * part to pay the rest); the lost share takes that share of DEDUCTION off `kills`, the score the sector's kills earned,
 * so never more than they did.
 */
export function settleObjective({ sector, saved, total, kills }) {
  const share = total > 0 ? saved / total : 0;
  return {
    won: saved > 0,
    pay: Math.round(10 * objectiveBonus(sector) * share),
    deduction: Math.floor(DEDUCTION * (1 - share) * Math.max(0, kills)),
  };
}

/** The war tally's mover an objective of `kind` counts for once its sector is cleared, `won` or not (null: nothing). */
export const objectiveMove = (kind, won) => OBJECTIVES[kind][won ? 'won' : 'lost'];
