// Messages in flight (docs/superpowers/specs/2026-12-21-run-over-and-messages-design.md, Part 2). What the game says
// has five homes: a card in the centre for a chapter or a danger, warnings under the reticle for what is on you now,
// kit notes on the line over the flight deck for your own gear, the status line for what to do here, and a log at the bottom left
// for what happened: the pilots' voices, with the news above them. `messageFor` says where an event's words go, and the
// board holds what is showing, stepped by dt; hud.js draws it. Pure.
//
// The one way in is `hud.show(message)`: a message is `{ centre?, news?, kit?, reticle?, boss?, voice?, say? }` (`say`:
// read out and not shown). A pilot's
// line on the radio is a `callout` event through `messageFor` like any other: `{ what, id, name, text }`, and optionally
// `side`, `foe`, `rival`, `talk: { id, last }`, `hail` (the centre first, then the voices) and `echo` (the Bloom's, under
// the lost pilot's name). A recording out of a satellite (the story's, sim/voyage.js) is in the voices too, with a mark of
// its own.
import { ITEMS, itemFor } from '../sim/arsenal.js';
import { SHIPS } from '../sim/progress.js';
import { SIDES } from '../sim/sides.js';
import { TWISTS } from '../sim/twists.js';
import { encounterFacts } from '../sim/encounterfacts.js';
import { repairName } from '../sim/battlerepairs.js';
import { BAY, ENGINE, NODE, STEPS, sectionOf, sectionWord, stepsOf } from '../sim/capitalraid.js';
import { isSquadron } from '../sim/sectormix.js';
import { homeGround } from '../sim/territory.js';
import { NEMESIS, TRUST } from '../sim/story.js';
import { CALLS, URGENT, nameOf } from '../sim/radio.js';
import { HAIL_TIME, RIVAL_CALLS } from '../sim/voices/rivals.js';
import { DEFEND_TIME } from '../sim/defend.js';
import { INTERCEPT_TIME } from '../sim/intercept.js';
import { PLAY_TIME } from '../sim/voyage.js';
import { RECORDINGS, headOf } from '../sim/voyagewords.js';
import { ENVIRONMENT_NAMES } from '../gen/scene.js';
import { SIDE_MARKS, markKey } from './sidemarks.js';

