// The sides you can fly for (see the sides design, docs/superpowers/specs/2026-11-26-sides-design.md). You fly for
// one side at a time, chosen and switched freely between runs, and each side keeps its own standing, earned by the
// runs flown for it (see run.js endRun). Everything you own is shared. A side refits every ship you fly for it: a
// small defensive lean and a small lean toward its kinds of damage, as edits to the ship record (see progress.js
// shipStats), in the perks' `[path, op, value]` form. Two of them are navies at war (`SIDE_IDS`: the war, its pilots
// and squadrons, capitals, objectives and fleet battles are theirs); the Bloom (the creature expansion, §5) is playable
// too, flying solo raids against both (`PLAYABLE_SIDES`), and rogues never are: an NPC side only (`rogue`).
//
// In the sim (§2) every ship carries a side. Every side is hostile to every other and never to itself (`hostile`);
// each side's fire deals its kind of damage (`fireKind`), and each leans the toughness of the roles it builds
// (`leanRole`), keeping their total the same. Your ship, your wingmen and a distress call's freighter are on your
// side, with your side's class under the shield (`classFor`); your wingmen carry your refit's hull and shield too
// (`wingRefit`).

/**
 * The two navies at war, in the order they are offered: the sides whose war, named pilots, squadrons, capital ships,
 * objectives and fleet battles the route has. A pilot flying for any other side (the Bloom, or none) meets those
 * navies' space, their border and open space alone, as an unaligned pilot does (see territory.js fillTerritory).
 */
export const SIDE_IDS = Object.freeze(['compact', 'hegemony']);

/** The sides you can fly for, in the order they are offered: the two navies, then the Bloom. */
export const PLAYABLE_SIDES = Object.freeze([...SIDE_IDS, 'bloom']);

/**
 * The Bloom's refit (the creature expansion, §5): flesh grows over your hull, this share of it on top, a layer that
 * heals once you have gone the shield's wait unhit (see damage.js, world.js armLoadout) at BLOOM_HEAL of itself a
 * second ... (PR 4a's ruling: the spec's "part of the hull" would leave the refit a net loss, the creature class
 * taking kinetic fire at 1.5 and the harness counting every layer once, healing or not; on top it holds the sides'
 * parity, see tests/curve.test.js.)
 */
export const BLOOM_FLESH = 0.4;
/** ... a second (a fusion's own heal rate is fusion.js FLESH_HEAL) ... */
export const BLOOM_HEAL = 0.04;
/** ... and your hits on a shield are multiplied by this: your weapons' acid edge (see world.js hurt). */
export const BLOOM_EDGE = 1.08;

/**
 * Each playable side: its `name` and `short` name, its `class` under your shield (see classFor), who they are (`blurb`), how they fight (`fights`), what beats
 * them (`counter`: the counter loop in a line), its refit in a
 * line (`refitLine`) and as edits to the ship record (`refit`; `kinds` is the player's damage of each kind, see
 * progress.js shipStats).
 */
