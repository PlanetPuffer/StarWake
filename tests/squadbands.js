// Your squadron against the difficulty curve's bands (the war design, §3: "the front line's sizing is re-measured with
// a squadron of veterans so they help and never carry"), shared by tests/curvesquad-*.test.js, one a playable side and
// with or without your side's capital, so they run side by side (and beside curve.test.js).
//
// Every band of curve.test.js holds in a squadron sector of every count of places it draws, with one mate flying up to
// as many as there are places (a squadron's slots, 2 to 4 by rank, never more than the places), all of one tier, and
// a full squadron of mixed tiers, each also with everything bought, and the mixes found closest to a band (squadron
// upgrades; see squadsOf; the mates' room rounds up, so no count is bracketed by others), on every flight curve.test.js holds them for: its own pilot on the pulse blasters at each rank it tells
// apart (the lift to the wing's elite odds, and with your capital a Colonel's launching the anonymous rest as regulars;
// a Grand Marshal's veterans are among these cases), and each side gear's fit, each new primary held to the bands and
// each side ability at the rank that sells it (see flightsOf). None is curve.test.js's own. An escort and an intercept that bring a wing and a defend
// (objectives.js), the first two of the squadron flying each, hold them too (the pilot on the pulse blasters, as
// curve.test.js holds theirs), with the step in a step between kinds: into an escort or an intercept from a solo
// sector of its space, into a defend from a squadron's defence of every count of places, with your capital in
// it and without, the same mates flying. An unnamed wing of three is held here too; curve.test.js holds two and four. A squadron's defence and its attack cost the model
// the same (both fought against the rival's raiders), so the defence is measured and the attack checked equal. A
// squadron sector is measured on both its shapes (the boss odds design, §2): with its boss and boss-less, its last
// wave a finale, held against the boss sector it replaces (see curvekit.js holdsShapes). An objective has no boss, so one shape; the step into it from a squadron
// sector is bound by the boss shape's (a boss-less sector is never less work).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BANDS, GEAR_FITS, LAST, PRIMARY_FITS, REFERENCE_SECTOR, STOCK, armedCost, bossSoak, boughtCost, cost, defendWaves, escortWaves, finaleOf, forget, holdsBands, holdsShapes, interceptWaves, pilot, flying, inShip, ranksFor, flownBy, rankFor, sectorWaves, shapesNote, wavesOf } from './curvekit.js';
import { abilitiesOf } from '../src/sim/arsenal.js';
import { RANK_TITLES, SIDES, SIDE_IDS } from '../src/sim/sides.js';
import { rankPerks } from '../src/sim/ranks.js';
import { BORDER_FROM, fillTerritory } from '../src/sim/territory.js';
import { CAPITALS } from '../src/sim/capitalraid.js';
import { OBJECTIVES, OBJECTIVE_FROM } from '../src/sim/objectives.js';
import { SOLO, SQUADRON_WING } from '../src/sim/sectormix.js';

const sectors = Array.from({ length: LAST }, (_, i) => i + 1);
const x = (v, r) => v / r;
const squad = (role, wing, capital, platforms) => Object.freeze({ kind: 'squadron', role, wing, ...(capital ? { capital } : {}), ...(platforms ? { platforms } : {}) });
/**
 * The mixes a check of every reachable squadron (every multiset of the tiers, plain and with everything bought, up to
 * the places, both sides, with and without your capital, squadron sectors, escorts, intercepts and defends; the
 * squadron upgrades' Built section) found closest to a band, kept so the suite catches a change that moves them: a
 * rookie beside a mate with everything bought in two places (a Compact pilot's kill time), a regular or a rookie with
 * everything bought beside a veteran in three (a gunned Compact pilot's floor, a regular beside a veteran at 0.90005
 * plain), a rookie with two mates with everything bought in three, and two rookies with a veteran (a Hegemony pilot's
 * attrition); and two regulars with everything bought in three, at full trust (`'!'`, curvekit.js TRUST_FIRE): the
 * nearest a gunned Compact pilot's floor comes once your squadron trusts you (0.9007).
 */