export const BOSS_NAMES = { carrier: 'CARRIER', dreadnought: 'DREADNOUGHT', arsenal: 'ARSENAL', leviathan: 'LEVIATHAN', ringfort: 'RINGFORT', stormfort: 'STORM FORT', maelstrom: 'MAELSTROM', ovarch: 'OVARCH', ironmaw: 'IRONMAW', prism: 'PRISM' };
/** A capital ship's name as the HUD says it (see gen/capitalplan.js). */
export const CAPITAL_NAMES = { meridian: 'MERIDIAN CARRIER', bastion: 'BASTION', hiveark: 'HIVE-ARK' };
/** The counts a capital raid's cards say in words. */
export const COUNT_WORDS = Object.freeze({ 2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six', 7: 'seven', 8: 'eight', 9: 'nine', 10: 'ten' });
/** What a boss's next phase changes, said on its bar; its first, if it has a word for that, as it arrives. */
export const BOSS_PHASE_NOTES = {
  carrier: { 2: 'ITS BAYS ARE OPEN', 3: 'ITS HULL IS BARE' },
  dreadnought: { 1: 'BREAK ITS ARMOUR', 2: 'RACKS ON ITS SPINE', 3: 'ITS BEAM IS OUT' },
  leviathan: { 2: 'ENRAGED', 3: 'COILING' },
  ringfort: { 2: 'RINGS ACCELERATING', 3: 'SOWING MINES' },
  maelstrom: { 2: 'PULL SURGING', 3: 'COLLAPSE' },
  ovarch: { 2: 'CLUTCH SWELLING', 3: 'CARAPACE SHED' },
  ironmaw: { 2: 'RAIL OVERCHARGED', 3: 'JAWS UNLOCKED' },
  prism: { 2: 'LANCE DOUBLING', 3: 'SHATTERING' },
  arsenal: { 2: 'TORPEDOES LOADED', 3: 'DOORS JAMMED OPEN' },
};

/** What the bar says as `role`'s stage `phase` begins: nothing for a boss with no word for it. */
function stageNote(role, phase) {
  const text = BOSS_PHASE_NOTES[role]?.[phase];
  return text ? { boss: { text, seconds: 3 } } : null;
}

/** A score as the HUD and the screens print it, grouped in thousands. */
export const scoreText = (n) => n.toLocaleString('en-US');
/** An amount with its sign: +1,140, or −300 with a true minus. */
export const signedText = (n) => `${n < 0 ? '−' : '+'}${scoreText(Math.abs(n))}`;

/** `seconds` as the HUD's clock, rounded up: '2:30', '0:07'. */
export const clock = (seconds) => {
  const s = Math.max(0, Math.ceil(seconds - 1e-9));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** Where a sector is: its environment, or on a surface its biome. */
export function placeLabel(sim) {
  return (sim.terrain ? `${sim.terrain.plan.biome} surface` : ENVIRONMENT_NAMES[sim.plan.environment]).toUpperCase();
}

/** A side's short name. */
const shortName = (side) => SIDES[side]?.short ?? side;

/** The longest a centre card's head, a danger's and its line under may be. */
export const HEAD_MAX = 18, DANGER_MAX = 20, UNDER_MAX = 44;

/** A card's weight: a heavier one replaces what is up at once. A hail yields to every turning point of the fight. */
const CHAPTER = 1, HAIL = 1.5, TURNING = 2, DANGER = 3, DEATH = 4;
/** Seconds a card stays up: a chapter or a turning point, a hail, a danger (your death stays). */
const CARD_TIME = 2.5, DANGER_TIME = 1.8;
/** A hail's words stay this long at least, however late they reach its card. */
const WORDS_TIME = 2.5;

const chapter = (head, more) => ({ head, style: 'chapter', weight: CHAPTER, seconds: CARD_TIME, ...more });
const turning = (head, more) => chapter(head, { weight: TURNING, ...more });
const danger = (head, more) => ({ head, style: 'danger', weight: DANGER, seconds: DANGER_TIME, ...more });
/** A danger's card for what ship `id` is winding up: it goes when that ship dies. */
const windUp = (sim, id, head, more) => danger(head, { still: () => sim.enemies.some((e) => e.id === id && e.alive), ...more });

/**
 * A line of news: `tone` colours its edge ('good', 'bad', 'money' or 'plain'); the same `key` again within its time
 * joins it, `join(values)` wording the lot (the newest text without one). `ends` a goal, or is one come up mid-fight: read out.
 */
const news = (tone, text, more) => ({ key: text, tone, text, ...more });
/** A boss's big attack on a wingman (`mate`, see sim/bossquarry.js): one line in the comms, the newest in its place, nothing in your way. */
const onMate = (ev, sim, what) => {
  const callsign = sim.wing.find((w) => w.id === ev.mate)?.callsign;
  return callsign ? { news: news('plain', `${what} ON ${callsign}`, { key: 'on a wingman' }) } : null;
};
const kit = (text, more) => ({ key: text, text, ...more });

/** The first plate and the first platform your capital loses in a battle (see capitalguard.js), by role. */
const GUARDS_LOST = Object.freeze({ shieldplate: 'OUR CAPITAL LOST A SHIELD PLATE', gunplatform: 'OUR CAPITAL LOST A GUN PLATFORM' });

/** What a distress call says: as it comes, when its freighter jumps clear with its pay, and when it is lost. */
export function distressText(ev) {
  if (ev.type === 'distress') return 'DISTRESS CALL · PROTECT THE FREIGHTER';
  if (ev.type === 'freighterSafe') return `FREIGHTER SAFE · +${ev.credits} CREDITS`;
  return 'FREIGHTER LOST';
}

/**
 * What an escort says (see escort.js): each convoy freighter through (convoySafe) or lost (a freighterLost with the
 * convoy's `left`), and the convoy decided, through with how many saved or lost with what that costs (see
 * objectives.js settleObjective).
 */
export function escortText(ev) {
  switch (ev.type) {
    case 'convoySafe': return `FREIGHTER THROUGH · ${ev.saved}/${ev.total}`;
    case 'freighterLost': return `FREIGHTER LOST · ${ev.left} LEFT`;
    case 'convoyThrough': return `CONVOY THROUGH · ${ev.saved}/${ev.total} SAVED`;
    default: return 'CONVOY LOST · NO BONUS · KILL PAY HALVED';
  }
}

/**
 * What a defend says (see defend.js): the station warning as its health falls past a share (stationWarn), and the
 * defend decided, held (the timer out with it standing) or lost with what that costs (see objectives.js settleObjective).
 */
export function defendText(ev) {
  switch (ev.type) {
    case 'stationWarn': return `STATION AT ${Math.round(100 * ev.share)}%`;
    case 'stationHeld': return 'STATION HELD';
    default: return 'STATION LOST · NO BONUS · KILL PAY HALVED';
  }
}

/**
 * What an intercept says (see intercept.js) as it is decided, the courier down or away with what that costs (see
 * objectives.js settleObjective).
 */
export const interceptText = (ev) => (ev.type === 'courierDown' ? 'COURIER DOWN' : 'COURIER ESCAPED · NO BONUS · KILL PAY HALVED');

/**
 * What a rider's doings on a wingman say (see the world's latchOn, release and fuseHost): taken (shoot the rider off),
 * freed, or lost for good. Null for one on you (the reticle warns while it holds on) or on any other ship.
 */
export function riderText(ev) {
  if (!ev.callsign) return null;
  if (ev.type === 'riderLatch') return `${ev.callsign} TAKEN · SHOOT THE RIDER OFF`;
  if (ev.type === 'riderFree') return `${ev.callsign} FREED`;
  if (ev.type === 'riderFuse') return `${ev.callsign}${ev.name ? ` · ${ev.name.toUpperCase()}` : ''} LOST TO THE BLOOM`;
  return null;
}

/**
 * What a waking wreck's event says (see the world's beginClaim, rise and stopClaim): a claim begun (a wingman's by its
 * callsign), a wreck risen, a claim your side stopped; null for one stopped by anything else (a rival's fire, its
 * wreck gone from under it).
 */
export function wakeText(ev) {
  if (ev.type === 'wakeClaim') return `${ev.callsign ? `${ev.callsign}'S ` : ''}WRECK WAKING · SHOOT THE GROWTH`;
  if (ev.type === 'wakeRise') return 'WRECK WOKEN';
  if (ev.type === 'wakeStop') return ev.by === 'player' || ev.by === 'wing' ? 'WAKE STOPPED' : null;
  return null;
}

/** The message for one consumable of `id` dropped or delivered to you, and whether it was `stowed` for the stock. */
export const supplyText = (id, stowed, side = null) => `+1 ${itemFor(id, side).name.toUpperCase()}${stowed ? ' · TO STOCK' : ''}`;

/** A consumable as a kit note: two of a kind while it is up say so. */
function supplyNote(id, stowed, side) {
  const text = supplyText(id, stowed, side);
  return kit(text, { value: 1, join: (n) => text.replace('+1', `+${n}`) });
}

/** What a `pickup` event's note says: a consumable's, a patch's, or a chip's, with the credits it paid (summed while up). */
export function pickupNote(ev, side = null) {
  if (ev.kind === 'consumable') return supplyNote(ev.item, ev.stowed, side);
  if (ev.kind === 'seed') return kit(`${ev.item.toUpperCase()} SEED TAKEN`);
  if (ev.kind === 'hull') return kit('HULL PATCHED');
  return kit(`+${ev.credits} CREDITS`, { key: 'credits', value: ev.credits, join: (n) => `+${n} CREDITS` });
}

/** What a refused use (`consumableRefused`'s reason) says. */
const REFUSALS = { none: 'NO CONSUMABLES CARRIED', hull: 'HULL FULL', shield: 'SHIELD FULL', overcharge: 'OVERCHARGE RUNNING', scan: 'SCAN RUNNING',
  wing: 'WING ALREADY OUT', full: 'WING FULL · NO ROOM', phase: 'NO WING NOW', decoy: 'DECOY OUT',
};

const SPORE_REFUSALS = { wing: 'SPORES ALREADY OUT', phase: 'NO SPORES NOW' };

/** The message a consumable's use or refusal shows: what it gave (hull, shield, or the seconds it runs), or why not. */
export function consumableText(ev, side = null) {
  const name = ev.id ? itemFor(ev.id, side).name.toUpperCase() : '';
  if (ev.type === 'consumableRefused') return ev.reason === 'out' ? `${name} · NONE LEFT` : (side === 'bloom' && SPORE_REFUSALS[ev.reason]) || REFUSALS[ev.reason];
  if (ev.id === 'repairkit') return `${name} · +${Math.round(ev.amount)} HULL`;
  if (ev.id === 'shieldcell') return `${name} · +${Math.round(ev.amount)} SHIELD`;
  if (ev.id === 'beacon') return `${side === 'bloom' ? 'SPORES OUT' : 'WING ON STATION'} · ${Math.round(ev.amount)} S`;
  return `${name} · ${Math.round(ev.amount)} S`;
}

/**
 * What a refused side ability (`abilityRefused`'s reason: see abilities.js clampRefusal and riderRefusal, and world.js
 * abilityRefusal) says: an ability's own words where it has them (the Bloom's), else the shared ones.
 */
const ABILITY_REFUSALS = {
  none: 'NO TARGET TO CLAMP', big: 'TOO BIG TO CLAMP', far: 'OUT OF CLAMP REACH', fast: 'HELD FAST · NO CLAMP',
  wing: 'WING FULL · NO ROOM', phase: 'NO FIGHTERS NOW',
  launchrider: { none: 'NO TARGET TO RIDE', far: 'OUT OF RIDER REACH', held: 'NO RIDER CAN TAKE IT' },
  wakewreck: { none: 'NO FRESH WRECK NEAR' },
  callshoal: { phase: 'NOTHING TO HUNT NOW' },
  regrow: { whole: 'NOTHING TO REGROW' },
};

/** The words of a side ability's refusal (why not). */
export const abilityText = (ev) => ABILITY_REFUSALS[ev.id]?.[ev.reason] ?? ABILITY_REFUSALS[ev.reason];

/**
 * Why a number key did nothing: secondary slot `slot` (0-based) is past what the flown `ship` can ever open, still to
 * buy, or open with nothing in it.
 */
export function slotHint(slot, loadout, ship) {
  const n = slot + 1;
  if (slot >= SHIPS[ship].slots.secondary[1]) return `THE ${SHIPS[ship].name.toUpperCase()} HAS NO SLOT ${n}`;
  return slot >= loadout.secondarySlots ? `SLOT ${n} LOCKED · BUY IT IN THE HANGAR` : `SLOT ${n} EMPTY · PICK A WEAPON IN LOADOUT`;
}

/** The slot's hint as a message (see slotHint). */
export const slotMessage = (slot, loadout, ship) => ({ kit: kit(slotHint(slot, loadout, ship), { key: 'slot' }) });

/** Ship `id` swapped aboard: ready. */
export const swapMessage = (id) => ({ centre: chapter(SHIPS[id].name.toUpperCase(), { under: 'Ready' }) });

/**
 * What a twist does, said once as the sector arrives; an ambush says itself as its wave starts instead ('' then, or with
 * none).
 */
export function twistNote(twist) {
  switch (twist) {
    case 'ion': return 'ION STORM · SHIELDS RECHARGE AT HALF RATE';
    case 'elite': return `ELITE WAVE AHEAD · ${signedText(TWISTS.elite.reward)}% CREDITS IF CLEARED`;
    case 'bounty': return 'BOUNTY · AN ACE IS HUNTING YOU';
    case 'salvage': return 'SALVAGE FIELD · MORE DROPS, AND SALVAGE DRIFTING IN';
    default: return '';
  }
}

const TWIST_TONES = { ion: 'bad', elite: 'money', bounty: 'bad', salvage: 'good' };

const whereText = (sim) => `SECTOR ${sim.sector} · ${placeLabel(sim)}`;

/**
 * A sector (or a leg of one) arriving: its card names the sector and its kind (a squadron's, an objective's, a planet
 * sector's) or, an ordinary one, its place; who attacks and the twist are news. What to do is the status line's
 * (arrivalGoal).
 */
export function arrivalMessage(sim, opens = false) {
  if (sim.snare) return { news: news('bad', 'SNARED · BREAK ITS THREE CLAWS') }; // the comms, not the middle of the screen
  const where = whereText(sim);
  const role = isSquadron(sim.mix) && !sim.duel ? (sim.mix.role === 'defence' ? 'DEFENCE' : 'ATTACK') : null;
  const kind = sim.stage === 'space' ? 'PLANET SECTOR' : role ? (sim.mix.wing === 0 ? 'HOME DEFENCE' : `SQUADRON ${role}`) : ['escort', 'defend', 'intercept'].includes(sim.mission?.kind) ? sim.mission.kind.toUpperCase() : null;
  // `opens`: a fleet battle or a capital raid, whose own opening card says where it is (one card, not two).
  const centre = opens ? undefined : sim.duel ? chapter('SQUADRON DUEL', { over: where, under: 'Break them before they break you' }) : kind ? chapter(kind, { over: where }) : chapter(`SECTOR ${sim.sector}`, { under: placeLabel(sim) });
  const lines = [];
  if (role) {
    const holder = shortName(sim.territory.sides[0]).toUpperCase();
    lines.push(news('plain', role === 'DEFENCE' ? `THE ${holder} ATTACKS` : `ATTACK INTO ${holder} SPACE`));
  }
  if (twistNote(sim.twist)) lines.push(news(TWIST_TONES[sim.twist], twistNote(sim.twist)));
  return lines.length > 0 ? { centre, news: lines } : { centre };
}

/** What a Bloom pilot's own ground asks (see landingforce.js). */
export const LANDING_GOAL = 'DEFEND THE NESTS · DOWN THE LANDING FORCE';

/** What to do as a sector arrives, on the status line until its fight starts. */
export function arrivalGoal(sim) {
  const kind = sim.mission?.kind;
  if (kind === 'escort') return 'GET THE CONVOY THROUGH';
  if (kind === 'defend') return `HOLD THE STATION ${clock(DEFEND_TIME)}`;
  if (kind === 'intercept') return `STOP THE COURIER · ${clock(INTERCEPT_TIME)}`; // short: the courier's bar is beside it
  const n = sim.waveTotal - (sim.firstWave ?? 0); // after a jump trap, its first wave is behind you
  if (sim.duel) return 'CLEAR THE WAVE, THEN THEIR SQUADRON';
  const waves = n === 1 ? 'CLEAR THE WAVE' : `CLEAR ${n} WAVES`;
  if (sim.stage === 'space') return n === 0 ? 'DESCEND' : `${waves}, THEN DESCEND`;
  if (sim.landing) return LANDING_GOAL;
  if (sim.terrain && sim.objective) return 'DESTROY THE GROUND TARGETS';
  return n > 0 ? waves : 'ARRIVING';
}

/** A wave's name, as the goal line and the screen reader have it. */
export const waveName = (index, total, { elite = false, final = false } = {}) => `${elite ? 'ELITE ' : ''}${final ? 'FINAL ' : ''}WAVE ${index + 1}/${total}`;

/** Where an attack on a mission comes from (a waveStart event's `from`). */
const ATTACK_FROM = Object.freeze({ station: 'ON THE STATION', escort: 'ITS ESCORT', rearguard: 'ITS REARGUARD', ahead: 'FROM AHEAD', left: 'FROM THE LEFT', right: 'FROM THE RIGHT' });

/**
 * A wave starting (a waveStart event): the goal line counts it, so it is only read out. What that line does not carry, a
 * mission's attack and where it comes from, or an ambush, is news as well.
 */
function waveStarted(ev) {
  if (ev.from) {
    const line = `ATTACK ${ev.index + 1}/${ev.total} · ${ATTACK_FROM[ev.from]}`;
    return { news: news('plain', line), say: line };
  }
  const name = waveName(ev.index, ev.total, { elite: ev.elite, final: ev.finale });
  return ev.ambush ? { news: news('bad', 'AMBUSH'), say: `AMBUSH · ${name}` } : { say: name };
}

/** What a landing force's ship is called as it goes down (a beachhead with its burner or its gun, whichever was last). */
const LANDING_DOWN = Object.freeze({ dropship: 'DROPSHIP DOWN', burner: 'BEACHHEAD DOWN' });

/** What did a sector's clear (a sectorClear event), as news. */
function clearedBy(ev) {
  const o = ev.objective;
  if (o?.kind === 'intercept') return o.won ? 'COURIER DOWN' : 'COURIER ESCAPED';
  if (o?.kind === 'escort') return o.won ? `ESCORT WON · ${o.saved}/${o.total} THROUGH` : 'ESCORT LOST';
  if (o?.kind === 'defend') return !o.won ? 'STATION LOST' : o.saved < o.total ? `STATION HELD · ${o.saved}/${o.total} STANDING` : 'STATION HELD';
  if (ev.battle === 'won') return `BATTLE WON${ev.finished ? ' · YOU FINISHED IT' : ''}`;
  if (Object.hasOwn(CAPITAL_NAMES, ev.role)) return `${CAPITAL_NAMES[ev.role]} CRIPPLED`;
  if (ev.role) return `${BOSS_NAMES[ev.role]} DOWN`;
  if (ev.duel) return 'DUEL WON';
  if (ev.groundHeld !== undefined) return ev.groundHeld ? 'LANDING FORCE DOWN' : 'NESTS LOST';
  return ev.surface === undefined ? 'FINAL WAVE DOWN' : ev.surface > 0 ? 'GROUND TARGETS DOWN' : 'SURFACE CLEAR'; // no role: a boss-less sector's final wave or surface
}

/** A card that carries a total: cut short or never shown, what it said goes to the news (see createBoard's spill). */
const totalled = (card) => ({ ...card, total: news('good', `${card.head} · ${card.under}`, { ends: true }) });

/**
 * A sector cleared: SECTOR CLEAR over what it paid (the clear bonus, the boss's and a surface's targets'), what did it
 * and anything taken off as news. A lost battle's half clear (your capital fallen, the rival's crippled after) is no
 * sector cleared, and never says so.
 */
function clearMessage(ev) {
  if (ev.battle === 'lost') {
    return {
      centre: totalled(turning('CAPITAL CRIPPLED', { under: `Half clear bonus · +${scoreText(ev.bonus + ev.boss)}` })),
      news: news('good', clearedBy(ev), { ends: true }),
    };
  }
  const o = ev.objective, failed = o && !o.won;
  const pay = failed ? ev.bonus : ev.bonus + ev.boss + (ev.surface ?? 0);
  const cost = (o?.deduction ?? 0) + (ev.surfaceCost ?? 0); // an objective's deduction, or what a convoy's escapes took
  const cleared = totalled(turning('SECTOR CLEAR', { under: `+${scoreText(pay)}${ev.flawless && !failed ? ' · FLAWLESS' : ''}` }));
  const by = news(failed ? 'bad' : 'good', `${clearedBy(ev)}${cost > 0 ? ` · −${scoreText(cost)}` : ''}`, { ends: true });
  // A raid's finisher has the card: what was paid is news.
  return ev.finisher ? { news: [cleared.total, by] } : { centre: cleared, news: by };
}

/** The first hit on a shield dome: what holds it up (a generator, relays or both, see world.js domeHit's sources). */
export function shieldedText({ generator, relays }) {
  if (!relays) return 'SHIELDED · FIND ITS GENERATOR';
  const them = relays === 1 ? 'RELAY' : `${relays} RELAYS`;
  return `SHIELDED · FIND ITS ${generator ? `GENERATOR AND ${them}` : them}`;
}

/** What a rival is to you, over their hail: a nemesis by their title, one sworn (story.js) by whom they want in place of their `tier`. */
const standingOf = ({ title, sworn }, tier = null) => [title?.toUpperCase() ?? 'RIVAL', sworn ? `SWORN · ${sworn}` : tier].filter(Boolean).join(' · ');

/**
 * A named pilot arriving: a rival of yours hails from the centre (news if it never gets it), anyone else is news. A
 * flight of two or more says it once, by its leader, with its count.
 */
function pilotArrival(ev, sim) {
  if (ev.lead === false) return null; // a flight's leader names it
  const count = ev.flight > 1 ? `${sim.duel || sim.battleStatus?.() ? 'SQUADRON' : 'FLIGHT'} OF ${ev.flight}` : null;
  const arrives = news('bad', [`${ev.callsign} ARRIVES`, ev.title?.toUpperCase(), ev.tier.toUpperCase(), count].filter(Boolean).join(' · '), { key: `arrives ${ev.callsign}` });
  if (!ev.rival) return { news: arrives };
  return {
    centre: {
      head: `${ev.callsign} ★`, over: standingOf(ev, ev.tier.toUpperCase()), under: count ?? SHIPS[ev.ship].name.toUpperCase(), style: 'hail',
      weight: HAIL, seconds: HAIL_TIME, mark: SIDE_MARKS[markKey(ev.side, sim.player.side)], who: ev.callsign, lost: arrives,
    },
  };
}

/** A pilot's line on the radio: in the voices, a `hail` from the centre first. */
function callout(ev) {
  const foe = ev.foe === true;
  const mark = SIDE_MARKS[ev.echo ? 'bloom' : foe ? ev.side ?? 'rogue' : 'ally'];
  const callsign = ev.name.toUpperCase();
  const voice = {
    name: callsign, text: ev.text, foe, rival: ev.rival === true, css: mark.css, shape: mark.shape,
    talk: ev.talk?.id ?? null, weight: ev.what === 'space' ? URGENT : (CALLS[ev.what] ?? RIVAL_CALLS[ev.what])?.priority ?? 1, ...(ev.echo ? { echo: true } : {}),
  };
  if (!ev.hail) return { voice };
  return {
    centre: {
      head: `${callsign}${voice.rival ? ' ★' : ''}`, over: voice.rival || ev.title || ev.sworn ? standingOf(ev) : undefined, under: `“${ev.text}”`, style: 'hail',
      weight: HAIL, seconds: HAIL_TIME, mark, who: callsign, voice,
    },
  };
}

/**
 * A named pilot shot down, and how: 'POD ADRIFT' one the shuttle may fetch (see rescue.js), 'GOT OUT' one a duel spared (see duelfight.js downed) or your capital's ward had home. A nemesis by their title, and
 * by which of your victories over them it is (`falls`), the last the end of them (story.js).
 */
function downText(ev) {
  if (ev.falls >= NEMESIS.lives) return `${ev.callsign}, ${ev.title.toUpperCase()}, IS FINISHED`;
  const how = ev.pod ? 'POD ADRIFT' : ev.falls ? `${ev.falls} OF ${NEMESIS.lives}` : { brokeUp: 'BROKE UP', gotOut: 'GOT OUT' }[ev.how] ?? 'BURNING';
  return `${ev.callsign} DOWN · ${(ev.title ?? ev.name).toUpperCase()} · ${how}${ev.unanswered ? ' · NOBODY CAME' : ''}`;
}

/** A duel's end: the side that breaks says it in the centre, a draw in the news. */
function duelOver(result) {
  if (result === 'won') return { centre: turning('THEY BREAK OFF') };
  if (result === 'lost') return { centre: turning('WE BREAK OFF', { style: 'danger', under: 'The way out is open' }) };
  return { news: news('plain', 'DRAWN · BOTH SQUADRONS BREAK OFF', { ends: true }) };
}

/** One unnamed wingman down is named; more are counted. */
const wingmenDown = (callsigns) => (callsigns.length > 1 ? `${callsigns.length} WINGMEN DOWN` : `${callsigns[0]} IS DOWN`);

/** Wingmen at your capital's bay, one named, more counted: the news of them as `what` (heading home, home or back out). */
const bayTraffic = (what) => {
  const join = (callsigns) => (callsigns.length > 1 ? `${callsigns.length} SHIPS ${what}` : `${callsigns[0]} ${what}`);
  return (callsign) => news('plain', join([callsign]), { key: `wing ${what}`, value: callsign, join });
};
const headingHome = bayTraffic('HEADING HOME'), atHome = bayTraffic('HOME'), backOut = bayTraffic('BACK OUT');

/** A rogue's bounty: the same pay again counts it, unlike pays are summed. */
const rogueBounties = (paid) => (paid.every((c) => c === paid[0])
  ? `ROGUE BOUNTY · +${paid[0]} CREDITS${paid.length > 1 ? ` ×${paid.length}` : ''}`
  : `ROGUE BOUNTIES ×${paid.length} · +${paid.reduce((a, b) => a + b, 0)} CREDITS`);

/** The roles that are a section's steps (see capitalraid.js STEPS). */
const STEP_ROLES = new Set(STEPS.map((step) => step.role));

/** Whether capital `cap` of a fleet battle is your side's. */
const ours = (cap, sim) => cap.side === sim.ship.side;

/**
 * Your capital's bays or the rival's gone, joined: how many of their pairs, and how many fighters were lost aboard them
 * (`values`: 0 for a pair, a count for its fighters).
 */
const baysGone = (mine) => (values) => {
  const pairs = values.filter((v) => v === 0).length, lost = values.reduce((a, b) => a + b, 0);
  const bays = pairs > 1 ? `${pairs} BAYS ARE` : 'BAY IS';
  return `${mine ? 'OUR' : 'THEIR'} ${bays} GONE${lost > 0 ? ` · ${lost} LOST` : ''}`;
};
const bayNews = (mine, count) => {
  const join = baysGone(mine);
  return news(mine ? 'bad' : 'good', join([0, count]), { key: `bay ${mine}`, value: count, join });
};

/**
 * What a part falling in a fleet battle is worth saying (the fleet war design §2): an engine or a bay gone, a section
 * opened, its guns silenced, or the whole of it dark; your capital's in red, the rival's in green. Null for a gun, a
 * part that finishes no step, a part of a capital already going down, or one of no fleet battle's.
 */
function fightNews(ev, sim) {
  for (const cap of sim.capitals ?? []) {
    if (!cap.battle) continue;
    const part = cap.parts.find((p) => p.id === ev.id);
    if (!part) continue;
    if (cap.core || part.mending) return null; // one under repair did nothing yet: the repair lost says it
    const mine = ours(cap, sim), tone = mine ? 'bad' : 'good';
    if (part.role === ENGINE) {
      const join = (n) => (n.length > 1 ? `${mine ? 'WE' : 'THEY'} LOST ${n.length} ENGINES` : mine ? 'WE LOST AN ENGINE' : 'THEIR ENGINE IS GONE');
      return [news(tone, join([1]), { key: `engine ${mine}`, value: 1, join })];
    }
    if (!STEP_ROLES.has(part.role)) return null;
    const lines = [];
    if (part.role === BAY && !part.burnt) lines.push(bayNews(mine, 0)); // a twin burnt with its pair is that pair
    const s = sectionOf(part), word = sectionWord(cap.plan.sections[s].name);
    const said = (what, theirs, own) => lines.push(news(tone, mine ? own : theirs, { key: `${what} ${mine} ${s}` }));
    if (cap.fallen.has(s)) said('dark', `${word} SECTION DARK`, `OUR ${word} SECTION IS DARK`);
    else if (part.role !== BAY) {
      const { down, total } = stepsOf(cap, s).find((step) => step.role === part.role);
      if (down === total && part.role === NODE) said('silent', `${word} GUNS SILENCED`, `OUR ${word} GUNS SILENCED`);
      else if (down === total) said('open', `${word} SECTION OPEN`, `OUR ${word} SECTION IS OPEN`);
    }
    return lines;
  }
  return null;
}

/** What of a price comes back, after the news it ends. */
const creditsBack = (amount) => (amount > 0 ? ` · ${amount} CREDITS BACK` : '');

/** Your capital's core exposed: the centre's. The rival's says what to do about it instead (see 'finisherOpen'), and this as news. */
function coreCard(ev, sim) {
  if (!ours(sim.capitals.find((c) => c.id === ev.id), sim)) return { news: news('good', 'THEIR CORE IS EXPOSED', { ends: true }) };
  return { centre: turning('CORE EXPOSED', { style: 'danger', under: 'Ours · your capital is going down', lost: news('bad', 'OUR CORE IS EXPOSED', { ends: true }) }) };
}

/** A fleet's last twelve let go (see commander.js): the centre's once a battle, saying whose, the other fleet's after it as news. */
function reserveCard(ev, sim) {
  const mine = ours(sim.capitals.find((c) => c.id === ev.id), sim);
  return {
    centre: turning('RESERVES OUT', {
      once: 'reserves', under: mine ? 'Ours · our reserve is launching' : 'Theirs · their reserve is launching',
      lost: news(mine ? 'good' : 'bad', mine ? 'OUR RESERVE IS OUT' : 'THEIR RESERVE IS OUT', { ends: true }),
    }),
  };
}

/** What a group the rival's capital sends says: only those that go for yours, or for you. */
const LAUNCH_WORDS = Object.freeze({ bombing: 'ENEMY BOMBERS AWAY', breakers: 'BREAKERS INBOUND', raiders: 'RAIDERS AT OUR BAYS' });
function launchNews(ev, sim) {
  const text = ev.hunts ? 'INTERCEPTORS AFTER YOU' : LAUNCH_WORDS[ev.job];
  return text && !ours(sim.capitals.find((c) => c.id === ev.capital), sim) ? { news: news('bad', text) } : null;
}

/**
 * Where event `ev` says its words in `sim`: `{ centre?, news?, kit?, reticle?, boss?, voice? }`, or null when it has none
 * (the screen says it some other way).
 */
export function messageFor(ev, sim) {
  switch (ev.type) {
    case 'explode': {
      const lines = fightNews(ev, sim);
      if (lines) return lines.length > 0 ? { news: lines } : null;
      if (GUARDS_LOST[ev.role]) return ev.first ? { news: news('plain', GUARDS_LOST[ev.role]) } : null;
      if (ev.role === 'relay') return { news: news('good', 'RELAY DOWN · REINFORCEMENTS CUT') };
      return ev.role === 'tender' ? { news: news('good', 'MINE TENDER DOWN') } : null;
    }
    case 'shieldDown': return { reticle: { key: 'shields', text: 'SHIELDS DOWN', seconds: 1.5, flash: true } };
    case 'playerDestroyed': return { centre: danger('SHIP DESTROYED', { weight: DEATH, seconds: Infinity, under: ev.by ? `by ${nameOf(ev.by)}` : undefined }) };
    case 'boundary': return ev.inside ? null : { centre: danger('TURN BACK', { under: 'Leaving the sector' }) };
    case 'waveStart': return sim.duel || sim.snare ? null : waveStarted(ev);
    case 'bounty':
      return { news: ev.name ? news('money', `BOUNTY · ${ev.name} DOWN · +${ev.credits} CREDITS`)
        : news('money', rogueBounties([ev.credits]), { key: 'rogue bounty', value: ev.credits, join: rogueBounties }) };
    case 'rogueRaid': return { news: news('money', 'ROGUE RAID · A BOUNTY ON EVERY ROGUE') };
    case 'reaverArrive': return { news: news('bad', `REAVER · STRIPPING WRECKS · BOUNTY ${ev.credits}`) };
    case 'aceArrive': return { news: news('bad', `ACE ${ev.name} · ${encounterFacts(ev.role).name.toUpperCase()}`) };
    case 'eliteArrive': return { news: news('bad', `ELITE ${encounterFacts(ev.role).name.toUpperCase()}`) };
    case 'pilotArrive': return pilotArrival(ev, sim);
    case 'oath': return { news: news(ev.foe ? 'bad' : 'good', `SWORN · ${ev.callsign} IS AFTER ${ev.to}`) };
    case 'helpCall': return ev.heard ? null : { news: news('bad', `${ev.callsign} NEEDS HELP`) };
    case 'helped': return { news: news('good', `YOU ${ev.home ? 'BROUGHT' : 'CAME FOR'} ${ev.callsign}${ev.home ? ' HOME' : ''} · TRUST ${ev.trust} OF ${TRUST.most}`) };
    case 'allyRetreat': return ev.called ? null : { news: headingHome(ev.callsign) }; // one you called, its row says
    case 'allyDocked': return { news: atHome(ev.callsign) };
    case 'allyLaunched': return ev.back ? { news: backOut(ev.callsign) } : null;
    case 'orderAway': return { news: news('good', ev.order === 'regrow' ? `${ev.callsign.toUpperCase()} REGROWN` : `${ev.callsign ?? ev.order.toUpperCase()} AWAY`) };
    case 'podAboard': return { news: news('good', `${ev.callsign} ABOARD THE SHUTTLE`) };
    case 'podFetched': return { news: news('good', `POD FETCHED · ${ev.callsign} LIVES`) };
    case 'shuttleLost': return { news: news('bad', `SHUTTLE LOST${ev.had ? ` · ${ev.callsign} WITH IT` : ''}`) };
    case 'orderRefunded': return { news: news('bad', `NOT SENT · ${ev.amount} CREDITS BACK`) };
    case 'decoysOut': return ev.first ? { news: news('plain', 'OUR CAPITAL THREW DECOYS') } : null;
    case 'repairDone': return { news: news('good', ev.kind === 'hull' ? 'OUR HULL IS PATCHED' : `OUR ${repairName(ev).toUpperCase()} REPAIRED`) };
    case 'repairLost': return { news: news('bad', `REPAIR LOST · OUR ${repairName(ev).toUpperCase()}${creditsBack(ev.amount)}`) };
    case 'repairStopped': return ev.amount > 0 ? { news: news('plain', `REPAIR STOPPED${creditsBack(ev.amount)}`) } : null;
    case 'enemyAnswers': return { news: news('bad', 'THE ENEMY ANSWERS') };
    case 'pilotPulls': { // for good, or in a duel back for a few seconds first (`rally`, see duelfight.js)
      const back = (ev.mine ? sim.wing : sim.enemies)?.find((s) => s.id === ev.id)?.rally;
      return { news: news(ev.mine ? 'bad' : 'good', `${ev.callsign} ${back ? 'FALLS BACK' : 'PULLS OUT'}`, { key: `pulls ${ev.callsign}` }) };
    }
    case 'flightBreaks': return sim.duel ? null : { centre: turning('THEY BREAK OFF') };
    case 'formUp': return { news: news('plain', 'WAVE DOWN · FORM UP, THEIR SQUADRON NEXT') };
    case 'duelOver': return duelOver(ev.result);
    case 'quarterAsked': return { news: news('plain', `${ev.callsign} ASKS FOR QUARTER · HOLD FIRE`) };
    case 'quarterGiven': return { news: news('good', `YOU LET ${ev.callsign} GO`) };
    case 'quarterRefused': return { news: news('plain', `NO QUARTER FOR ${ev.callsign}`) };
    case 'calledOut': return { news: news('bad', `${ev.callsign} CALLS YOU OUT · HIT THEM TO ACCEPT`) };
    case 'challengeTaken': return { news: news('plain', `ONE ON ONE WITH ${ev.callsign}`) };
    case 'challengePassed': return { news: news('plain', `${ev.callsign}'S CHALLENGE PASSED UP`) };
    case 'challengeOff': return { news: news('plain', 'ONE ON ONE IS OFF') };
    case 'challengeWon': return { news: news('money', `ONE ON ONE WON · +${ev.credits} CREDITS`) };
    case 'rivalHolds': return { news: news('good', `${ev.callsign} OWES YOU · HOLDING FIRE`) };
    case 'pilotDown': return { news: news('good', downText(ev)) };
    case 'bayClear': return { news: news('plain', `THE ${sim.home?.cap.plan.maw ? 'MAW' : 'BAY'} CLEARED YOU OUT · LAUNCHED`) };
    case 'launch': return ev.forced ? { news: news('bad', 'YOUR CAPITAL IS DOWN · LAUNCHED') } : null;
    case 'sectorClear': return clearMessage(ev);
    case 'capitalRaid': return { centre: chapter('CAPITAL RAID', { over: whereText(sim), under: CAPITAL_NAMES[ev.design] }) };
    case 'alarm': return { centre: turning('SCRAMBLE', { style: 'danger', under: `${COUNT_WORDS[ev.count]} fighters from its ${sim.raidStatus?.()?.design === 'hiveark' ? 'sacs' : 'bays'}` }) };
    case 'sectionShield':
      return { centre: turning('SHIELD DOWN', { under: sim.raidStatus?.()?.design === 'hiveark' ? 'its spitters answer to one nerve knot' : 'its guns answer to one node, under the ring' }) };
    case 'rootExposed': return { news: news('good', 'SAC BURST · BURN ITS ROOT') };
    case 'rootBurned': return { news: news('good', 'ROOT BURNED · GONE FOR GOOD') };
    case 'sacRegrown': return { news: news('bad', 'THE SACS GREW BACK', { key: 'sacRegrown' }) };
    case 'finisherOpen':
      // Heavier than a turning point: it is what to do now, and the ship is counting down to its jump.
      if (ev.kind === 'rings') return { centre: turning('RINGS OVERLOAD', { under: 'break the coupling in each ring as you pass', weight: DANGER }) };
      return { centre: ev.kind === 'maw' ? turning('THE MAW GAPES', { style: 'danger', under: 'hit its heart between its breaths', weight: DANGER })
        : turning('FORGE OPEN', { style: 'danger', under: 'fly between the fires', weight: DANGER }) };
    case 'relight': return { news: news('bad', 'THE COUPLINGS RELIGHT · GO AGAIN', { key: 'relight' }) };
    case 'capitalFinished': return { news: news('money', `${CAPITAL_NAMES[ev.design]} DESTROYED · +${scoreText(ev.pay)}`, { ends: true }) };
    case 'capitalJumpOut': return { news: news('plain', `${CAPITAL_NAMES[ev.design]} ${ev.design === 'hiveark' ? 'SLIPPED' : 'JUMPED'} AWAY`, { ends: true }) };
    case 'sectionDark':
      return { centre: turning(`${sectionWord(ev.name)} DARK`, { under: `${ev.count === 1 ? 'one section' : `${COUNT_WORDS[ev.count]} sections`} of three` }) };
    case 'fighterDocked': return ev.first ? { news: news('plain', 'FIGHTER DOCKING · IT RETURNS REPAIRED') } : null;
    case 'fightersLost': {
      const cap = sim.capitals?.find((c) => c.id === ev.capital);
      if (cap?.battle) return { news: bayNews(ours(cap, sim), ev.count) };
      return { news: news('good', `BAY DOWN · ${ev.count} FIGHTER${ev.count === 1 ? '' : 'S'} LOST ABOARD`) };
    }
    case 'coreExposed': return coreCard(ev, sim);
    case 'reservesOut': return reserveCard(ev, sim);
    case 'groupAway': return launchNews(ev, sim);
    case 'battleOpen': return { centre: chapter('THE FLEETS CLOSE', { over: whereText(sim), under: `${shortName(sim.ship.side)} against ${shortName(ev.rival)}` }) };
    case 'battleOver':
      return ev.won ? null : { centre: turning('BATTLE LOST', { style: 'danger', under: 'Your capital is down' }), news: news('bad', 'NO CLEAR BONUS', { ends: true }) };
    case 'rocketLane': return ev.mate ? onMate(ev, sim, 'ROCKETS') : null;
    case 'missile': return ev.mate ? onMate(ev, sim, 'TORPEDO') : null; // an Arsenal's; its missiles are told of by the klaxon
    case 'klaxon': return ev.mate && !ev.first ? onMate(ev, sim, 'MISSILES') : ev.first ? { news: news('plain', "DOORS OPENING · HIT THEM WHILE THEY'RE LOADED") } : null;
    case 'bossWarning': return { centre: turning(BOSS_NAMES[ev.role], { style: 'danger', under: 'Inbound' }) };
    case 'bossArrive': return stageNote(ev.role, 1);
    case 'bossPhase': return stageNote(ev.role, ev.phase);
    case 'lastStand': return { centre: turning('LAST STAND', { style: 'danger', over: BOSS_NAMES[ev.role], under: 'Reserve scrambling' }) };
    case 'gunsLaid': return ev.mate ? onMate(ev, sim, 'BROADSIDE') : null; // yours is under the reticle (see hud.js broadsideWarning)
    case 'beamCharge': if (ev.mate) return onMate(ev, sim, ev.role === 'dreadnought' ? 'BEAM' : 'LANCE');
      return { centre: windUp(sim, ev.id, ev.role === 'dreadnought' ? 'BEAM CHARGING' : 'LANCE CHARGING', { over: ev.role.toUpperCase() }) };
    case 'railCharge': if (ev.mate) return onMate(ev, sim, 'RAIL SHOT');
      return { centre: windUp(sim, ev.id, 'RAIL CHARGING', { over: BOSS_NAMES.ironmaw }) };
    case 'leviathanCharge': if (ev.mate) return onMate(ev, sim, 'LEVIATHAN');
      return { centre: windUp(sim, ev.id, 'LEVIATHAN CHARGING') };
    case 'bossShatter': return { centre: danger('DESTROY THE SHARDS', { over: `${BOSS_NAMES[ev.role]} SHATTERED` }) };
    case 'shardsFusing': return { centre: danger('SHARDS FUSING') };
    case 'bossFuse': return { news: news('bad', `${BOSS_NAMES[ev.role]} FUSED`) };
    case 'riderLatch': case 'riderFree': case 'riderFuse': { // on you the reticle warns while it holds on
      const text = riderText(ev);
      return text === null ? null : { news: news(ev.type === 'riderFree' ? 'good' : 'bad', text) };
    }
    case 'wakeClaim': case 'wakeRise': case 'wakeStop': {
      const text = wakeText(ev);
      return text === null ? null : { news: news(ev.type === 'wakeStop' ? 'good' : 'bad', text) };
    }
    case 'gunTaken': return ev.place < 0 ? null : { news: news('good', ev.kind.toUpperCase()) }; // a Grafter's new gun, by name
    case 'targetDown': return ev.left > 0 ? { news: news('good', `${LANDING_DOWN[ev.role] ?? 'TARGET DESTROYED'} · ${ev.left} LEFT`, { key: 'target' }) } : null;
    case 'dropship': return { news: news('bad', 'DROPSHIP COMING DOWN', { key: 'dropship' }) };
    case 'beachhead': return { news: news('bad', 'BEACHHEAD SET DOWN · KILL ITS BURNER', { key: 'beachhead' }) };
    case 'nestBurning': return { news: news('bad', 'A NEST IS BURNING', { key: 'nest' }) };
    case 'nestLost': return { news: news('bad', `NEST LOST · ${ev.left} LEFT`, { key: 'nest' }) };
    case 'groundLost': return { centre: turning('NESTS LOST', { under: sim.endsOnSurface ? 'Objective lost' : 'Objective lost · climb to orbit' }) };
    case 'vehicleEscaped': // the last one's cost is said in the objective's line
      return ev.left > 0 ? { news: news('bad', `${!ev.first ? 'ANOTHER' : ev.kind === 'brood' ? 'BROOD' : 'CONVOY'} ESCAPED · −${scoreText(ev.cost)} BONUS`, { key: 'escaped' }) } : null;
    case 'domeHit': // main.js says this once a run, with its own count of relays and generator
      return {
        reticle: { key: 'shielded', text: shieldedText(ev), seconds: 4 },
        news: news('plain', 'HEAVY FIRE BREAKS THE DOME TOO'),
      };
    case 'domeBreak': return { news: news('money', 'SHIELD DOME BROKEN · STRIKE BEFORE IT RETURNS') };
    case 'domeBack': return ev.guarding ? { news: news('bad', 'SHIELD DOME BACK UP') } : null; // over a target already destroyed, nothing worth saying
    case 'domeDown': return ev.guarding ? { news: news('good', 'SHIELD DOME DOWN · ITS TARGET IS OPEN') } : null;
    case 'objectiveDone':
      return { centre: totalled(chapter(sim.landing ? 'GROUND HELD' : 'TARGETS DOWN', { under: `+${scoreText(ev.bonus)}${ev.deduction > 0 ? ` · −${scoreText(ev.deduction)} escaped` : ''}` })) };
    case 'descent': return { centre: chapter('DESCEND', { under: homeGround(sim.territory, sim.ship?.side) ? 'Defend the nests' : 'Destroy the ground targets' }) };
    case 'gateOpen': // a warp hole opens on a lost battle, whose card is up; a duel's way out says which it is
      if (ev.snare) return { news: news('good', 'WARP GATE OPEN') };
      if (ev.breakOff) return { news: news('plain', 'BREAK OFF HOLE ASTERN · LEAVE IF YOU MUST') };
      if (ev.hole && sim.duel) return null; // lost with no room astern all duel long: its card has said the way out is open
      return ev.hole ? { news: news('plain', 'WARP HOLE OPEN · OR STAY AND FIGHT', { ends: true }) } : { centre: chapter('WARP GATE OPEN') };
    case 'pickup': return { kit: pickupNote(ev, sim.ship?.side) };
    case 'supply': return { kit: supplyNote(ev.id, ev.stowed, sim.ship?.side) };
    case 'distress': return { news: news('bad', distressText(ev), { ends: true }) };
    case 'freighterSafe': return { news: news('good', distressText(ev), { ends: true }) };
    case 'freighterLost': return { news: news('bad', ev.left === null ? distressText(ev) : escortText(ev), { ends: true }) }; // a convoy's says how many are left
    case 'convoySafe': return { news: news('good', escortText(ev)) };
    case 'convoyThrough': return { news: news('good', escortText(ev), { ends: true }) };
    case 'convoyLost': return { news: news('bad', escortText(ev), { ends: true }) };
    case 'stationWarn': return { news: news('bad', defendText(ev), { key: 'station' }) };
    case 'stationHeld': return { news: news('good', defendText(ev), { ends: true }) };
    case 'stationLost': return { news: news('bad', defendText(ev), { ends: true }) };
    case 'courierCharge': return { centre: danger('COURIER CHARGING', { under: 'Its jump' }) };
    case 'courierDown': return { news: news('good', interceptText(ev), { ends: true }) };
    case 'courierJump': return { news: news('bad', interceptText(ev), { ends: true }) };
    case 'consumable': case 'consumableRefused': return { kit: kit(consumableText(ev, sim.ship?.side)) };
    case 'abilityRefused': return { reticle: { key: 'refused', text: abilityText(ev), seconds: 1.2, calm: true } };
    case 'wingLeaving': return { news: news('plain', ev.spore ? 'SPORES SCATTERING' : 'WING BREAKING OFF') };
    case 'wingDown': // a squadron mate by name and how, the anonymous counted
      return { news: ev.name ? news('bad', downText(ev))
        : news('bad', wingmenDown([ev.callsign]), { key: 'wingmen', value: ev.callsign, join: wingmenDown }) };
    case 'callout': return callout(ev);
    case 'recording': return { voice: { name: `Recording · ${headOf(RECORDINGS[ev.index])}`.toUpperCase(), text: RECORDINGS[ev.index].text, recording: true, talk: null, weight: 1, seconds: PLAY_TIME } };
    case 'brood': return { news: news(ev.what === 'down' ? 'bad' : 'plain', ev.text) }; // your creatures do not speak: what they do is news
    default: return null;
  }
}

/** The warning while a leech or a rider rides you, or ''. */
export function latchWarning(sim) {
  let rider = false;
  for (const e of sim.enemies) {
    if (!e.alive || e.latch?.host !== sim.player) continue;
    if (e.role === 'leech') return 'LEECH · BOOST TO SHAKE IT OFF';
    rider ||= e.role === 'rider';
  }
  return rider ? 'RIDER · BOOST TO THROW IT OFF' : '';
}

/** The warning while a fleet battle's opening waits in your bay (see world.js stepOpening), or ''. */
export const launchWarning = (sim) => (sim.opening?.phase === 'bay' ? 'FIRE TO LAUNCH' : '');

/** News and kit notes on screen at most, and how long each stays. */
export const NEWS_MAX = 2, NEWS_TIME = 4, KIT_MAX = 2, KIT_TIME = 1.6;
/** Voice lines on screen at most, a recording aside; a block's seconds after its last line (a recording has its own); and how long after an exchange's the next waits. */
export const VOICE_MAX = 3, VOICE_TIME = 5, VOICE_HOLD = 2.5;
/** A card waiting this long for the centre is dropped. */
const WAIT_MAX = 4;
/** Spoken lines are this far apart. */
const SPEAK_GAP = 2;

/**
 * What is on screen, stepped by `dt`: `show(message)` takes a message (messageFor's), `step(dt)` ages it, `clear()`
 * empties it (a new sector or leg; `sector` names the sector, for the once-a-sector hail), `step(dt, { holdKit })` stops the
 * kit notes' clocks while they are not shown. `centre` the card up (or null), `news` and `kit` their lines oldest first, `voices` blocks
 * of `{ talk, lines }`, `reticle` the timed warnings, `boss` the tag on the boss bar, `spoken` the last line to read out
 * (`seq` counts them). `version` moves whenever something to draw changes.
 */
export function createBoard() {
  let ids = 0, clockNow = 0, spokeAt = -Infinity, pending = null, waiting = null, held = null, hailed = null, hailedIn, owed = null;
  const told = new Set(); // the cards said once a sector (their `once`)
  const board = { centre: null, news: [], kit: [], voices: [], reticle: [], boss: null, spoken: { text: '', seq: 0 }, version: 0 };
  const changed = () => { board.version++; };

  /** A line for the live region: one waiting, the heavier kept. */
  const speak = (text, weight) => {
    if (!pending || weight >= pending.weight) pending = { text, weight };
  };

  function addLine(list, item, max, time, read) {
    const at = list.findIndex((l) => l.key === item.key);
    const line = at < 0 ? { id: ids++, key: item.key, tone: item.tone, values: [], left: 0, text: '' } : list.splice(at, 1)[0];
    line.values.push(item.value);
    line.tone = item.tone;
    line.left = time;
    line.text = !item.join ? item.text : item.join(list === board.kit ? line.values.reduce((a, b) => a + b, 0) : line.values);
    list.push(line);
    if (list.length > max) list.shift();
    if (read && at < 0 && (item.tone === 'bad' || item.ends)) speak(item.text, item.ends ? 2 : 1);
    changed();
  }
  const addNews = (item) => addLine(board.news, item, NEWS_MAX, NEWS_TIME, true);

  // The pilots' blocks: a recording makes room for nobody, and takes nobody's.
  const spokenBlocks = () => board.voices.filter((b) => !b.recording);
  const lineCount = () => spokenBlocks().reduce((n, b) => n + b.lines.length, 0);
  /** The oldest line goes, or with `whole` the oldest block; whether there was one. */
  function dropOldest(whole = false) {
    const [block] = spokenBlocks();
    if (!block) return false;
    if (!whole) block.lines.shift();
    if (whole || block.lines.length === 0) board.voices.splice(board.voices.indexOf(block), 1);
    return true;
  }
  function pushBlock(block) {
    board.voices.push(block);
    while (lineCount() > VOICE_MAX) dropOldest(spokenBlocks().length > 1);
    for (const l of block.lines) speak(`${l.name}: ${l.text}`, 2);
    changed();
  }
  function addVoice(voice) {
    const line = { id: ids++, ...voice };
    const block = line.talk === null ? null : board.voices.find((b) => b.talk === line.talk);
    if (block) { // the next line of an exchange, as it is said
      block.lines.push(line);
      block.age = 0;
      if (block.lines.length > VOICE_MAX) block.lines.shift();
      board.voices.splice(board.voices.indexOf(block), 1); // last again: a late line goes under what was said meanwhile
      board.voices.push(block);
      while (lineCount() > VOICE_MAX && spokenBlocks().length > 1) dropOldest(true);
      speak(`${line.name}: ${line.text}`, 2);
      changed();
      return;
    }
    const next = { talk: line.talk, lines: [line], age: 0, weight: line.weight };
    if (line.recording) return pushBlock({ ...next, recording: true, seconds: line.seconds }); // the sim waited for clear air
    const last = board.voices.at(-1);
    if (!last || last.talk === null || last.age >= VOICE_HOLD) pushBlock(next);
    else if (held && line.talk !== null && held.talk === line.talk) held.lines.push(line);
    else if (held?.weight >= URGENT && line.weight >= URGENT) held.lines.push(line); // neither is ever lost
    else if (!held || line.weight >= held.weight) held = next;
  }

  function up(card) {
    board.centre = card;
    card.left = card.seconds;
    speak([card.head, card.under].filter(Boolean).join('. '), card.weight + 1);
    changed();
  }
  /** A card that was up leaves: a hail's line goes to the voices. */
  function leave(card) {
    if (card.voice) addVoice(card.voice);
    card.voice = null;
  }
  /** A card's total as news, once. */
  function spill(card) {
    if (card.total) addNews(card.total);
    card.total = null;
  }
  /** A card that never got the centre: what it has to say goes elsewhere. */
  function drop(card) {
    spill(card);
    if (card.lost) addNews(card.lost);
    leave(card);
  }

  function offer(card) {
    if (card.once) {
      if (told.has(card.once)) return drop(card);
      told.add(card.once);
    }
    const cur = board.centre;
    if (card.style === 'hail') {
      const same = [cur, waiting].find((c) => c?.style === 'hail' && c.who === card.who);
      if (same) { // the pilot's words take their card's line under
        Object.assign(same, { under: card.under, voice: card.voice ?? same.voice, lost: same.lost });
        if (same === cur && card.voice) same.left = Math.max(same.left, WORDS_TIME);
        changed();
        return;
      }
      if (hailed !== null && hailed !== card.who) return drop(card); // once a sector
      if (hailed === card.who && card.voice) return leave(card); // their card has gone: the words are for the log
      hailed = card.who;
    }
    if (!cur) up(card);
    else if (card.weight > cur.weight) {
      spill(cur); // cut before its time
      leave(cur);
      if (card.weight === DEATH) { // clears all
        if (waiting) spill(waiting);
        waiting = null;
        board.reticle = [];
        board.kit = [];
      }
      up(card);
    } else if (card.weight === cur.weight && card.head === cur.head) cur.left = card.seconds;
    else if (!waiting || card.weight >= waiting.weight) {
      const was = waiting;
      waiting = { ...card, age: 0 };
      if (was) drop(was);
    } else drop(card);
    return undefined;
  }

  const age = (list, dt) => {
    for (let i = list.length - 1; i >= 0; i--) {
      list[i].left -= dt;
      if (list[i].left > 0) continue;
      list.splice(i, 1);
      changed();
    }
  };

  return Object.assign(board, {
    show(message) {
      if (!message) return;
      if (message.centre) offer({ ...message.centre });
      for (const item of [message.news ?? []].flat()) addNews(item);
      if (message.say) owed = message.say; // words on no card or line of their own
      if (message.kit) addLine(board.kit, message.kit, KIT_MAX, KIT_TIME, false);
      if (message.voice) {
        // An answer while the hail's card is still up (it waited its turn): the hail goes to the log first, as said.
        for (const card of [board.centre, waiting]) if (card?.voice && message.voice.talk !== undefined && message.voice.talk !== null && card.voice.talk === message.voice.talk) leave(card);
        addVoice(message.voice);
      }
      if (message.reticle) {
        const { key, text, seconds, calm = false } = message.reticle;
        const at = board.reticle.findIndex((r) => r.key === key);
        const entry = { key, text, calm, left: seconds };
        if (at < 0) board.reticle.push(entry);
        else board.reticle[at] = entry;
        changed();
      }
      if (message.boss) {
        board.boss = { text: message.boss.text, left: message.boss.seconds };
        speak(message.boss.text, 1);
        changed();
      }
    },
    step(dt, { holdKit = false } = {}) {
      clockNow += dt;
      const cur = board.centre;
      if (cur) {
        cur.left -= dt;
        if (cur.left <= 0 || (cur.still && !cur.still())) {
          board.centre = null;
          leave(cur);
          changed();
        }
      }
      if (waiting) {
        waiting.age += dt;
        if (waiting.age > WAIT_MAX || (waiting.still && !waiting.still())) {
          drop(waiting);
          waiting = null;
        }
      }
      if (!board.centre && waiting) {
        const next = waiting;
        waiting = null;
        up(next);
      }
      age(board.news, dt);
      if (!holdKit) age(board.kit, dt); // they wait while the line over the deck says something else
      age(board.reticle, dt);
      for (let i = board.voices.length - 1; i >= 0; i--) {
        const block = board.voices[i];
        block.age += dt;
        if (block.age < (block.seconds ?? VOICE_TIME)) continue;
        board.voices.splice(i, 1);
        changed();
      }
      if (held) {
        held.age += dt;
        const last = board.voices.at(-1);
        if (!last || last.talk === null || last.age >= VOICE_HOLD) {
          const block = held;
          held = null;
          block.age = 0;
          pushBlock(block);
        }
      }
      if (board.boss && (board.boss.left -= dt) <= 0) {
        board.boss = null;
        changed();
      }
      if ((pending || owed) && clockNow - spokeAt >= SPEAK_GAP) {
        // What is owed (a wave begun) goes with the line, whatever else won it; a line it already holds is said once.
        board.spoken.text = [owed?.includes(pending?.text) ? null : pending?.text, owed].filter(Boolean).join('. ');
        board.spoken.seq++;
        spokeAt = clockNow;
        pending = owed = null;
      }
    },
    /** The log gives up a line: the oldest news, else the oldest pilot's line, a recording only for the newest of those (the dock's Log has it), never the last. Whether one went. */
    trim() {
      if (board.news.length + board.voices.reduce((n, b) => n + b.lines.length, 0) <= 1) return false;
      if (board.news.length > 0) board.news.shift();
      else if (lineCount() > 1) dropOldest();
      else board.voices.shift();
      changed();
      return true;
    },
    clear(sector) {
      if (sector === undefined || sector !== hailedIn) hailed = null; // a planet sector's next leg is the same sector
      hailedIn = sector;
      told.clear();
      board.centre = board.boss = null;
      board.news = [];
      board.kit = [];
      board.voices = [];
      board.reticle = [];
      waiting = held = pending = owed = null;
      changed();
    },
  });
}

/**
 * Lines leave `board`'s log until its top, `top()` px down the window (measured after each leaves), is under `limit`,
 * the foot of what stands above it. `redraw` draws the log again before each measure.
 */
export function fitLog(board, top, limit, redraw = () => {}) {
  while (top() < limit && board.trim()) redraw();
}