export const SIDES = Object.freeze({
  compact: {
    name: 'Meridian Compact', short: 'Compact', class: 'light',
    blurb: 'A federation of the core worlds, ruled by council: ivory hulls, azure stripes, a disciplined high-tech navy.',
    fights: 'Fights in formation and at range, behind heavy shields, with energy weapons.',
    counter: 'Beaten by the Bloom, whose acid eats their shields while energy has no edge on flesh; they beat the Hegemony, whose kinetic fire their shields shrug off.',
    refitLine: '+15% shield, −10% hull; energy weapons +5%.',
    // The design's starting point was −5% hull and energy +10%: with the pulse blasters, a Wayfarer maxed with its
    // guns maxed then made sector 12 cheaper than the curve's reference (tests/curve.test.js), so the hull cut was
    // doubled and the energy lean halved.
    refit: [['shield', 'mul', 1.15], ['hull', 'mul', 0.9], ['kinds.energy', 'mul', 1.05]],
  },
  hegemony: {
    name: 'Corvane Hegemony', short: 'Hegemony', class: 'armoured',
    blurb: 'The old industrial empire of the shipyard worlds: graphite hulls, polished orange trim, rich, proud and heavily armed.',
    fights: 'Rules by firepower: armoured hulls, kinetic and explosive weapons.',
    counter: 'Beaten by the Compact, whose shields shrug off kinetic fire and whose guns outrange theirs; they beat the Bloom, whose flesh their kinetic fire tears.',
    refitLine: '+10% hull, −5% speed; kinetic and explosive weapons +5%.',
    // The design's starting point was +15% hull and +10% kinetic and explosive: measured on its own kinetic guns, that
    // was worth about a tenth more than the Compact's refit on its pulse blasters (tests/curve.test.js), so both were
    // cut to match it.
    refit: [['hull', 'mul', 1.1], ['speed', 'mul', 0.95], ['kinds.kinetic', 'mul', 1.05], ['kinds.explosive', 'mul', 1.05]],
  },
  bloom: {
    name: 'The Bloom', short: 'Bloom', class: 'creature',
    blurb: 'The creatures: living ships of violet and green flesh, veined in glowing aqua.',
    fights: 'Hunts every ship that is not its own, with flesh hulls, and acid that eats shields. Where it holds space, a ship that dies is not done: the Bloom grows over its wreck, and it rises again as a fusion, its own shape still showing under what the Bloom grows on it, unless you shoot the glowing growth before it wakes.',
    counter: 'Beaten by the Hegemony, whose kinetic fire tears their flesh; they beat the Compact, whose shields their acid eats.',
    refitLine: '−10% shield; +40% hull as healing flesh; your weapons +8% on shields.',
    refit: [['shield', 'mul', 0.9], ['flesh', 'set', BLOOM_FLESH], ['shieldEdge', 'mul', BLOOM_EDGE]],
  },
});

/**
 * What `side`'s refit makes of a wingman of that side (the wing fixes, 2026-12-07): the hull and shield edits of its
 * refit (`{ hull, shield }`, multipliers on the wing system's stats, as your ship's are on its own; 1 unaligned). Its
 * other edits are your ship's alone: a wingman flies its ship's stock flight numbers and the wing's guns. The Bloom's
 * wing is fused (world.js addWingman, fusion.js fuse: flesh over its hull, no shield), which is its refit on a
 * wingman, so it takes none (no second flesh on the fusion's, no cut to a shield the fusion has not got).
 */
export function wingRefit(side) {
  const out = { hull: 1, shield: 1 };
  if (side === 'bloom' || !SIDES[side]) return out;
  for (const [path, op, value] of SIDES[side].refit) {
    if (!(path in out)) continue;
    if (op !== 'mul') throw new Error(`a wingman takes a refit's ${path} as a multiplier, not ${op}`);
    out[path] *= value;
  }
  return out;
}

/** The sides you never fly for, in the playable sides' words (`name`, `short`, `blurb`, `fights`, `counter`). */
export const NPC_SIDES = Object.freeze({
  rogue: {
    name: 'Rogues', short: 'Rogues',
    blurb: "Bounty crews who fly for themselves: black hulls patched with the other sides' parts, hazard yellow, red bounty rings.",
    fights: 'Raid anywhere and shoot everyone, with the weapons they stole. Every rogue carries a bounty.',
    counter: 'A wild card outside the loop: no side beats them, and they beat none.',
  },
});

/** Every side in the sim, in the order the Encounters tab pages them: the navies, the rogues, the Bloom. */
export const SIM_SIDES = Object.freeze([...SIDE_IDS, 'rogue', 'bloom']);

/** Side `side`'s copy: a playable side's own record (SIDES), an NPC side's (NPC_SIDES). */
export function sideCopy(side) {
  const copy = SIDES[side] ?? NPC_SIDES[side];
  if (!copy) throw new Error(`no side ${side}`);
  return copy;
}

/**
 * The standing points at which a side's ranks 1 to 10 are reached (the rank perks design): ranks 1 to 5 where they
 * were before titles, so nothing already earned moves, then a rank every fifty to 400. Every side climbs the same ladder.
 */
export const STANDING_RANKS = Object.freeze([10, 30, 60, 100, 150, 200, 250, 300, 350, 400]);

/** Each rank's title, from rank 0 (a Recruit, before the first) to rank 10. What each rank brings is ranks.js's. */
export const RANK_TITLES = Object.freeze(['Recruit', 'Corporal', 'Sergeant', 'Lieutenant', 'Captain', 'Major', 'Colonel', 'Brigadier', 'General', 'Marshal', 'Grand Marshal']);

/** How many ranks `points` of standing reach (0–10; see STANDING_RANKS). */
export const standingRank = (points) => STANDING_RANKS.filter((at) => points >= at).length;