const EDGES = [
  ['rookie', 'regular+'], ['rookie', 'rookie+'], ['regular+', 'veteran'], ['rookie+', 'veteran'],
  ['rookie', 'regular+', 'regular+'], ['rookie', 'rookie+', 'rookie+'], ['rookie', 'rookie', 'veteran'],
  ['regular+!', 'regular+!'],
];
/**
 * The squadrons of `wing` places measured: one mate up to `wing` of each tier, and `wing` of mixed tiers; the same
 * with everything bought (`'<tier>+'`, see curvekit.js MATE_FIRE: squadron upgrades); and the EDGES that fit.
 */
const squadsOf = (wing) => [
  ...['', '+'].flatMap((up) => [
    ...['rookie', 'regular', 'veteran'].flatMap((tier) => Array.from({ length: wing }, (_, i) => Array(i + 1).fill(`${tier}${up}`))),
    Array.from({ length: wing }, (_, i) => `${['veteran', 'rookie', 'regular'][i % 3]}${up}`),
  ]),
  ...EDGES.filter((mates) => mates.length <= wing),
];
const squadName = (mates) => (mates.length === 0 ? 'none' : new Set(mates).size === 1 ? `${mates.length} ${mates[0]}` : mates.join(', '));
/** Every count of places a squadron sector draws (sectormix.js SQUADRON_WING, the fewest and the most). */
const WINGS = Array.from({ length: SQUADRON_WING[1] - SQUADRON_WING[0] + 1 }, (_, i) => SQUADRON_WING[0] + i);

const fitName = (primary, fit) => [primary, fit.shield, fit.secondary, fit.ability, fit.ship].filter(Boolean).join(' + ');
/** The ranks told apart: the lowest of each by the lift to the wing's elite odds and, with your capital, by its regulars. */
const ranksBy = (capital) => Array.from({ length: RANK_TITLES.length }, (_, r) => r).filter((r) => r === 0
  || rankPerks(r).allyElites !== rankPerks(r - 1).allyElites || (capital && rankPerks(r).squadTier !== rankPerks(r - 1).squadTier));
/**
 * Every flight curve.test.js holds the bands for in a squadron sector, `{ primary, fit, rank, regulars }`: the pulse
 * blasters at each rank told apart, each side gear's fit and each new primary held to the bands (curvekit.js
 * PRIMARY_FITS) at the rank that sells it, and each side ability at its rank
 * on the stock fit; with your capital, a Colonel's and above launching the anonymous rest as regulars, but for the
 * abilities (curve.test.js holds those at the plain wing).
 */
const flightsOf = (side, capital) => {
  const regularsAt = (rank) => capital && rankPerks(rank).squadTier === 'regular';
  return [
    ...ranksBy(capital).map((rank) => ({ primary: 'pulse', fit: {}, rank, regulars: regularsAt(rank) })),
    ...GEAR_FITS[side].map(([primary, fit]) => {
      const rank = rankFor([primary, fit.shield, fit.secondary]);
      return { primary, fit, rank, regulars: regularsAt(rank) };
    }),
    ...PRIMARY_FITS[side].map((primary) => {
      const rank = rankFor([primary]);
      return { primary, fit: {}, rank, regulars: regularsAt(rank) };
    }),
    ...abilitiesOf(side).map((ability) => ({ primary: 'pulse', fit: { ability }, rank: rankFor([ability]), regulars: false })),
    ...flownBy(side).slice(1).flatMap((ship) => ranksFor(ship, ranksBy(capital)).map((rank) => ({ primary: 'pulse', fit: { ship }, rank, regulars: regularsAt(rank) }))), // the side's own ship
  ];
};

/**
 * What your capital may sell into a squadron sector of a card of `wing` places (the hangar command design, §3): never
 * past four; two plain wingmen (one with one place left), an elite from Corporal, or both; and from Sergeant a named
 * pilot of each tier in the elite's place (one of the two a sector), alone or with the fighters. A pilot answers the
 * waves as a mate of the card does, so they are modelled as one more.
 */
