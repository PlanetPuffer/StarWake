// The route screen's words and its one rule, apart from the page: what each card and the warp shop say, and that
// no card can be chosen and nothing bought until the cards have faded in (so a click or key held over from the gate
// does nothing).
import { ENVIRONMENT_NAMES } from '../gen/scene.js';
import { GAS } from '../gen/terrain.js';
import { BOSS_NAMES, CAPITAL_NAMES } from './hud.js';
import { TWISTS, bountyFor } from '../sim/twists.js';
import { SIDES } from '../sim/sides.js';
import { ITEMS, itemFor } from '../sim/arsenal.js';
import { isSquadron } from '../sim/sectormix.js';
import { isObjective, objectiveBonus } from '../sim/objectives.js';
import { CONVOY_SIZE } from '../sim/escort.js';
import { capitalOf } from '../sim/yourcapital.js';
import { battleDesign } from '../sim/battle.js';
import { battlePay, bossPay } from '../sim/bosspay.js';
import { FRONT_WORDS, frontPay } from '../sim/fronts.js';
import { INCURSION_PAY, bloomHeld, rogueHeld } from '../sim/territory.js';
import { BASE_NAME } from '../sim/base.js';
import { landsBy, podSidesText } from './basemodel.js';
import { SIZES, attackPay, knownOf, seenSooner } from '../sim/baseattack.js';
import { scoreText, signedText } from './figures.js';

/** Seconds from the warp until the cards have faded in and can be chosen… */
export const ROUTE_DELAY = 1.5;
/** …and when they come up again, after a visit to your base. */
export const AGAIN_DELAY = 0.6;
/** Your base on the map, beside a route's cards: no sector, so no card of the route's. No one's ground holds it. */
export const BASE_CARD = Object.freeze({ yourBase: true, territory: Object.freeze({ kind: 'none', sides: Object.freeze([]) }) });

/** …and while an attack on it is offered (`attack`, baseattack.js attackCard): choosing it is to defend it. `base` is yours as the run has it. */
export const defendCard = (attack, base) => ({ ...BASE_CARD, attack, known: knownOf(base, attack.fight) });

/** What an attack known as `known` (baseattack.js) is called. */
export const attackName = ({ size, space }) => `${SIZES[size][space ? 'over' : 'name']} ${BASE_NAME}`;

/** `known` of an attack (baseattack.js knownOf), after who: how many come and where the first of each wave lands, in turn, or the first of the Bloom's pods fall, all at once, the outpost some go for and whether their cruiser fires on your satellite first, or the Crescent charges it; '' for none. */
export function attackText({ by, size, drops, from, post, sat }) {
  const where = from && (by === 'bloom' ? `the first on ${from.length < 4 ? 'the ' : ''}${podSidesText(from)}` : `${SIZES[size].light ? 'landing' : 'the first of each wave landing'} ${from.join(', then ')}`);
  return [drops && `${drops} ${landsBy(by)}`, where, post && `raiders for the ${post} outpost`, sat && (by === 'bloom' ? 'the Crescent will fire on the satellite' : 'their cruiser for the satellite first')].filter(Boolean).join(', ');
}

/** What the warp to sector `sector` says of an attack on your base: one offered now (`card`, a defendCard), one your Radar station sees coming after it, or null. */
export function warningOf({ card, base, run, sector }) {
  if (card.known) return { by: card.known.by, text: [`The ${SIDES[card.known.by].short} is coming for ${BASE_NAME}${card.known.space ? ', in space' : card.known.both ? ', above and below' : ''}`, attackText(card.known)].filter(Boolean).join(' · ') };
  const by = base && seenSooner(base, run, sector);
  return by ? { by, text: `The ${SIDES[by].short} is coming for ${BASE_NAME} after the next sector` } : null;
}

/** What a card's twist pays, as its reward line; null for no such line. */
function rewardLine(twist, sector) {
  if (twist === 'bounty') return { kind: 'reward', text: `REWARD · ${bountyFor(sector)} CREDIT BOUNTY` };
  const { reward } = TWISTS[twist];
  return reward !== 0 ? { kind: 'reward', text: `REWARD · ${signedText(reward)}% CREDITS` } : null;
}

/** A side's name on a card: the short name, or the rogues' (an NPC side, not in SIDES). */
const NPC_NAMES = Object.freeze({ rogue: 'ROGUES' });
const sideName = (side) => NPC_NAMES[side] ?? SIDES[side].short.toUpperCase();