/** The title `points` of standing have reached. */
export const titleOf = (points) => RANK_TITLES[standingRank(points)];

/** Standing in a line: its title, its points and the next title's threshold (none at the top), e.g. "Captain · 104 standing · Major at 150". */
export function standingText(points) {
  const rank = standingRank(points);
  const next = rank < STANDING_RANKS.length ? ` · ${RANK_TITLES[rank + 1]} at ${STANDING_RANKS[rank]}` : '';
  return `${RANK_TITLES[rank]} · ${points} standing${next}`;
}

/** The side of what fights for a pilot of no side and is no wingman of theirs (a gun of their base's): theirs, null, said so that it is not taken for a fenced ship's (see world.js firesFor). */
export const UNALIGNED = 'unaligned';
/**
 * Whether sides `a` and `b` fight: every side fights every other and never itself. The unaligned pilot's side is
 * null, so every NPC side fights them.
 */
export const hostile = (a, b) => a !== b && (a ?? UNALIGNED) !== (b ?? UNALIGNED);

/** The class under your shield flying for `side` (see matchups.js): its own, or null unaligned (untyped, as before sides). */
export const classFor = (side) => SIDES[side]?.class ?? null;

const BLASTERS = new Set(['frigate', 'minelayer', 'rammer', 'terracegun']); // the roles whose fire is missiles, mines or a blast (a Bastion's terrace battery's shells)
const EMITTERS = new Set(['sniper', 'pulsedrone']);           // the rogues' stolen Compact lances and emitters

/**
 * The kind of damage `role`'s fire deals flying for `side`: the Compact energy; the Hegemony explosive from the roles
 * that fire missiles, mines or a blast and kinetic from the rest; the Bloom acid; the rogues the parts they stole,
 * energy from a sniper's lance and a pulse drone's emitter, explosive as the Hegemony's, else kinetic.
 */
export function fireKind(side, role) {
  if (side === 'compact') return 'energy';
  if (side === 'bloom') return 'acid';
  if (side === 'rogue' && EMITTERS.has(role)) return 'energy';
  return BLASTERS.has(role) ? 'explosive' : 'kinetic';
}

/**
 * The side-unique roles (§2, "Side-unique roles"), each with the one side that flies it: shared types are built by
 * every side, these by theirs alone.
 */
export const OWN_SIDE = Object.freeze({ aegis: 'compact', reaver: 'rogue', tether: 'hegemony', destroyerhegemony: 'hegemony', destroyercompact: 'compact' });

/** The side that alone flies `role`, or null for a role any side may build. */
export const ownSide = (role) => (Object.hasOwn(OWN_SIDE, role) ? OWN_SIDE[role] : null);

/** The share of a Compact role's hull that becomes shield (see leanRole). */
export const SHIELD_SHARE = 0.25;

/**
 * A role's toughness (`{ class, hull, shield }`) as `side` builds it, its total kept: the Compact turns SHIELD_SHARE
 * of its hull into shield, the Hegemony armours its light roles; the Bloom and the rogues build it as it is.
 */
export function leanRole(side, stats) {
  const { class: cls, hull, shield } = stats;
  if (side === 'compact') return { class: cls, hull: hull * (1 - SHIELD_SHARE), shield: shield + hull * SHIELD_SHARE };
  if (side === 'hegemony' && cls === 'light') return { class: 'armoured', hull, shield };
  return { class: cls, hull, shield };
}

/**
 * Every rogue carries a bounty (§3), paid when you or your wing down it (never when another side does), its red rings
 * showing how big: ROGUE_RINGS by its rank, the bounty twist's ace's the most. A sector of rogues (open space, about
 * twenty raiders) pays about one warp-shop consumable in bounties, so a rogue is small change: a plain one a third of
 * a credit chip, an elite three times that. The ace pays its twist's bountyFor (see twists.js). A Reaver (the rogues'
 * own frigate) pays a sector of open space's bounties in one, about a warp-shop consumable: more than an elite, under
 * any ace's (sector 1's is 200), and it wears the ace's three rings.
 */
export const ROGUE_BOUNTY = Object.freeze({ plain: 8, elite: 24, reaver: 160, sheath: 240 }); // (sheath: their cruiser)
export const ROGUE_RINGS = Object.freeze({ plain: 1, elite: 2, ace: 3, reaver: 3 });