const boughtInto = (wing, rank) => {
  const places = SQUADRON_WING[1] - wing, elite = rank >= 1;
  const all = [{ plain: Math.min(2, places), elite: 0 }, { plain: 1, elite: 0 }, // one, with a called ship in the other place
    ...(elite ? [{ plain: 0, elite: 1 }, { plain: Math.min(2, places - 1), elite: 1 }] : [])];
  const pilots = rank >= RANK_TITLES.indexOf('Sergeant') && places > 0
    ? ['rookie', 'regular', 'veteran+'].flatMap((pilot) => [...new Set([0, Math.min(2, places - 1)])].map((plain) => ({ plain, elite: 0, pilot }))) : [];
  return [...pilots, ...all.filter((b, i) => b.plain + b.elite > 0 && b.plain >= 0 && b.plain + b.elite <= places
    && all.findIndex((o) => o.plain === b.plain && o.elite === b.elite) === i)];
};

/**
 * The ranks ships are bought at that are told apart: none (no elite), Major (the last whose perks are Corporal's, so
 * with every fit sold from the elite's first rank and a named pilot's), and Colonel (whose card launches regulars).
 */
const BUYERS = [0, RANK_TITLES.indexOf('Major'), RANK_TITLES.indexOf('Colonel')];

/**
 * When a capital in a squadron sector sells you ships (curvekit.js boughtCost), `[when, wave]`: before the first wave,
 * and as each that sells has its last ship out, or is beaten (as the next one opens).
 */
const FIRST = ['spent', -1];
const MIDWAY = [0, 1, 2].flatMap((wave) => ['out', 'spent'].map((when) => [when, wave]));
/** Every order placed before the first wave, as holdsBought takes it. */
const ARRIVING = [[FIRST, FIRST]];
/** The orders of `buy` (one of boughtInto's), in turn, as boughtCost takes them. */
const ordersOf = ({ plain, elite, pilot: hired }) => [...(hired ? [{ hired }] : elite ? [{ elite }] : []), ...(plain ? [{ plain }] : [])];
/** Who a card of `wing` places is held with: no mate, rookies, upgraded veterans, or a mix. */
const cardsOf = (wing) => [[], Array(wing).fill('rookie'), Array(wing).fill('veteran+'), ['regular', 'rookie+'].slice(0, wing)];
/** Everything sold into a card of `wing` places to someone of `ranks`: its `orders`, and which of `ranks` they are sold to. */
const soldInto = (wing, ranks) => {
  const sold = new Map();
  for (const rank of ranks) for (const buy of boughtInto(wing, rank)) {
    const key = JSON.stringify(buy);
    sold.set(key, { orders: ordersOf(buy), ranks: [...(sold.get(key)?.ranks ?? []), rank] });
  }
  return [...sold.values()];
};
const saidOf = ({ plain, elite, hired }) => (hired ? `a ${hired} hired` : elite ? 'an elite' : plain === 1 ? 'a fighter' : `${plain} fighters`);

let planned = null; // the sector the plans remembered are of (see holdsBought)
/**
 * One test: the bands on a squadron sector of `wing` places, `mates` of them your squadron's, its capital selling a
 * `rank` flying for `side` the `orders`, at each of `times` (a `[when, wave]` for each order), in every fit. The sector
 * answers as the world does (bayorders.js answeredRoom and extraShips), a pilot as a mate of the card.
 */
function holdsBought(side, { wing, rank, mates, orders, times }) {
  const territory = fillTerritory('yours', side, SIDE_IDS.find((r) => r !== side)), card = { mix: squad('defence', wing, CAPITALS[side]), mates };
  test(`the bands hold flying for the ${SIDES[side].short}: a card of ${wing} places, ${orders.map(saidOf).join(', then ')} bought ${times === ARRIVING ? 'before the first wave' : 'in or after a wave'}, as a ${RANK_TITLES[rank]}, mates ${squadName(mates)} flying`, () => {
    const sector = JSON.stringify([side, card, orders]);
    if (planned !== sector) forget(); // its plans serve every rank, and a heap holds only so many
    planned = sector;
    const ref = cost(REFERENCE_SECTOR, STOCK, { waves: sectorWaves(REFERENCE_SECTOR), boss: bossSoak(REFERENCE_SECTOR) });
    for (const at of times) for (const { primary, fit, rank: sold, regulars } of flightsOf(side, true)) {
      if (sold > rank) continue;
      const buys = orders.map((o, i) => ({ ...o, when: at[i][0], wave: at[i][1] }));
      const lift = rankPerks(rank).allyElites, colonels = regulars || rankPerks(rank).squadTier === 'regular';
      const costOf = (s, player, finale) => boughtCost(s, player, { territory, card, buys, finale }, lift, colonels);
      const stock = pilot(1, 1, side, primary, fit), maxed = pilot(5, 1, side, primary, fit), gunned = pilot(5, 5, side, primary, fit);
      const [boss, fin] = [false, true].map((finale) => ({ of: sectors.map((s) => ({ s, stock: costOf(s, stock, finale), maxed: costOf(s, maxed, finale) })), gunned: costOf(12, gunned, finale) }));
      try {
        holdsShapes(boss.of, boss.gunned, fin.of, fin.gunned, ref);
      } catch (e) {
        e.message = `bought ${at.map(([w, wave]) => `${w} ${wave + 1}`).join(', then ')}, ${fitName(primary, fit)}: ${e.message}`;
        throw e;
      }
    }
  });
}