/** Who holds a sector (see territory.js), in words: your space, a rival's, a border's two sides, or open space. */
function holderText({ kind, sides }) {
  if (kind === 'yours') return 'YOUR SPACE';
  return kind === 'rival' ? `${sideName(sides[0])} SPACE` : kind === 'border' ? `BORDER · ${sides.map(sideName).join(' AND ')}` : 'OPEN SPACE · ROGUES';
}

/** What an objective's sector is called where its kind is no name for it (the story's last boss is never named before it is won: ui/mystery.js); and the kinds whose wing flies with you and guards nothing. */
const KIND_NAMES = Object.freeze({ lastwatch: 'LAST WATCH', starwake: 'THE GATE' }), WITH_YOU = Object.freeze(['intercept', 'standoff', 'starwake']);

/**
 * Who holds a card's sector and its mix (see sectormix.js), as its lines: a solo sector's holder and SOLO (kind
 * 'territory'); a squadron's holder, attack or defence (kind 'squadron'), and its wing: in a defence with who attacks
 * your space (kind 'attacker', a threat), in an attack on its own (kind 'wing', your allies); an objective's holder and
 * kind (kind 'objective'), and its wing when it brings one (kind 'wing'): guarding its charge (an escort's convoy, a
 * defend's station), or flying with you (an intercept's, which leaves the courier to you); and your side's capital
 * when it is there (kind 'yourcapital', see yourcapital.js).
 */
function holderLines(territory, mix) {
  if (isObjective(mix)) {
    const kind = { kind: 'objective', text: `${holderText(territory)} · ${KIND_NAMES[mix.kind] ?? mix.kind.toUpperCase()}${mix.again ? ' AGAIN' : ''}` };
    const wing = WITH_YOU.includes(mix.kind) ? `${mix.wing} ${mix.wing === 1 ? 'WINGMAN FLIES' : 'WINGMEN FLY'} WITH YOU` : `${mix.wing} WINGMEN GUARD THE ${CHARGE[mix.kind]}`;
    return mix.wing > 0 ? [kind, { kind: 'wing', text: wing }] : [kind];
  }
  if (!isSquadron(mix)) return [{ kind: 'territory', text: `${holderText(territory)} · SOLO` }];
  if (mix.duel) { // your wing's places against their ships (see duel.js)
    return [
      { kind: 'squadron', text: `${holderText(territory)} · SQUADRON DUEL` },
      { kind: 'wing', text: `${mix.wing} OF YOURS AGAINST ${mix.duel.theirs} OF THEIRS` },
    ];
  }
  const defence = mix.role === 'defence', home = mix.wing === 0; // a Bloom pilot's home sector flies no navy wing
  const attacker = `${sideName(territory.sides[0])} ATTACKS`;
  const wing = defence
    ? { kind: 'attacker', text: home ? attacker : `${attacker} · ${mix.wing} WINGMEN` }
    : { kind: 'wing', text: `${mix.wing} WINGMEN FLY WITH YOU` };
  const capital = capitalOf(mix);
  const sector = home ? 'HOME DEFENCE' : `SQUADRON · ${defence ? 'DEFENCE' : 'ATTACK'}`;
  return [
    { kind: 'squadron', text: `${holderText(territory)} · ${sector}` }, wing,
    ...(capital ? [{ kind: 'yourcapital', text: `YOUR CAPITAL · ${CAPITAL_NAMES[capital]} · ${capital === 'hiveark' ? 'MAW' : 'HANGAR BAY'}` }] : []),
  ];
}

/**
 * A fleet battle's card's lines (see battleroute.js): marked as one, naming the rival, then whose space it is fought in
 * with your side's capital and fleet, and its hangar bay.
 */
const battleLines = (territory, { rival }) => [
  { kind: 'battle', text: `FLEET BATTLE · AGAINST ${sideName(rival)}` },
  { kind: 'territory', text: `${holderText(territory)} · YOUR CAPITAL AND FLEET WITH YOU` },
  { kind: 'yourcapital', text: 'HANGAR BAY' },
];

/**
 * A Bloom incursion's lines (the incursion design, §1; see territory.js): what it is and that it is dangerous, then what
 * clearing it pays over an ordinary sector. Standing is a side's alone (`aligned`), and a capital raid there pays its
 * ship's pay over too.
 */