/**
 * Registers, for a pilot flying for `side`, every squadron band again with ships bought aboard your capital before the
 * first wave (the hangar command design, §4.2 and §8): every fit at each of BUYERS, with no mate, rookies or upgraded
 * veterans in the card's places, and a mix.
 */
export function boughtBands(side) {
  for (const wing of WINGS) for (const mates of cardsOf(wing)) for (const { orders, ranks } of soldInto(wing, BUYERS)) {
    for (const rank of ranks) holdsBought(side, { wing, rank, mates, orders, times: ARRIVING });
  }
}

/**
 * Registers, for a pilot flying for `side`, the bands on a squadron sector bought into once its waves have begun: an
 * order alone, and two in either order, in one wave or two. In the suite, no mate in the card (with them all sit
 * further inside), as a Major at the times nearest the ceilings and as a Colonel at those nearest the floors; `every`:
 * each of BUYERS, with mates too, and an order alone at every time of MIDWAY.
 */
export function midwayBands(side, { every = false } = {}) {
  const [, major, colonel] = BUYERS, nearest = { [major]: [['spent', 1], ['spent', 2]], [colonel]: [['out', 0], ['out', 2]] };
  for (const wing of WINGS) for (const mates of every ? cardsOf(wing) : [[]]) for (const { orders, ranks } of soldInto(wing, every ? BUYERS : [major, colonel])) {
    if (!every && orders.some((o) => o.hired === 'regular')) continue; // between the other two tiers
    for (const order of orders.length > 1 ? [orders, [...orders].reverse()] : [orders]) for (const rank of ranks) {
      const near = nearest[rank] ?? MIDWAY, pairs = rank === colonel ? [near, [['out', 1], ['out', 2]]] : near.map((t) => [t, t]);
      holdsBought(side, { wing, rank, mates, orders: order, times: order.length > 1 ? pairs : (every ? MIDWAY : near).map((t) => [t]) });
    }
  }
}

/**
 * Registers the squadron's band tests for a pilot flying for `side`, with your capital in its sectors or without; with
 * `platforms`, your capital's defences improved twice (see curvekit.js PLATFORMS_LANDED), and only no mates, the EDGES and
 * a full squadron of upgraded veterans.
 */