function incursionLines(card, aligned) {
  const over = [`+${Math.round(100 * (INCURSION_PAY - 1))}% CLEAR BONUS`, ...(card.capital ? ['SHIP PAY'] : []), ...(aligned ? ['STANDING'] : [])];
  const list = over.length > 1 ? `${over.slice(0, -1).join(', ')} AND ${over.at(-1)}` : over[0];
  return [{ kind: 'incursion', text: 'BLOOM INCURSION · DANGEROUS' }, { kind: 'reward', text: `REWARD · ${list}` }];
}

/** Rogue space's lines (roguecard.js) in place of who holds it and its sky: what it is and that it is harder, what is there and who leaves you be, and what it pays over. */
const ROGUE_LINES = Object.freeze([
  { kind: 'rogue', text: 'ROGUE SPACE · HARDER THAN MOST' }, { kind: 'environment', text: 'GREAT SHIPS CUT UP FOR SCRAP' },
  { kind: 'environment', text: 'LET THE CREWS BE AND THEY LET YOU BE' }, { kind: 'reward', text: 'REWARD · A BOUNTY ON EVERY ROGUE' },
]);

/** What each objective puts at stake (and an escort's or a defend's wing guards), as a card says it. */
const CHARGE = { escort: 'CONVOY', defend: 'STATION', intercept: 'COURIER', beacon: 'TENDER', wound: 'LIVING HULL', standoff: 'PEACE', lastwatch: 'LAST BEACON' };

/**
 * What a card's sector ends in: its boss and what it pays (see bosspay.js bossPay), or with none (the boss odds design,
 * §5) its elite-led final wave, or a planet's its surface or the battle on it (fronts.js) and the most it pays; a capital raid's ship, a fleet battle's rival capital and what winning pays (see
 * bosspay.js battlePay), or an objective's stake (an escort's convoy, a defend's station or an intercept's courier, and
 * its bonus).
 */
function bossLine(card, sector) {
  if (card.mix?.duel) return { kind: 'finale', text: 'ENDS WHEN A SQUADRON BREAKS' };
  if (card.capital) return { kind: 'capital', text: `CAPITAL SHIP · ${CAPITAL_NAMES[card.capital]}` };
  if (card.battle) return { kind: 'capital', text: `RIVAL CAPITAL · ${CAPITAL_NAMES[battleDesign(card.battle.rival)]} · ${scoreText(battlePay(sector))} CREDITS TO WIN` };
  if (card.mix?.gate) return { kind: 'boss', text: `BOSS · ${BOSS_NAMES.greatgate} · ${scoreText(bossPay('greatgate', sector) + objectiveBonus(sector))} CREDITS` };
  if (isObjective(card.mix)) {
    const what = card.mix.kind === 'escort' ? `${CONVOY_SIZE} FREIGHTERS` : `THE ${CHARGE[card.mix.kind]}`;
    return { kind: 'stake', text: `${what} · ${scoreText(objectiveBonus(sector))} CREDITS AT STAKE` };
  }
  if (card.front) {
    const { role, hired } = card.front, pays = hired ? `THE ${sideName(hired)} PAYS ` : '';
    return { kind: 'front', text: `FRONT LINE: ${FRONT_WORDS[role].toUpperCase()} · ${pays}UP TO ${scoreText(frontPay(sector))} CREDITS` };
  }
  if (!card.boss) return card.planet ? { kind: 'surface', text: 'NO BOSS · ENDS ON THE SURFACE' } : { kind: 'finale', text: 'NO BOSS · ELITE-LED FINAL WAVE' };
  return { kind: 'boss', text: `BOSS · ${BOSS_NAMES[card.boss]} · ${scoreText(bossPay(card.boss, sector))} CREDITS` };
}

/** How a planet card opens (its flow, the boss odds design §4), as its planet line ends: '' for a card without one. */
function openingText(n) {
  if (n === undefined || n === null) return '';
  return n === 0 ? ' · STRAIGHT DOWN' : ` · ${n} WAVE${n === 1 ? '' : 'S'}, THEN DOWN`;
}

/**
 * A card's lines for sector `sector`, one per thing it tells: who holds it (a fleet battle's, that it is one), its
 * environment, its planet (a planet sector only), its boss and its pay or its final wave (or, on a capital raid's card, its capital ship, which comes
 * in the boss's place; on a fleet battle's, the rival's capital and what winning pays; on an objective's, what is at
 * stake, its objective bonus: see objectives.js), and its twist and what the twist pays (a
 * twisted card only; a salvage field pays nothing more). A Bloom incursion's opens with its own two lines in place of who
 * holds it (see incursionLines), for a pilot with a side (`aligned`) or none; rogue space's with ROGUE_LINES, its sky among them. Your base's say what a visit is, or under attack what defending it is.
 */
export function cardLines(card, sector, aligned = true) {
  if (card.known) {
    const { known } = card;
    return [
      { kind: 'attacker', text: `${attackName(known).toUpperCase()} · ${sideName(known.by)}` }, { kind: 'environment', text: `${known.space ? 'IN SPACE' : known.both ? 'ABOVE AND BELOW' : 'ON THE GROUND'} · ABOUT ${known.minutes} MINUTES` }, ...(known.drops ? [{ kind: 'environment', text: attackText(known).toUpperCase() }] : []),
      { kind: 'reward', text: `${scoreText(attackPay(sector, known.size))} CREDITS TO HOLD IT` }, { kind: 'attacker', text: 'ITS TOWER FALLS, THE RUN IS OVER' },
      { kind: 'environment', text: 'GO ELSEWHERE AND IT FIGHTS ALONE' },
    ];
  }
  if (card.yourBase) return [{ kind: 'holder', text: 'YOUR BASE' }, { kind: 'environment', text: 'BUILD, FIX, MEND THE HULL' }, { kind: 'environment', text: 'THEN BACK TO THESE CHOICES' }];
  const reward = card.twist ? rewardLine(card.twist, sector) : null;
  return [
    ...(rogueHeld(card.territory) ? ROGUE_LINES : [...(card.battle ? battleLines(card.territory, card.battle) : bloomHeld(card.territory) ? incursionLines(card, aligned) : holderLines(card.territory, card.mix)), { kind: 'environment', text: ENVIRONMENT_NAMES[card.environment].toUpperCase() }]),
    ...(card.planet ? [{ kind: 'planet', text: `${card.biome === 'alien' && isSquadron(card.mix) && card.mix.wing === 0 ? 'YOUR GROUND · DEFEND THE NESTS' : `PLANET · ${card.biome === GAS ? 'GAS GIANT' : card.biome.toUpperCase()}`}${openingText(card.spaceWaves)}` }] : []),
    bossLine(card, sector),
    ...(card.twist ? [{ kind: 'twist', text: TWISTS[card.twist].name }] : []),
    ...(reward ? [reward] : []),
  ];
}

/**
 * The warp shop's wallet line (see warpshop.js walletOf): the total, then the bank and what this run has earned, with a
 * minus once the run has spent more than it earned.
 */
export function walletText({ bank, run, total }) {
  return `CREDITS ${scoreText(total)} · BANK ${scoreText(bank)} + THIS RUN ${run < 0 ? signedText(run) : scoreText(run)}`;
}

/** Why an offer can't be bought, as its button says it (see warpshop.js offerRefusal). */
const REFUSALS = { credits: 'NOT ENOUGH CREDITS', full: 'CARRY FULL', slots: 'NO FREE SLOT', unknown: 'NOT ON OFFER' };

/**
 * An offer's words (see warpshop.js warpShop): its `name`, its `price`, how many you carry (`held`, null for none)
 * and why it can't be bought now (`refusal`, null when it can).
 */
export function offerText({ id, price, held, reason }, side = null) {
  return {
    name: itemFor(id, side).name.toUpperCase(), price: scoreText(price), held: held > 0 ? `CARRYING ${held}` : null,
    refusal: reason ? REFUSALS[reason] : null,
  };
}

/**
 * The choice between `cards`: `tick(dt)` with the time on the screen; `open()` while the screen takes a choice or a
 * purchase, from `delay` until a card is chosen; `choose(i)` the card picked, or null while it is not open or for
 * no such card.
 */
export function createRouteState(cards, delay = ROUTE_DELAY) {
  let shown = 0;
  let chosen = false;
  const open = () => !chosen && shown >= delay;
  return {
    tick(dt) { shown += dt; },
    open,
    choose(i) {
      if (!open() || !cards[i]) return null;
      chosen = true;
      return cards[i];
    },
  };
}