export function squadronBands(side, { capital = false, platforms = false } = {}) {
  const ref = cost(REFERENCE_SECTOR, STOCK, { waves: sectorWaves(REFERENCE_SECTOR), boss: bossSoak(REFERENCE_SECTOR) });
  const rival = SIDE_IDS.find((r) => r !== side), home = capital ? CAPITALS[side] : null;
  const yours = capital ? ` with your ${home}${platforms ? ' and its gun platforms' : ''}` : '';
  const squads = (wing) => (platforms ? [[], ...EDGES.filter((mates) => mates.length <= wing), Array(wing).fill('veteran+')] : wing === 3 ? [[], ...squadsOf(wing)] : squadsOf(wing));

  test(`a squadron's defence and its attack cost the same with their boss, flying for the ${SIDES[side].short}${yours}; boss-less, their cruiser leads the attack's last wave alone`, () => {
    const p = pilot(5, 1, side), mates = ['veteran', 'veteran'];
    const defence = { territory: fillTerritory('yours', side, rival), mix: squad('defence', 2, home, platforms) };
    const attack = { territory: fillTerritory('rival1', side, rival), mix: squad('attack', 2, home, platforms) };
    assert.deepEqual(armedCost(12, p, attack, 0, false, mates), armedCost(12, p, defence, 0, false, mates));
    const [theirs, ours] = [attack, defence].map((h) => armedCost(12, p, finaleOf(h), 0, false, mates));
    assert.notDeepEqual(theirs, ours); // so each is held to the bands by itself, below
  });

  for (const wing of WINGS) for (const mates of squads(wing)) {
    const held = { territory: fillTerritory('yours', side, rival), mix: squad('defence', wing, home, platforms) };
    const attack = finaleOf({ territory: fillTerritory('rival1', side, rival), mix: squad('attack', wing, home, platforms) }); // with its boss it is the defence's (above)
    test(`the bands hold flying for the ${SIDES[side].short} in a squadron sector of ${wing} places${yours}, mates ${squadName(mates)} flying, on every fit at its ranks, its boss sectors and its boss-less ones`, (t) => {
      for (const { primary, fit, rank, regulars } of flightsOf(side, capital)) {
        const lift = rankPerks(rank).allyElites;
        const stock = pilot(1, 1, side, primary, fit), maxed = pilot(5, 1, side, primary, fit), gunned = pilot(5, 5, side, primary, fit);
        const shaped = (h) => sectors.map((s) => ({ s, stock: armedCost(s, stock, h, lift, regulars, mates), maxed: armedCost(s, maxed, h, lift, regulars, mates) }));
        const of = shaped(held), fin = shaped(finaleOf(held));
        const g = armedCost(12, gunned, held, lift, regulars, mates), gf = armedCost(12, gunned, finaleOf(held), lift, regulars, mates);
        t.diagnostic(`${fitName(primary, fit)} as a ${RANK_TITLES[rank]}: ${shapesNote(of, g, fin, gf, ref)}`);
        holdsShapes(of, g, fin, gf, ref);
        holdsShapes(of, g, shaped(attack), armedCost(12, gunned, attack, lift, regulars, mates), ref);
      }
    });
  }

  if (capital) return; // an escort, a defend and an intercept have no capital of yours
  const wing = OBJECTIVES.escort.wing;
  const flown = flownBy(side).flatMap((ship) => ranksFor(ship, ranksBy(false)).map((rank) => [ship, rank]));
  for (const slot of ['rival1', 'open']) for (const [ship, rank] of flown) for (const mates of squadsOf(wing)) {
    const held = { territory: fillTerritory(slot, side, rival), mix: Object.freeze({ kind: 'escort', wing }) };
    const lift = rankPerks(rank).allyElites;
    test(`the bands hold over an escort flying for the ${SIDES[side].short}${inShip(ship)} in ${slot === 'open' ? 'open space' : `${SIDES[rival].short} space`}, mates ${squadName(mates)} flying, as a ${RANK_TITLES[rank]}`, (t) => {
      const stock = flying(ship, 1, 1, side), maxed = flying(ship, 5, 1, side), gunned = flying(ship, 5, 5, side);
      const of = sectors.map((s) => {
        const waves = escortWaves(s, { held, lift, mates });
        return { s, waves, stock: cost(s, stock, { waves, boss: 0 }), maxed: cost(s, maxed, { waves, boss: 0 }) };
      });
      const g = cost(12, gunned, { waves: of[11].waves, boss: 0 });
      t.diagnostic(`sector 12: attrition ${x(of[11].maxed.attrition, ref.attrition).toFixed(3)}×, kill time ${x(of[11].maxed.killTime, ref.killTime).toFixed(3)}×, gunned ${x(g.attrition, ref.attrition).toFixed(3)}×`);
      holdsBands(of, g, ref);
      const solo = { ...held, mix: SOLO };
      for (let s = Math.max(7, OBJECTIVE_FROM); s <= LAST; s++) {
        const before = cost(s - 1, maxed, { waves: wavesOf(s - 1, STOCK.kind, solo), boss: 0 }).attrition;
        assert.ok(of[s - 1].maxed.attrition / before <= BANDS.kinds, `sector ${s}: a wall from solo (${((of[s - 1].maxed.attrition / before - 1) * 100).toFixed(1)}%)`);
      }
    });
  }

  const spaceName = (slot) => (slot === 'open' ? 'open space' : slot === 'border' ? 'a border' : `${SIDES[rival].short} space`);
  for (const slot of ['rival1', 'border', 'open']) for (const [ship, rank] of flown) for (const mates of squadsOf(OBJECTIVES.intercept.wing)) {
    const held = { territory: fillTerritory(slot, side, rival), mix: Object.freeze({ kind: 'intercept', wing: OBJECTIVES.intercept.wing }) };
    const lift = rankPerks(rank).allyElites, from = slot === 'border' ? BORDER_FROM : 6;
    test(`the bands hold over an intercept flying for the ${SIDES[side].short}${inShip(ship)} in ${spaceName(slot)}, mates ${squadName(mates)} flying, as a ${RANK_TITLES[rank]}`, (t) => {
      const stock = flying(ship, 1, 1, side), maxed = flying(ship, 5, 1, side), gunned = flying(ship, 5, 5, side);
      const of = sectors.map((s) => {
        const waves = interceptWaves(s, { held, lift, mates });
        return { s, waves, stock: cost(s, stock, { waves, boss: 0 }), maxed: cost(s, maxed, { waves, boss: 0 }) };
      });
      const g = cost(12, gunned, { waves: of[11].waves, boss: 0 });
      t.diagnostic(`sector 12: attrition ${x(of[11].maxed.attrition, ref.attrition).toFixed(3)}×, kill time ${x(of[11].maxed.killTime, ref.killTime).toFixed(3)}×, gunned ${x(g.attrition, ref.attrition).toFixed(3)}×`);
      holdsBands(of, g, ref, from);
      const solo = { ...held, mix: SOLO };
      for (let s = Math.max(7, OBJECTIVE_FROM, from + 1); s <= LAST; s++) {
        const before = cost(s - 1, maxed, { waves: wavesOf(s - 1, STOCK.kind, solo), boss: 0 }).attrition;
        assert.ok(of[s - 1].maxed.attrition / before <= BANDS.kinds, `sector ${s}: a wall from solo (${((of[s - 1].maxed.attrition / before - 1) * 100).toFixed(1)}%)`);
      }
    });
  }

  const defend = { territory: fillTerritory('yours', side, rival), mix: Object.freeze({ kind: 'defend', wing: OBJECTIVES.defend.wing }) };
  for (const [ship, rank] of flown) for (const mates of squadsOf(OBJECTIVES.defend.wing)) {
    const lift = rankPerks(rank).allyElites;
    test(`the bands hold over a defend flying for the ${SIDES[side].short}${inShip(ship)} in your space, mates ${squadName(mates)} flying, as a ${RANK_TITLES[rank]}`, (t) => {
      const stock = flying(ship, 1, 1, side), maxed = flying(ship, 5, 1, side), gunned = flying(ship, 5, 5, side);
      const of = sectors.map((s) => {
        const waves = defendWaves(s, { held: defend, side, lift, mates });
        return { s, waves, stock: cost(s, stock, { waves, boss: 0 }), maxed: cost(s, maxed, { waves, boss: 0 }) };
      });
      const g = cost(12, gunned, { waves: of[11].waves, boss: 0 });
      t.diagnostic(`sector 12: attrition ${x(of[11].maxed.attrition, ref.attrition).toFixed(3)}×, kill time ${x(of[11].maxed.killTime, ref.killTime).toFixed(3)}×, gunned ${x(g.attrition, ref.attrition).toFixed(3)}×`);
      holdsBands(of, g, ref);
      for (const places of WINGS) for (const cap of [null, CAPITALS[side]]) {
        const before = { ...defend, mix: squad('defence', places, cap) };
        for (let s = Math.max(7, OBJECTIVE_FROM); s <= LAST; s++) {
          const step = of[s - 1].maxed.attrition / cost(s - 1, maxed, { waves: wavesOf(s - 1, STOCK.kind, before, lift, false, mates), boss: 0 }).attrition;
          assert.ok(step <= BANDS.kinds, `sector ${s}: a wall from a squadron's defence of ${places} places${cap ? ` with your ${cap}` : ''} (${((step - 1) * 100).toFixed(1)}%)`);
        }
      }
    });
  }
}
