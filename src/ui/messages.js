// Messages in flight (docs/superpowers/specs/2026-12-21-run-over-and-messages-design.md, Part 2). The middle of the screen
// is only for what is about to hit you, or is holding you, and for your own death. So: a card in the centre for your
// death and a boss's great shot winding up; the warnings under the reticle for what is on you now (hud.js reads them off
// the sim, no message); kit notes on the line over the flight deck for your own gear; the status line for what to do
// here; a tag on the boss bar; and everything else in the comms at the bottom left: a turning point of the fight as a
// stronger line, the news, and the pilots' voices. `messageFor` says where an event's words go, and the board holds what
// is showing, stepped by dt; hud.js draws it. Pure.
//
// The one way in is `hud.show(message)`: a message is `{ centre?, turn?, news?, kit?, voice?, boss?, say?, flash? }`
// (`say`: read out and not shown; `flash`: the flight deck's shield flashes). A pilot's line on the radio is a
// `callout` event through `messageFor` like any other: `{ what, id, name, text }`, and optionally `side`, `foe`,
// `rival`, `talk: { id, last }` and `echo` (the Bloom's, under the lost pilot's name). A recording out of a satellite
// (the story's, sim/voyage.js) is in the voices too, with a mark of its own.
import { isDestroyer } from '../sim/destroyer.js';
import { keyText } from '../input/bindings.js';
import { Quaternion, Vector3 } from 'three';
import { ITEMS, itemFor } from '../sim/arsenal.js';
import { SHIPS } from '../sim/progress.js';
import { MARKS } from './mystery.js';
import { SIDES } from '../sim/sides.js';
import { TWISTS } from '../sim/twists.js';
import { encounterFacts } from '../sim/encounterfacts.js';
import { repairName } from '../sim/battlerepairs.js';
import { BAY, ENGINE, NODE, STEPS, sectionOf, sectionWord, stepsOf } from '../sim/capitalraid.js';
import { isSquadron } from '../sim/sectormix.js';
import { homeGround } from '../sim/territory.js';
import { NEMESIS, TRUST } from '../sim/story.js';
import { CALLS, URGENT, nameOf } from '../sim/radio.js';
import { RIVAL_CALLS } from '../sim/voices/rivals.js';
import { DEFEND_TIME } from '../sim/defend.js';
import { LANE_TIME } from '../sim/broadside.js';
import { SHIPS as SHIPS_MET } from '../sim/standoff.js';
import { INTERCEPT_TIME } from '../sim/intercept.js';
import { PLAY_TIME } from '../sim/voyage.js';
import { RECORDINGS, headOf } from '../sim/voyagewords.js';
import { ENVIRONMENT_NAMES } from '../gen/scene.js';
import { GAS, SHORE } from '../gen/terrain.js';
import { ROMAN, podSidesText, thingName as nameOfThing } from './basemodel.js';
import { PORT_PAYS } from '../sim/base.js';
import { CRUISER_PLANS } from '../gen/cruiserplan.js';
import { RIVAL_SAT_PLANS } from '../gen/rivalsatplan.js';
import { SIDE_MARKS } from './sidemarks.js';
import { scoreText, signedText } from './figures.js';

/** What let go of you, of a prison barge's holding beam. */
const FREED = Object.freeze({ strain: 'LOOSE · YOUR BOOST BROKE IT', hurt: 'LOOSE · ITS EMITTER WAS HIT', emitter: 'ITS EMITTER IS GONE · NO MORE BEAMS', hull: 'LOOSE · ITS OWN HULL CUT THE BEAM', between: 'LOOSE · THE BEAM IS CUT' });
export const BOSS_NAMES = { carrier: 'CARRIER', dreadnought: 'DREADNOUGHT', arsenal: 'ARSENAL', devilfish: 'DEVILFISH', greatgate: 'GATE', stormfort: 'STORM FORT', organ: 'ORGAN', barge: 'PRISON BARGE', droneswarm: 'SWARM', ghost: 'GHOST', maelstrom: 'MAELSTROM', ovarch: 'OVARCH', ironmaw: 'IRONMAW', prism: 'PRISM' };
/** A capital ship's name as the HUD says it (see gen/capitalplan.js). */
export const CAPITAL_NAMES = { meridian: 'MERIDIAN CARRIER', bastion: 'BASTION', hiveark: 'HIVE-ARK' };
/** The counts a capital raid's cards say in words. */
export const COUNT_WORDS = Object.freeze({ 2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six', 7: 'seven', 8: 'eight', 9: 'nine', 10: 'ten' });
/** What a boss's next phase changes, said on its bar; its first, if it has a word for that, as it arrives. */
export const BOSS_PHASE_NOTES = {
  carrier: { 1: 'TAKE ITS GUNS', 2: 'ITS BAYS ARE OPEN', 3: 'ITS BRIDGE IS BARE' },
  dreadnought: { 1: 'BREAK ITS ARMOUR', 2: 'RACKS ON ITS SPINE', 3: 'ITS BEAM IS OUT' },
  devilfish: { 1: 'GUNS, HORNS AND TAIL', 2: 'IT COMES FROM BELOW', 3: 'ITS HORNS BURN' },
  barge: { 1: 'HOLDING BEAM', 2: 'NO TRUCE', 3: 'CORNERED', 4: 'LAST STAND' },
  organ: { 1: 'HORNS', 2: 'SATELLITES OUT', 3: 'KEEL OPEN' },
  stormfort: { 2: 'CHAIN LIGHTNING', 3: 'THUNDERHEAD' },
  ovarch: { 2: 'CLUTCH SWELLING', 3: 'CARAPACE SHED' },
  ironmaw: { 2: 'RAIL OVERCHARGED', 3: 'JAWS UNLOCKED' },
  prism: { 2: 'SPLIT' },
  arsenal: { 2: 'TORPEDOES LOADED', 3: 'DOORS JAMMED OPEN' },
  ghost: { 2: 'MINED WAKE', 3: 'VEIL FAILING' },
};

/** What the bar says as `role`'s stage `phase` begins: nothing for a boss with no word for it. */
function stageNote(role, phase) {
  const text = BOSS_PHASE_NOTES[role]?.[phase];
  return text ? { boss: { text, seconds: 3 } } : null;
}

/**
 * What the comms say of a Swarm (its design, §8): as it arrives, at its first change of shape, at its first Defend, and
 * as each command drone falls but the last (SWARM DOWN says that): its drones come to ram, or (`twoLeft`, `oneLeft`) its own are all gone; the last command drone may still throw some, so `oneLeft` never says that none will. Each has its own few ways of being said; one fight
 * says the same of its way throughout (its boss's `look`), the next may not.
 */
export const SWARM_SAYS = Object.freeze({
  arrive: ["LAUNCH SHIP ON SCOPE · DROPPING DRONES · HUNDREDS", 'A SHIP IS SHEDDING DRONES · HUNDREDS OF THEM', 'DRONES OFF A LAUNCH SHIP · HUNDREDS'],
  orders: ['THREE OF THEM GIVE THE ORDERS · WATCH THE LIGHTS', 'THREE BIG ONES CALL IT · THEY LIGHT AS THEY DO', "THREE DRONES FLY THE REST · HIT THEM WHEN LIT"],
  orders4: ['FOUR OF THEM GIVE THE ORDERS · WATCH THE LIGHTS', 'FOUR BIG ONES, TWO SQUADS EACH WAY · THEY LIGHT AS THEY CALL', 'FOUR DRONES FLY THE REST · HIT THEM WHEN LIT'],
  cover: ["THEY'RE COVERING IT · BREAK THROUGH, OR BREATHE", "IT'S CALLED THEM IN · PUNCH THROUGH, OR BREATHE", "THEY'RE CLOSING ROUND IT · CUT IN, OR WAIT"],
  two: ["THAT'S ONE · SOME WILL RAM, THE REST JOIN THE OTHERS", 'ONE DOWN · A FEW DIVE IN, THE REST CHANGE HANDS', 'FIRST ONE GONE · WATCH FOR RAMMERS · THE REST REGROUP'],
  twoLeft: ["THAT'S ONE · ITS DRONES ARE ALL GONE", 'ONE DOWN, AND NONE LEFT TO RAM · TWO TO GO', 'FIRST ONE GONE · TWO STILL GIVE THE ORDERS'],
  one4: ["THAT'S THREE · ONE LEFT, AND IT HAS THEM ALL", 'THREE DOWN · THE LAST ONE HAS THE REST', 'ONE LEFT · IT HAS ALL OF THEM, AND THROWS SOME'],
  two4: ["THAT'S TWO · TWO LEFT · SOME WILL RAM", 'TWO DOWN, TWO TO GO · WATCH FOR RAMMERS', 'HALF OF THEM GONE · THE REST REGROUP'],
  bare4: ['THAT ONE IS DOWN · IT HAD NONE LEFT TO RAM', 'ONE FEWER · ITS SQUAD WAS SPENT', 'THAT ONE IS GONE, ITS DRONES WITH IT'],
  one: ["THAT'S TWO · A FEW MORE WILL RAM · ONE LEFT", 'TWO DOWN · THE LAST ONE HAS THEM ALL NOW', 'ONE LEFT · IT HAS ALL OF THEM, AND THROWS SOME'],
  three: ["THAT'S THREE · THEY'RE GOING DARK", 'THREE DOWN · THE LIGHTS ARE GOING OUT', "THAT'S THE THIRD · THEY'VE STOPPED"],
  wakes: ["WAIT · ONE MORE JUST LIT UP · IT HAS ALL THE REST", "IT'S NOT OVER · A FOURTH, A BIG ONE · IT'S CALLING THEM", 'HOLD ON · A FOURTH WAS HIDING · THEY ANSWER TO IT'],
  more: ['MORE OF THEM, LEFT AND RIGHT · THEY GO TO THE LAST ONE', 'IT CALLED FOR MORE · BOTH SIDES · THIN THEM COMING IN', 'NEW DRONES FROM BOTH SIDES · THE LAST ONE CALLED THEM'],
  drill: ["IT'S A DRILL · BOOST CLEAR · ROCKS WON'T STOP IT", 'DRILL FORMING · OUTRUN IT OR SHOOT ITS POINT', "THEY'RE SPINNING UP A DRILL · BREAK ITS POINT, OR BOOST"],
  peels: ['SOME ARE BLINKING · THEY WANT YOUR HULL · BOOST CLEAR', 'A FEW ARE COMING TO CLAMP ON · SHOOT THEM OR BOOST', 'BLINKING ONES CLAMP ON · DO NOT LET THEM NEAR'],
  ship: ['LAUNCH SHIP IS BACK · THEY ARE BUILDING A WARSHIP', "MORE DRONES · THEY'RE MAKING A WARSHIP OF THEMSELVES", 'THEY ARE LINING UP INTO A WARSHIP'],
  oneLeft: ["THAT'S TWO · ONE STILL GIVES THE ORDERS", 'TWO DOWN · ONE BIG ONE TO GO', 'ONE LEFT · FINISH IT'],
});

/** What their cruiser over your base has marked, by name, which one of several of its kind. */
const markedName = ({ thing, nth }) => (thing === 'town' ? 'TOWN' : `${nameOfThing(thing).toUpperCase()}${nth ? ` ${nth}` : ''}`);
/** That cruiser's lines (cruiserabove.js), by `what` it does; its shot, as it leaves and as it lands, is seen and not said. */
const ABOVE_SAYS = Object.freeze({
  comes: (ev, name) => ['bad', `THE ${name} IS OVER CAIRN · CLIMB TO FIGHT IT`],
  marks: (ev, name) => (ev.at === 'sat' ? ev.first && ['bad', `THE ${name} AIMS AT THE SATELLITE · CLIMB TO STOP IT`] : ['bad', ev.first ? `THE ${name} MARKS ${ev.nth ? '' : 'THE '}${markedName(ev)} · SHOOT ITS MARKER DOWN` : `MARKED: ${markedName(ev)}`]),
  next: (ev) => ['bad', `NEXT MARK: ${markedName(ev)}`],
  lost: () => ['good', 'MARKER DOWN · ITS SHOT IS LOST'],
  lands: (ev) => (ev.dome ? ['good', 'THE DOME TOOK THE SHOT · IT IS DOWN'] : null),
  disarmed: (ev, name) => ['good', `THE ${name}'S ${ev.design === 'vigil' ? 'LENS' : 'BREECH'} IS BROKEN · IT TURNS AWAY`],
  leaves: (ev, name) => (ev.armed === false ? null : ['good', `THE ${name} IS OUT OF SHOTS · IT TURNS AWAY`]), // (its gun broken, that was said)
});
/** Their satellite over the ground you are on (satbelow.js), by `what` it does; its shot, as it leaves and lands, is seen and not said. */
const BELOW_SAYS = Object.freeze({
  above: () => ['bad', 'THE SATELLITE WE LEFT IS OVERHEAD · IT WILL FIRE DOWN ON US'],
  dark: () => ['good', 'THEIR SATELLITE HAS NO GUN LEFT TO FIRE DOWN WITH'],
  falls: () => ['good', 'THEIR SATELLITE IS COMING DOWN · KEEP OUT OF ITS RING'],
  struck: (ev) => (ev.guns ? ['good', `ITS WRECK TOOK ${ev.guns === 1 ? 'A GUN' : `${ev.guns} GUNS`} OF THEIRS`] : null),
  marks: (ev) => ['bad', ev.you ? `THEIR SATELLITE MARKS YOU · SHOOT ITS ${ev.side === 'bloom' ? 'SPORE' : 'MARKER'} DOWN OR GET CLEAR` : ev.army ? 'THEIR SATELLITE MARKS OUR VEHICLES · SHOOT ITS MARKER DOWN' : `THEIR SATELLITE MARKS ${ev.name ? ev.name.toUpperCase() : 'A SQUADMATE'}`],
  lost: () => ['good', 'MARKER DOWN · ITS SHOT IS LOST'],
  spent: () => ['good', 'THEIR SATELLITE IS OUT OF SHOTS'],
});
const belowSays = (ev) => { const said = BELOW_SAYS[ev.what]?.(ev); return said ? { news: news(...said, { key: 'their satellite' }) } : null; };
/** What goes on in the place of the attack you have just left (baseboth.js), as you come to the other. */
function crossedSays({ to, vehicles, drops, design, shots, here, ship, pods, names: [comes = 'DROPSHIP', drives = 'VEHICLE'] = [] }) {
  const n = (k, word) => `${k} ${word}${k === 1 ? '' : 'S'}`;
  if (to === 'space') return news(vehicles + drops > 0 ? 'bad' : 'plain', `THE GROUND HOLDS ITSELF${vehicles > 0 ? ` · ${n(vehicles, drives)} THERE` : drops > 0 ? ` · ${n(drops, comes)} LANDING` : ''}`);
  if (design === 'crescent') return ship === 'broken' ? news('good', 'THE CRESCENT IS BROKEN') : ship === 'gone' ? news('plain', 'THE CRESCENT IS GONE') : news('bad', ship === 'due' ? 'THE CRESCENT IS ON ITS WAY' : `THE CRESCENT IS STILL UP THERE · ${pods > 0 ? `${n(pods, 'POD')} IN ITS SEATS` : 'ITS SEATS ARE EMPTY'}`);
  const name = CRUISER_PLANS[design].name.toUpperCase();
  return shots === 0 ? news('good', 'THE SKY IS CLEAR OF THEIR CRUISER') : news('bad', here ? `THE ${name} IS STILL UP THERE · ${n(shots, 'SHOT')} LEFT` : `A ${name} IS ON ITS WAY`);
}
/** …each in the place of the one before it of its kind, and of no other said in the same step. */
const ABOVE_KEYS = Object.freeze({ comes: 'cruiser above', leaves: 'cruiser above', disarmed: 'cruiser above', next: 'its mark', marks: 'its mark', lost: 'its shot', lands: 'its shot' });
function satelliteSays(ev) {
  const its = { key: 'cairn cruiser' };
  switch (ev.what) {
    case 'struck': return { news: news('bad', ev.sears ? `SATELLITE SEARED · IT IS OUT FOR A WHILE · ${ev.left} MORE AND IT BREAKS` : `THE SATELLITE IS HIT · ${ev.left} MORE AND IT BREAKS`, its) };
    case 'wakes': return { news: news('good', 'THE SATELLITE WORKS AGAIN', { key: 'satellite' }) };
    case 'broken': return { news: news('bad', `SATELLITE BROKEN · ${ev.faster ? 'THEY FIRE FASTER ON CAIRN' : 'REPAIRS GO HOME AGAIN'}`, its) };
    case 'shield': return { news: news('good', "THE SATELLITE'S SHIELD IS BACK", { key: 'satellite' }) };
    case 'mends': return ev.first ? { news: news('good', 'A SHIP OF OURS MENDS AT THE SATELLITE', { key: 'satellite' }) } : null;
    case 'free': return { news: news('plain', 'BERTH FREE · SLOW DOWN TO DOCK', { key: 'satellite' }) };
    case 'docked': return { news: news('good', 'SHIELD FULL · HALF YOUR HULL BACK', { key: 'satellite' }) };
    case 'ready': return { news: news('good', ev.first ? 'GREAT GUN READY · IT FIRES WHERE YOU HIT' : 'GREAT GUN READY', { key: 'great gun' }) };
    case 'fires': return { news: news('good', `${ev.own ? "CAIRN'S" : 'YOUR'} MARK · GREAT GUN HIT ${ev.on === 'cruiser' ? `THE ${ev.design.toUpperCase()}` : ev.on === 'dropship' ? 'A DROPSHIP' : ev.on === 'pod' ? 'A POD' : ev.count > 1 ? `${ev.count} VEHICLES` : 'A VEHICLE'}`, { key: 'great gun' }) };
    case 'saw': return { news: news('good', `THE SATELLITE SAW THEM · ${ev.count === 1 ? 'A SHIP OF OURS IS' : `${ev.count} SHIPS OF OURS ARE`} UP`, { key: 'satellite' }) };
    case 'held': return { news: news('good', 'THE SATELLITE HELD', { key: 'satellite' }) };
    default: return null;
  }
}
function aboveSays(ev) {
  const said = ABOVE_SAYS[ev.what]?.(ev, CRUISER_PLANS[ev.design].name.toUpperCase());
  return said ? { news: news(...said, { key: ABOVE_KEYS[ev.what] }) } : null;
}

/** The Swarm's line `what` (see SWARM_SAYS), as this fight says it. */
const swarmSays = (what, sim, tone = 'plain') => ({ news: news(tone, SWARM_SAYS[what][(sim.boss?.look ?? 0) % SWARM_SAYS[what].length], { key: `swarm ${what}` }) });

/** What of your base has broken, by name, or counted past two. */
const outpost = (side) => `${side.toUpperCase()} OUTPOST`;
const thingName = ({ at, thing }) => (thing === 'wall' ? `WALL ${at.slice(4)}` : thing === 'post' ? outpost(at.slice(4)) : nameOfThing(thing).toUpperCase());
const brokenAt = (all) => (all.length === 1 && all[0].at === 'port' ? `PORT HIT · PAYS ${PORT_PAYS[all[0].level - 1]} TILL FIXED` : all.length === 1 && all[0].thing === 'post' ? `${thingName(all[0])} HIT · LEVEL ${ROMAN[all[0].level]} BROKEN` : all.length > 2 ? `${all.length} THINGS BROKEN` : `${all.map(thingName).join(', ')} BROKEN`);

/** `seconds` as the HUD's clock, rounded up: '2:30', '0:07'. */
export const clock = (seconds) => {
  const s = Math.max(0, Math.ceil(seconds - 1e-9));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** What there is to do on a planet of `biome`, as the goal line has it. */
export const groundGoal = (biome) => (biome === GAS ? 'DESTROY THE TARGETS ON THE WORKS' : biome === SHORE ? 'BREAK THE REACTOR OF EACH YARD' : 'DESTROY THE GROUND TARGETS');
/** The biome of the planet below, for a planet sector still in space. */
export const biomeBelow = (sim) => sim.plan?.planets?.[sim.plan.descent]?.type;

/** Where a sector is: its environment, or on a surface its biome. */
export function placeLabel(sim) {
  if (sim.baseFight) return 'CAIRN';
  return (sim.terrain ? (sim.terrain.plan.biome === GAS ? 'gas giant' : sim.terrain.plan.biome === SHORE ? 'the Breaking Shore' : `${sim.terrain.plan.biome} surface`) : ENVIRONMENT_NAMES[sim.plan.environment]).toUpperCase();
}

/** A side's short name. */
const shortName = (side) => SIDES[side]?.short ?? side;

/** The longest a card's or a turning point's head may be, and its line under. */
export const HEAD_MAX = 20, UNDER_MAX = 44;

/** Seconds a great shot's card stays up (your death's stays). */
const DANGER_TIME = 1.8;
/** How a turning point ranks against another: the lesser gives way. NOW: what to do at once. */
const SMALL = 1, BIG = 2, NOW = 3;

/** The centre's card. */
const danger = (head, more) => ({ head, seconds: DANGER_TIME, ...more });
/** A card for what ship `id` is winding up at you: it goes when that ship dies. */
const windUp = (sim, id, head, more) => danger(head, { still: () => sim.enemies.some((e) => e.id === id && e.alive), ...more });

/** A turning point of the fight, a stronger line in the comms: its head over its line under, `tone` as news has it. */
const turn = (rank, tone, head, under, more) => ({ key: head, rank, tone, head, under, ...more });

/**
 * A line of news: `tone` colours its edge ('good', 'bad', 'money' or 'plain'); the same `key` again within its time
 * joins it, `join(values)` wording the lot (the newest text without one). `ends` a goal, or is one come up mid-fight: read out.
 * `quiet`: never read out.
 */
const news = (tone, text, more) => ({ key: text, tone, text, ...more });
/** Your Garage's vehicles in an attack, and what is said of them: `(which one, how many stand or how many quick repairs are left)`. */
const VEHICLE_SAYS = Object.freeze({ tank: 'TANK', flaktank: 'FLAK TANK', siegegun: 'SIEGE GUN', rack: 'ROCKET RACK', shield: 'SHIELD CARRIER', greatrockets: 'GREAT ROCKETS', arcgun: 'ARC GUN' });
const GARAGE_SAYS = Object.freeze({
  out: (_, n) => ({ news: news('good', n > 1 ? 'YOUR VEHICLES ARE GOING OUT' : 'YOUR VEHICLE IS GOING OUT', { key: 'garage' }) }),
  hurt: (kind) => ({ news: news('bad', `YOUR ${kind} HURT · GOING IN`, { key: 'garage hurt' }) }),
  lost: (kind, n) => ({ news: news('bad', `YOUR ${kind} LOST · ${n > 0 ? `${n} LEFT` : 'NONE LEFT'}`, { key: 'garage lost' }) }),
  quick: (_, n) => (n === 0 ? { news: news('bad', 'GARAGE: NO QUICK REPAIRS LEFT', { key: 'garage quick' }) } : null),
});
/** Who flies beside a dropship over your base, by role: one of them, and more. */
const ESCORT_SAYS = Object.freeze({ gunboat: ['A GUNBOAT', 'GUNBOATS'], frigate: ['A MISSILE FRIGATE', 'MISSILE FRIGATES'], aegis: ['AN AEGIS', 'AEGISES'], tether: ['A TETHER', 'TETHERS'], strafer: ['A STRAFER', 'STRAFERS'], dart: ['A DART', 'DARTS'] });
/** What a raid on your base is told as going for. */
const RAID_FOR = Object.freeze({ tower: 'THE TOWER', gun: 'A GUN', building: 'A BUILDING', port: 'THE PORT', vehicles: 'YOUR VEHICLES' });
/** What a great walker's attack on a wingman is told as, and what of it is news to you. */
const WALKER_ON = Object.freeze({ shell: 'SHELL', cone: 'CONE FIRE', stamp: 'A STAMP', flak: 'FLAK', salvo: 'MISSILES', wheel: 'ALL ITS GUNS', sweep: 'ITS BEAM', curtain: 'ITS FIRE', rockets: 'ROCKETS', missiles: 'MISSILES', vents: 'ITS CORE' });
const WALKER_SAYS = Object.freeze({
  woken: ['plain', "IT'S TURNED ON YOU · KNEES FIRST"],
  wokenKeep: ['plain', "IT'S TURNED ON YOU · KNEES, OR ITS GUNS"],
  wokenGantry: ['plain', "IT'S TURNED ON YOU · KNEES, OR ITS BEAM GUN"],
  beamless: ['good', "ITS BEAM GUN'S GONE · NO MORE SWEEPS"],
  blind: ['good', "THAT SIDE'S BLIND · IT MUST TURN"],
  open: ['good', 'ITS CORE IS OPEN'],
  calm: ['plain', "IT'S GONE BACK TO ITS WORK"],
});
const WALKER_WOKEN = Object.freeze({ keep: 'wokenKeep', gantry: 'wokenGantry' });
const walkerSays = (ev) => {
  const said = WALKER_SAYS[ev.what === 'woken' ? WALKER_WOKEN[ev.walker] ?? 'woken' : ev.what === 'gun' ? (ev.blind ? 'blind' : ev.gun === 'beam' && 'beamless') : ev.what];
  return said ? { news: news(...said) } : null;
};
/** The same of a diving warship's. */
const DIVER_ON = Object.freeze({ missiles: 'MISSILES', spout: 'A SPOUT', shells: 'BIG GUNS' });
const DIVER_SAYS = Object.freeze({
  woken: ['plain', "IT'S TURNED ON YOU · HIT ITS VENTS WHEN THEY OPEN"],
  calm: ['plain', "IT'S GONE BACK TO ITS WORK"],
  flinch: ['plain', 'YOU HURT IT · IT DIVES EARLY, FIRING'],
});
/** …and of a sky fortress's. */
const FORT_ON = Object.freeze({ flak: 'FLAK', rockets: 'ROCKETS', missiles: 'MISSILES', beam: 'ITS BEAM' });
const FORT_SAYS = Object.freeze({
  woken: ['plain', "IT'S TURNED ON YOU · SHOOT OUT TWO OF ITS FANS"],
  calm: ['plain', "IT'S GONE BACK TO ITS WORK"],
  falls: ['good', 'IT LAUNCHES NO MORE · ITS CORE IS BARE, UNDER IT'],
  answers: ['plain', 'YOU HURT IT · NOW IT FIRES EVERYTHING'],
});
/** A boss's big attack on a wingman (`mate`, see sim/bossquarry.js): one line in the comms, the newest in its place, nothing in your way. */
const onMate = (ev, sim, what) => {
  const callsign = sim.wing.find((w) => w.id === ev.mate)?.callsign;
  return callsign ? { news: news('plain', `${what} ON ${callsign}`, { key: 'on a wingman' }) } : null;
};
const kit = (text, more) => ({ key: text, text, ...more });

/** The first plate and the first platform your capital loses in a battle (see capitalguard.js), by role. */
const GUARDS_LOST = Object.freeze({ shieldplate: 'OUR CAPITAL LOST A SHIELD PLATE', gunplatform: 'OUR CAPITAL LOST A GUN PLATFORM' });

/** What the ship you left does with what you bought for it (sim/oldship.js), told as it first does it. */
const OLD_SHIP = Object.freeze({
  plates: ['bad', 'ITS SHIELD PLATES ARE OUT · YOUR OLD ONES'],
  platforms: ['bad', 'ITS GUN PLATFORMS FIRE ON US · YOU PAID FOR THEM'],
  rails: ['bad', 'ITS SHIPS COME OFF YOUR LAUNCH RAILS'],
  quick: ['bad', 'YOUR OLD CREWS MEND ITS SHIPS FAST'],
  foundry: ['bad', 'YOUR OLD FOUNDRY GIVES THEIR SHIPS SHIELD CELLS'],
  armour: ['bad', 'ITS LEADERS WEAR YOUR AXE PLATES'],
  shelter: ['bad', 'NEAR IT, THEIR SHIELDS COME BACK FASTER'],
  tug: ['bad', 'YOUR OLD TUG BROUGHT IT A WRECK TO PATCH WITH'],
});
/** …and what of it you shoot off, the first of each, by role. */
const OLD_SHIP_LOST = Object.freeze({ shieldplate: 'YOUR OLD SHIELD PLATE IS SHOT OFF', gunplatform: 'YOUR OLD GUN PLATFORM IS DOWN', menddrone: 'ITS REPAIR DRONES ARE GONE', tug: 'YOUR OLD TUG IS DOWN' });
const OLD_SHIP_SAYS = new Set(['explode', 'decoysOut', 'flaresOut', 'dronesMended']);
/** The words of `ev`, an event of what your old ship has out (its `foe` set), or null. */
function oldShipNews(ev) {
  switch (ev.type) {
    case 'explode': return (ev.first || ev.last) && OLD_SHIP_LOST[ev.role] ? { news: news('good', OLD_SHIP_LOST[ev.role]) } : null;
    case 'decoysOut': return ev.first ? { news: news('bad', 'ITS DECOYS DRAW OFF OUR BOMBERS · YOUR OLD ONES') } : null;
    case 'flaresOut': return ev.first ? { news: news('bad', 'ITS FLARES STOP OUR MISSILES · YOU PAID FOR THEM') } : null;
    case 'dronesMended': return ev.first ? { news: news('bad', `YOUR OLD DRONES MENDED ITS ${ev.role === BAY ? 'BAY' : 'GUN'}`) } : null;
    default: return null;
  }
}

/** What a Storm Fort's doings mean, each said once a fight, as it first comes at you. */
const STORM_FIRST = Object.freeze({
  gas: 'LAYING GAS · LIGHTNING FOLLOWS IT',
  feel: 'THAT GAS IS FEELING FOR SHIPS · SPREAD OUT, OR PUT A ROCK IN ITS WAY',
  speared: 'WIRED TO IT · PULL TILL IT SNAPS, OR SHOOT THE GUN',
  wall: "RODS OUT AHEAD OF YOU · THAT'LL BE A WALL",
  spin: "ITS RING'S SPINNING UP · GO OVER IT OR UNDER IT",
  coil: "COIL DOWN · ITS BUBBLE'S WEAKER",
  vent: 'STORM COMING OUT OF IT · FLY BETWEEN THE GLOWING PATHS, OR GET IN CLOSE',
  spent: "IT'S SPENT AND GONE COLD · HIT IT NOW",
  wakes: 'COILS LIGHTING AGAIN · ITS BUBBLE IS COMING BACK',
  inside: 'UNDER ITS BUBBLE · YOU HIT HARDEST FROM IN HERE',
});
/** …and what of its is on a wingman. */
const STORM_ON = Object.freeze({ glint: 'DART', gas: 'BOLT', feel: 'CHAIN LIGHTNING', wall: 'WALL', gather: 'THE GREAT STRIKE' });

/** What each of the Gate's attacks asks of you, the first time it comes. */
const GATE_FIRST = {
  wall: 'A WALL OF FIRE · ONE SLICE IS OPEN · BE IN IT', pinwheel: 'ITS ARMS SWEEP ROUND · OUT OF ITS PLANE', lid: 'FIRE FALLS ALL ROUND YOU · OUT UNDER IT', oldwar: 'ITS SHIPS FIRE AT EACH OTHER · KEEP BETWEEN THEM', slot: 'FLAK ABOVE AND BELOW · FLY THE SLOT',
  cartwheel: 'IT ROLLS OVER YOU · THROUGH BETWEEN TWO SPOKES', rope: 'SIX BEAMS TWIST TIGHT · INTO THE MIDDLE', cuts: 'ITS HORNS SLASH · OUT OF THE LINE',
  letgo: 'A WARSHIP LETS GO · OUT OF HER LINE', millstones: 'ITS WHEELS CLAP SHUT · THROUGH THE MIDDLE OR WELL AWAY', geysers: 'FIRE STANDS UP FROM ITS PLATES · OFF THE ONES THAT GLOW',
  spring: 'IT LEAPS AT ITS WRECKS · OUT OF THE LANE', flower: 'FIRE COMES DOWN ALL ROUND IT · IN CLOSE', whole: 'ITS RING IS COMING HOME · OUT OF ITS PLANE',
  hollow: 'GREEN · INSIDE THE BARREL IS SAFE', filled: 'ITS EYE FILLS · OUT OF THE MIDDLE',
};
/** What a Devilfish does, told the first time it does it to you… */
const RAY_FIRST = Object.freeze({
  ripple: 'ITS GUNS GO ONE BY ONE · FLY WHERE ONE STAYED DARK',
  drill: "IT'S ROLLING IN · STAY WITH THE CLEAR MIDDLE",
  horns: 'HORNS OPENING · CLIMB OR DIVE',
  again: 'HERE IT COMES AGAIN · TURN BACK',
  lance: "ITS TAIL'S ON YOU · BREAK WHEN THE LINE STOPS",
  whip: 'TAIL LASHING · CLIMB OR DIVE',
  cross: 'WINGS FORWARD · SLIP THROUGH THE HOLES',
  breach: 'COMING UP AT YOU · CROSS THE BAR OF LIGHT',
  noose: "IT'S DRAWING FIRE ROUND YOU · CLIMB OR DIVE",
  shears: 'TWO BEAMS CLOSING · CLIMB OR DIVE',
  cling: 'ITS GLOW IS ON YOU · YOUR SHIELD WAITS TILL IT FADES',
  shut: 'ITS JOINTS ARE OPEN · HIT IT NOW',
});
/** …and what of its is on a wingman. */
const RAY_ON = Object.freeze({ ripple: 'GUNS', drill: 'GUNS', horns: 'HORNS', lance: 'BEAM', whip: 'TAIL', cross: 'GUNS', breach: 'BREACH', noose: 'FIRE' });

/** A Ghost takes your tail: the first time in a fight, and after. */
const ON_YOUR_SIX = 'ON YOUR SIX', SHAKE_IT = `${ON_YOUR_SIX} · TURN HARD, SLOW DOWN OR BOOST`;

/** …you sit behind it, the first time. */
const TAIL_GUN = 'TAIL GUN · GET OFF ITS SIX';
/** …and it fades, the first time, and shows itself again to strike. */
const GONE_DARK = 'GONE DARK · WATCH FOR ITS WISPS';
/** …with two false ones beside it, the first time in a fight and after. */
const THREE = 'THREE GHOSTS', TWO_FALSE = `${THREE} · TWO ARE FALSE · A HIT TEARS THEM`;
/** …and it jumps, once or three times running, the first time in a fight and after; and its jump is broken. */
const IT_JUMPED = 'IT JUMPED', AND_AGAIN = 'IT JUMPS AGAIN · WATCH FOR ITS LIGHT', JUMP_BROKEN = 'JUMP BROKEN · IT IS STUNNED';
const _from = new Vector3(), _q = new Quaternion();
/** Which way off your nose `pos` is, in words: HIGH LEFT, LOW, AHEAD, and with it behind you HIGH BEHIND, BEHIND LEFT. */
export function wayTo(pos, { position, quaternion }) {
  const { x, y, z } = _from.copy(pos).sub(position).normalize().applyQuaternion(_q.copy(quaternion).invert());
  const high = Math.abs(y) > 0.35 ? (y > 0 ? 'HIGH' : 'LOW') : '', side = Math.abs(x) > 0.35 ? (x > 0 ? 'RIGHT' : 'LEFT') : '', behind = z > 0.35;
  if (behind) return Math.abs(y) > Math.abs(x) ? `${high} BEHIND`.trim() : `BEHIND ${side}`.trim();
  return `${high} ${side}`.trim() || 'AHEAD';
}
/** What a Ghost's doings say (`ev`), all in the comms: null for one that says nothing. */
function ghostSays(ev, sim) {
  if (ev.what === 'jumped') return ev.told && ev.triple ? { news: news('bad', AND_AGAIN, { key: IT_JUMPED }) } : ev.told ? { news: news('bad', `${IT_JUMPED} · ${wayTo(ev.pos, sim.player.flight)}`, { key: IT_JUMPED }) } : null;
  if (ev.what === 'broken') return { news: news('plain', JUMP_BROKEN) };
  if (ev.mate) return onMate(ev, sim, BOSS_NAMES.ghost);
  if (ev.what === 'chase') return { news: news('bad', ev.first ? SHAKE_IT : ON_YOUR_SIX, { key: ON_YOUR_SIX }) };
  if (ev.what === 'tail') return { news: news('plain', TAIL_GUN) };
  if (ev.what === 'fade') return ev.first ? { news: news('plain', GONE_DARK) } : null;
  if (ev.what === 'strike' && ev.three) return { news: news('bad', ev.first ? TWO_FALSE : `${THREE} · ${wayTo(ev.pos, sim.player.flight)}`, { key: THREE }) };
  return ev.what === 'strike' ? { news: news('bad', `${BOSS_NAMES.ghost} ${wayTo(ev.pos, sim.player.flight)}`, { key: 'ghost strikes' }) } : null;
}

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
 * `wound`: the story's living hull (wound.js), which costs nothing to lose.
 */
export function defendText(ev, wound = false) {
  if (wound) return ev.type === 'stationWarn' ? `THE HULL AT ${Math.round(100 * ev.share)}%` : ev.type === 'stationHeld' ? 'THE WOUND IS CLOSED' : 'THE HULL IS LOST · THERE ARE OTHERS';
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
  wing: 'WING FULL · NO ROOM', phase: 'NO FIGHTERS NOW', alone: 'YOU FACE IT ALONE',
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
export const swapMessage = (id) => ({ news: news('plain', `${SHIPS[id].name.toUpperCase()} READY`, { ends: true }) });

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
 * A sector (or a leg of one) arriving: a turning point naming its kind (a squadron's, an objective's, a planet sector's)
 * over where it is or, an ordinary one, the sector over its place; who attacks and the twist are news. What to do is the
 * status line's (arrivalGoal).
 */
export function arrivalMessage(sim, opens = false) {
  if (sim.snare) return { news: news('bad', 'SNARED · BREAK ITS THREE CLAWS') };
  const where = whereText(sim);
  const role = isSquadron(sim.mix) && !sim.duel ? (sim.mix.role === 'defence' ? 'DEFENCE' : 'ATTACK') : null;
  const kind = sim.front ? (sim.terrain ? 'FRONT LINE' : 'FRONT LINE BELOW') : sim.stage === 'space' && !sim.baseFight ? 'PLANET SECTOR' : role ? (sim.mix.wing === 0 ? 'HOME DEFENCE' : `SQUADRON ${role}`) : ['escort', 'defend', 'intercept', 'beacon', 'wound', 'standoff', 'lastwatch', 'starwake'].includes(sim.mission?.kind) ? (sim.mission.kind === 'lastwatch' ? 'THE LAST WATCH' : sim.mission.kind === 'starwake' ? (sim.starwake.waits ? 'THE GATE' : MARKS) : sim.mission.kind.toUpperCase()) : null;
  // `opens`: a fleet battle or a capital raid, whose own opening line says where it is (one line, not two).
  const head = opens ? undefined : sim.duel ? turn(SMALL, 'plain', 'SQUADRON DUEL', 'Break them before they break you') : kind ? turn(SMALL, 'plain', kind, where) : turn(SMALL, 'plain', `SECTOR ${sim.sector}`, placeLabel(sim));
  const lines = [];
  if (role) {
    const holder = shortName(sim.territory.sides[0]).toUpperCase();
    lines.push(news('plain', role === 'DEFENCE' ? `THE ${holder} ATTACKS` : `ATTACK INTO ${holder} SPACE`));
  }
  if (twistNote(sim.twist)) lines.push(news(TWIST_TONES[sim.twist], twistNote(sim.twist)));
  if (sim.baseFight?.handBack) lines.push(news('plain', sim.baseFight.inSpace ? 'DIVE AT CAIRN TO GO DOWN' : 'CLIMB TO GO ABOVE')); // (an attack fought in both places)
  return lines.length > 0 ? { turn: head, news: lines } : { turn: head };
}

/** What the comms say of a take-off's part to a pilot new to it (see sim/takeoff.js). */
export const takeoffMessage = (part) => ({ news: news('plain', {
  coming: `CAIRN · HOLD ${keyText('boost').toUpperCase()} TO LAND AT ONCE`, strip: 'THROTTLE UP', air: 'CLEAR · LOOK ROUND AS LONG AS YOU LIKE · CLIMB TO LEAVE', space: `HOLD ${keyText('boost').toUpperCase()} TO JUMP`,
}[part]) });
/** …and to anyone whose base has \`n\` things broken. */
export const hurtMessage = (n) => ({ news: news('bad', `CAIRN IS HURT · ${n} BROKEN`) });
/** What the first beacon's sector says (see beacon.js): the tender in its berth, the reactor held by fire, the beacon lit, or the tender lost, which costs nothing. */
export const beaconText = ({ type }) => (type === 'tenderDocked' ? 'THE TENDER IS IN · HOLD THEM OFF WHILE IT STARTS' : type === 'beaconStall' ? 'THE REACTOR STOPS UNDER FIRE · GET THEM OFF THE TENDER' : type === 'beaconLit' ? 'THE BEACON IS LIT' : 'THE TENDER IS LOST · THERE ARE OTHERS');

/** An attack's waves, as the comms count them (see sim/basefight.js). */
const NTH = Object.freeze(['FIRST', 'SECOND', 'THIRD', 'FOURTH', 'FIFTH']);

/** How an attack on it that you skipped ended (`held`, see run.js), said in the sector after. */
export const heldMessage = ({ by, broken, wrecks = 0 }) => ({ news: news(broken || wrecks ? 'bad' : 'good', `CAIRN HELD OFF THE ${shortName(by).toUpperCase()} · ${[(broken || !wrecks) && `${broken || 'NOTHING'} BROKEN`, wrecks && `${wrecks} ${wrecks === 1 ? 'VEHICLE' : 'VEHICLES'} LOST`].filter(Boolean).join(' · ')}`) });
/** What its yard mended as the last sector was cleared, said in the one after. */
export const yardMessage = (mended) => ({ news: news('good', `YOUR YARD MENDED ${thingName(mended)}`) });

/** What a Bloom pilot's own ground asks (see landingforce.js). */
export const LANDING_GOAL = 'DEFEND THE NESTS · DOWN THE LANDING FORCE';

/** What to do as a sector arrives, on the status line until its fight starts. */
export function arrivalGoal(sim) {
  const kind = sim.mission?.kind;
  if (kind === 'escort') return 'GET THE CONVOY THROUGH';
  if (kind === 'beacon') return 'GUARD THE TENDER UNTIL THE BEACON FIRES';
  if (kind === 'wound') return 'KEEP THE SCRAPPERS OFF UNTIL THE WOUND CLOSES';
  if (kind === 'standoff') return 'KEEP THE ROGUES OFF BOTH SHIPS';
  if (kind === 'lastwatch') return 'BEAT THE OLD GUARD';
  if (kind === 'starwake') return sim.starwake.waits ? 'BREAK THE GATE' : 'ONE ON ONE';
  if (kind === 'defend') return `HOLD THE STATION ${clock(DEFEND_TIME)}`;
  if (kind === 'intercept') return `STOP THE COURIER · ${clock(INTERCEPT_TIME)}`; // short: the courier's bar is beside it
  const n = sim.waveTotal - (sim.firstWave ?? 0); // after a jump trap, its first wave is behind you
  if (sim.duel) return 'CLEAR THE WAVE, THEN THEIR SQUADRON';
  const waves = n === 1 ? 'CLEAR THE WAVE' : `CLEAR ${n} WAVES`;
  if (sim.stage === 'space') return n === 0 ? 'DESCEND' : `${waves}, THEN DESCEND`;
  if (sim.landing) return LANDING_GOAL;
  if (sim.terrain && sim.objective) return groundGoal(sim.terrain.plan.biome);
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

/** What a target other than an ordinary one is called as it goes down: a landing force's ship (a beachhead with its burner or its gun, whichever was last), a yard with its reactor. */
const TARGET_DOWN = Object.freeze({ dropship: 'DROPSHIP DOWN', burner: 'BEACHHEAD DOWN', shellpod: 'POD DOWN', reactor: 'YARD BROKEN' });

/** The warship of navy `side` in the standoff (sim/standoff.js). */
const shipOf = (side) => CAPITAL_NAMES[SHIPS_MET.find((s) => s.side === side).design];

/** What did a sector's clear (a sectorClear event), as news. */
function clearedBy(ev) {
  const o = ev.objective;
  if (o?.kind === 'intercept') return o.won ? 'COURIER DOWN' : 'COURIER ESCAPED';
  if (o?.kind === 'escort') return o.won ? `ESCORT WON · ${o.saved}/${o.total} THROUGH` : 'ESCORT LOST';
  if (o?.kind === 'wound') return o.won ? 'THE HULL IS WHOLE' : 'THE HULL IS LOST';
  if (o?.kind === 'lastwatch') return 'HE HAS COME IN';
  if (o?.kind === 'starwake') return o.again ? 'THE WAY IS OPEN' : 'THE STARWAKE IS YOURS';
  if (o?.kind === 'standoff') return o.won ? 'NOBODY FIRED' : 'THE WAR GOES ON';
  if (o?.kind === 'beacon') return o.won ? 'THE ROAD IS OPEN' : 'THE BEACON STAYS DARK';
  if (o?.kind === 'defend') return !o.won ? 'STATION LOST' : o.saved < o.total ? `STATION HELD · ${o.saved}/${o.total} STANDING` : 'STATION HELD';
  if (ev.battle === 'won') return `BATTLE WON${ev.finished ? ' · YOU FINISHED IT' : ''}`;
  if (Object.hasOwn(CAPITAL_NAMES, ev.role)) return `${CAPITAL_NAMES[ev.role]} CRIPPLED`;
  if (ev.role) return `${BOSS_NAMES[ev.role]} DOWN`;
  if (ev.duel) return 'DUEL WON';
  if (ev.front) return 'FRONT LINE WON';
  if (ev.held !== undefined) return `CAIRN HELD · ${ev.held > 0 ? ev.held : 'NOTHING'} BROKEN`;
  if (ev.groundHeld !== undefined) return ev.groundHeld ? 'LANDING FORCE DOWN' : 'NESTS LOST';
  return ev.surface === undefined ? 'FINAL WAVE DOWN' : ev.surface > 0 ? 'GROUND TARGETS DOWN' : 'SURFACE CLEAR'; // no role: a boss-less sector's final wave or surface
}

/**
 * A sector cleared: SECTOR CLEAR over what it paid (the clear bonus, the boss's and a surface's targets'), what did it
 * and anything taken off as news. A lost battle's half clear (your capital fallen, the rival's crippled after) is no
 * sector cleared, and never says so.
 */
function clearMessage(ev) {
  if (ev.battle === 'lost') {
    return {
      turn: turn(BIG, 'good', 'CAPITAL CRIPPLED', `Half clear bonus · +${scoreText(ev.bonus + ev.boss)}`),
      news: news('good', clearedBy(ev), { ends: true }),
    };
  }
  const o = ev.objective, failed = o && !o.won;
  const pay = failed ? ev.bonus : ev.bonus + ev.boss + (ev.surface ?? 0);
  const cost = (o?.deduction ?? 0) + (ev.surfaceCost ?? 0); // an objective's deduction, or what a convoy's escapes took
  return {
    turn: turn(BIG, 'good', 'SECTOR CLEAR', `+${scoreText(pay)}${ev.flawless && !failed ? ' · FLAWLESS' : ''}`),
    news: news(failed ? 'bad' : 'good', `${clearedBy(ev)}${cost > 0 ? ` · −${scoreText(cost)}` : ''}`, { ends: true }),
  };
}

/** The first hit on a shield dome: what holds it up (a generator, relays or both, see world.js domeHit's sources). */
export function shieldedText({ generator, relays }) {
  if (!relays) return 'SHIELDED · FIND ITS GENERATOR';
  const them = relays === 1 ? 'RELAY' : `${relays} RELAYS`;
  return `SHIELDED · FIND ITS ${generator ? `GENERATOR AND ${them}` : them}`;
}

/** What a rival is to you: a nemesis by their title, one sworn (story.js) by whom they want in place of their `tier`. */
const standingOf = ({ title, sworn }, tier = null) => [title?.toUpperCase() ?? 'RIVAL', sworn ? `SWORN · ${sworn}` : tier].filter(Boolean).join(' · ');

/** A named pilot arriving, a rival of yours with a star and what they are to you. A flight of two or more says it once, by its leader, with its count. */
function pilotArrival(ev, sim) {
  if (ev.lead === false) return null; // a flight's leader names it
  const count = ev.flight > 1 ? `${sim.duel || sim.battleStatus?.() ? 'SQUADRON' : 'FLIGHT'} OF ${ev.flight}` : null;
  const tier = ev.tier.toUpperCase();
  const who = ev.rival ? [`${ev.callsign} ★ ARRIVES`, standingOf(ev, tier)] : [`${ev.callsign} ARRIVES`, ev.title?.toUpperCase(), tier];
  const text = [...who, count].filter(Boolean).join(' · ');
  const line = news('bad', text, { key: `arrives ${ev.callsign}` });
  return ev.rival ? { news: { ...line, quiet: true }, say: text } : { news: line }; // a rival's is read out whatever else is
}

/** A pilot's line on the radio, in the voices. */
function callout(ev) {
  const foe = ev.foe === true;
  const mark = SIDE_MARKS[ev.echo ? 'bloom' : foe || ev.officer ? ev.side ?? 'rogue' : 'ally'];
  return {
    voice: {
      name: ev.name.toUpperCase(), text: ev.text, foe, ...(ev.officer && { officer: true }), rival: ev.rival === true, css: mark.css, shape: mark.shape,
      talk: ev.talk?.id ?? null, weight: ev.what === 'space' ? URGENT : (CALLS[ev.what] ?? RIVAL_CALLS[ev.what])?.priority ?? 1, ...(ev.echo ? { echo: true } : {}),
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

/** A duel's end: the side that breaks is a turning point, a draw is news. */
function duelOver(result) {
  if (result === 'won') return { turn: turn(BIG, 'good', 'THEY BREAK OFF') };
  if (result === 'lost') return { turn: turn(BIG, 'bad', 'WE BREAK OFF', 'The way out is open') };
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

/** Your capital's core exposed: a turning point. The rival's says what to do about it instead (see 'finisherOpen'), and this as news. */
function coreLine(ev, sim) {
  if (!ours(sim.capitals.find((c) => c.id === ev.id), sim)) return { news: news('good', 'THEIR CORE IS EXPOSED', { ends: true }) };
  return { turn: turn(BIG, 'bad', 'CORE EXPOSED', 'Ours · your capital is going down') };
}

/** A fleet's last twelve let go (see commander.js): a turning point once a battle, saying whose, the other fleet's after it as news. */
function reserveLine(ev, sim) {
  const mine = ours(sim.capitals.find((c) => c.id === ev.id), sim);
  return {
    turn: turn(BIG, 'plain', 'RESERVES OUT', mine ? 'Ours · our reserve is launching' : 'Theirs · their reserve is launching', {
      once: 'reserves', again: news(mine ? 'good' : 'bad', mine ? 'OUR RESERVE IS OUT' : 'THEIR RESERVE IS OUT', { ends: true }),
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
 * Where event `ev` says its words in `sim`: `{ centre?, turn?, news?, kit?, voice?, boss?, flash? }`, or null when it has none
 * (the screen says it some other way).
 */
export function messageFor(ev, sim) {
  if (ev.foe && OLD_SHIP_SAYS.has(ev.type)) return oldShipNews(ev);
  switch (ev.type) {
    case 'explode': {
      const lines = fightNews(ev, sim);
      if (lines) return lines.length > 0 ? { news: lines } : null;
      if (GUARDS_LOST[ev.role]) return ev.first ? { news: news('plain', GUARDS_LOST[ev.role]) } : null;
      if (ev.role === 'menddrone') return ev.last ? { news: news('plain', 'OUR REPAIR DRONES ARE LOST') } : null;
      if (ev.role === 'relay') return { news: news('good', 'RELAY DOWN · REINFORCEMENTS CUT') };
      return ev.role === 'tender' ? { news: news('good', 'MINE TENDER DOWN') } : null;
    }
    case 'starwakeCommunion': return ev.what === 'opens' && !ev.before ? { news: news('plain', 'STRANGE SIGHTS · PAUSE TO SHOW LESS OF THEM') } : null;
    case 'destroyerIn': return { news: news('bad', 'DESTROYER ON THE FIELD') };
    case 'destroyerBare': return { news: news('good', 'ITS SIDES ARE BARE') };
    case 'destroyerDisarmed': return { news: news('good', ev.what === 'gun' ? 'ITS GUN IS OFF · NO MORE RAILGUN' : 'ITS DISH IS OFF · IT TURNS NOTHING BACK') };
    case 'kill': return isDestroyer(ev.role) ? { news: news('good', 'DESTROYER DOWN') } : null;
    case 'destroyerSnow': return { news: ev.on ? news('bad', 'OUR RADAR IS JAMMED · BREAK THAT DISH') : news('good', 'ITS DISH IS DOWN · OUR RADAR IS BACK') };
    case 'destroyerDrones': return ev.first ? { news: news('bad', 'MORE DRONES · SHOOT THE RACKS OFF') } : null;
    case 'missileTurned': return ev.first ? { news: news('bad', 'IT TURNED OUR MISSILE') } : null;
    case 'destroyerCharge': return ev.first ? { news: news('bad', `${ev.friendly ? 'OUR' : 'THEIR'} DESTROYER DROPS A CHARGE · ITS RING IS FLAT · CLIMB OR DIVE`, { key: 'seismic' }) } : null;
    case 'shieldDown': return { news: news('bad', 'SHIELDS DOWN', { quiet: true }), flash: true };
    case 'playerDestroyed': return { centre: danger('SHIP DESTROYED', { death: true, seconds: Infinity, under: ev.by ? `by ${nameOf(ev.by)}` : undefined }) };
    case 'boundary': // read out every time you cross
      return ev.inside ? null : { news: news('bad', 'TURN BACK · LEAVING THE SECTOR', { quiet: true }), say: 'TURN BACK. Leaving the sector' };
    case 'waveStart': return sim.duel || sim.snare ? null : waveStarted(ev);
    case 'bounty':
      return { news: ev.name ? news('money', `BOUNTY · ${ev.name} DOWN · +${ev.credits} CREDITS`)
        : news('money', rogueBounties([ev.credits]), { key: 'rogue bounty', value: ev.credits, join: rogueBounties }) };
    case 'rogueRaid': return { news: news('money', 'ROGUE RAID · A BOUNTY ON EVERY ROGUE') };
    case 'haulerStopped': return { news: news('money', `HAULER STOPPED · ITS LOAD IS YOURS · +${ev.credits} CREDITS`) };
    case 'reaverArrive': return { news: news('bad', `REAVER · ${ev.hunts ? 'COMING FOR YOU' : 'STRIPPING WRECKS'} · BOUNTY ${ev.credits}`) };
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
    case 'orderRefunded': return { news: news('bad', ev.amount > 0 ? `NOT SENT · ${ev.amount} CREDITS BACK` : 'NOT SENT') };
    case 'decoysOut': return ev.first ? { news: news('plain', 'OUR CAPITAL THREW DECOYS') } : null;
    case 'flaresOut': return ev.first ? { news: news('plain', 'OUR CAPITAL THREW FLARES') } : null;
    case 'crewMend': return { news: news('good', 'THE WRECK\'S DRONES ARE MENDING YOUR HULL') };
    case 'pulledBack': return { news: news('bad', 'SHOT DOWN · OUR CAPITAL PULLED YOU INTO ITS BAY') };
    case 'veiled': return ev.first ? { news: news('good', 'NEAR OUR ARK · THEIR MISSILES LOSE YOU') } : null;
    case 'falseOrder': return { news: news('good', `OLD CODES · A FALSE ORDER HOLDS THEIR NEXT GROUP FOR ${ev.seconds} S`) };
    case 'oldShipUses': {
      if (ev.what === 'ward') return { news: news('plain', `YOUR OLD WARD HAS ${ev.callsign} · THEY WILL BE BACK`) };
      if (ev.what === 'pullback') return { news: news('bad', `SHOT DOWN · YOUR OLD SHIP PULLED ${ev.callsign ?? 'IT'} INTO ITS BAY`) };
      return { news: news(...OLD_SHIP[ev.what]) };
    }
    case 'sheltered': return { news: news('good', 'NEAR OUR CAPITAL · YOUR SHIELD COMES BACK FASTER') };
    case 'dronesMended': return ev.first ? { news: news('good', `OUR DRONES MENDED A ${ev.role === BAY ? 'BAY' : 'GUN'}`) } : null;
    case 'rivalHeals': return { news: news('plain', 'THEIR CREWS MEND DAMAGED PARTS') };
    case 'salvaged': return ev.first ? { news: news('money', `OUR TUG BROUGHT IN A WRECK · +${ev.credits} CREDITS`) } : { kit: pickupNote({ kind: 'credits', credits: ev.credits }) }; // then as a chip is
    case 'repairDone': return { news: news('good', ev.kind === 'hull' ? 'OUR HULL IS PATCHED' : `OUR ${repairName(ev).toUpperCase()} REPAIRED`) };
    case 'repairLost': return { news: news('bad', `REPAIR LOST · OUR ${repairName(ev).toUpperCase()}${creditsBack(ev.amount)}`) };
    case 'repairStopped': return ev.amount > 0 ? { news: news('plain', `REPAIR STOPPED${creditsBack(ev.amount)}`) } : null;
    case 'enemyAnswers': return { news: news('bad', 'THE ENEMY ANSWERS') };
    case 'pilotPulls': { // for good, or in a duel back for a few seconds first (`rally`, see duelfight.js)
      const back = (ev.mine ? sim.wing : sim.enemies)?.find((s) => s.id === ev.id)?.rally;
      return { news: news(ev.mine ? 'bad' : 'good', `${ev.callsign} ${back ? 'FALLS BACK' : 'PULLS OUT'}`, { key: `pulls ${ev.callsign}` }) };
    }
    case 'flightBreaks': return sim.duel ? null : { turn: turn(BIG, 'good', 'THEY BREAK OFF') };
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
    case 'capitalRaid': return { turn: turn(SMALL, 'plain', 'CAPITAL RAID', CAPITAL_NAMES[ev.design]) };
    case 'alarm': return { turn: turn(BIG, 'bad', 'SCRAMBLE', `${COUNT_WORDS[ev.count]} fighters from its ${sim.raidStatus?.()?.design === 'hiveark' ? 'sacs' : 'bays'}`) };
    case 'sectionShield':
      return { turn: turn(BIG, 'plain', 'SHIELD DOWN', sim.raidStatus?.()?.design === 'hiveark' ? 'its spitters answer to one nerve knot' : 'its guns answer to one node, under the ring') };
    case 'rootExposed': return { news: news('good', 'SAC BURST · BURN ITS ROOT') };
    case 'rootBurned': return { news: news('good', 'ROOT BURNED · GONE FOR GOOD') };
    case 'sacRegrown': return { news: news('bad', 'THE SACS GREW BACK', { key: 'sacRegrown' }) };
    case 'finisherOpen': // what to do now, as the ship counts down to its jump
      return { turn: ev.kind === 'shells' ? turn(NOW, 'plain', 'SHELLS OVERLOAD', 'break the coupling under each shell as you pass')
        : ev.kind === 'maw' ? turn(NOW, 'bad', 'THE MAW GAPES', 'hit its heart between its breaths')
          : turn(NOW, 'bad', 'FORGE OPEN', 'fly between the fires') };
    case 'relight': return { news: news('bad', 'THE COUPLINGS RELIGHT · GO AGAIN', { key: 'relight' }) };
    case 'capitalFinished': return { news: news('money', `${CAPITAL_NAMES[ev.design]} DESTROYED · +${scoreText(ev.pay)}`, { ends: true }) };
    case 'capitalJumpOut': return { news: news('plain', `${CAPITAL_NAMES[ev.design]} ${ev.design === 'hiveark' ? 'SLIPPED' : 'JUMPED'} AWAY`, { ends: true }) };
    case 'sectionDark':
      return { turn: turn(BIG, 'good', `${sectionWord(ev.name)} DARK`, `${ev.count === 1 ? 'one section' : `${COUNT_WORDS[ev.count]} sections`} of three`) };
    case 'fighterDocked': return ev.first ? { news: news('plain', 'FIGHTER DOCKING · IT RETURNS REPAIRED') } : null;
    case 'fightersLost': {
      const cap = sim.capitals?.find((c) => c.id === ev.capital);
      if (cap?.battle) return { news: bayNews(ours(cap, sim), ev.count) };
      return { news: news('good', `BAY DOWN · ${ev.count} FIGHTER${ev.count === 1 ? '' : 'S'} LOST ABOARD`) };
    }
    case 'coreExposed': return coreLine(ev, sim);
    case 'reservesOut': return reserveLine(ev, sim);
    case 'groupAway': return launchNews(ev, sim);
    case 'battleOpen': return { turn: turn(SMALL, 'plain', 'THE FLEETS CLOSE', `${shortName(sim.ship.side)} against ${shortName(ev.rival)}`) };
    case 'warOver': return ev.how === 'lost' ? { turn: turn(BIG, 'bad', 'FRONT LINE LOST', 'No clear bonus') } : null; // (won, the clear says so)
    case 'battleOver':
      return ev.won ? null : { turn: turn(BIG, 'bad', 'BATTLE LOST', 'Your capital is down'), news: news('bad', 'NO CLEAR BONUS', { ends: true }) };
    case 'rocketLane': return ev.mate ? onMate(ev, sim, 'ROCKETS') : null;
    case 'missile': return ev.mate ? onMate(ev, sim, 'TORPEDO') : null; // an Arsenal's; its missiles are told of by the klaxon
    case 'acidVolley':
      if (ev.first) return { news: news('plain', 'READ THE RINGS BEFORE THEY BURST') };
      return ev.mate ? onMate(ev, sim, 'ACID') : null;
    case 'acidJets': return ev.mate ? onMate(ev, sim, 'ACID JETS') : null;
    case 'klaxon': return ev.mate && !ev.first ? onMate(ev, sim, 'MISSILES') : ev.first ? { news: news('plain', "DOORS OPENING · HIT THEM WHILE THEY'RE LOADED") } : null;
    case 'maelstrom':
      if (ev.what === 'draw') return ev.first ? { news: news('plain', "IT'S DRAWING THE ORBS IN · BEAMS NEXT") } : null;
      return ev.what === 'volley' && ev.mate ? onMate(ev, sim, 'BEAM') : null;
    case 'walker': // a planet's great walker; that it is there is said on the radio
      if (ev.mate) return WALKER_ON[ev.what] ? onMate(ev, sim, WALKER_ON[ev.what]) : null;
      return walkerSays(ev);
    case 'fort': // a sky fortress, likewise
      if (ev.mate) return FORT_ON[ev.what] ? onMate(ev, sim, FORT_ON[ev.what]) : null;
      if (ev.what === 'jaws') return { news: news('plain', ev.endless ? "IT WON'T STOP TILL TWO FANS ARE GONE" : `${ev.count === 1 ? 'ONE MORE' : COUNT_WORDS[ev.count].toUpperCase()} COMING OUT OF ITS BOW`) };
      return FORT_SAYS[ev.what] && ev.first !== false ? { news: news(...FORT_SAYS[ev.what]) } : null;
    case 'diver': // an ocean's diving warship, likewise
      if (ev.mate) return DIVER_ON[ev.what] ? onMate(ev, sim, DIVER_ON[ev.what]) : null;
      return DIVER_SAYS[ev.what] && ev.first !== false ? { news: news(...DIVER_SAYS[ev.what]) } : null;
    case 'storm':
      if (ev.mate) return STORM_ON[ev.what] ? onMate(ev, sim, STORM_ON[ev.what]) : null;
      return ev.first && STORM_FIRST[ev.what] ? { news: news(ev.what === 'coil' || ev.what === 'spent' ? 'good' : 'plain', STORM_FIRST[ev.what]) } : null;
    case 'ray': // a Devilfish's: its great move, and its hold on you, are all that is said in the centre
      if (ev.mate) return RAY_ON[ev.what] ? onMate(ev, sim, RAY_ON[ev.what]) : null;
      if (ev.what === 'wrap') return { centre: windUp(sim, ev.id, 'CLOSING ON YOU', { over: BOSS_NAMES.devilfish, under: 'Out over its back' }) };
      if (ev.what === 'held') return { centre: danger('HELD', { over: BOSS_NAMES.devilfish, under: 'Boost, or shoot a horn', still: () => sim.boss?.ai.caught?.who === sim.player }) };
      return ev.first && RAY_FIRST[ev.what] ? { news: news(ev.what === 'shut' ? 'good' : 'plain', RAY_FIRST[ev.what]) } : null;
    case 'greatgate': // the Gate's: only its door, coming down on you, is said in the centre
      if (ev.what === 'through') return ev.first ? { news: news('plain', 'ITS FIRE GOES PAST SHIELDS · A PART OF EVERY HIT') } : null;
      if (ev.what === 'homing') return { news: news('plain', 'IT FLIES HOME · OFF ITS LINE, OR SHOOT IT') };
      if (ev.what !== 'sign') return null;
      if (ev.mate) return onMate(ev, sim, 'FIRE');
      if (ev.of === 'door') return { centre: windUp(sim, ev.id, 'COMING OVER YOU', { over: BOSS_NAMES.greatgate, under: 'Through its door' }) };
      return ev.first ? { news: news('plain', GATE_FIRST[ev.of === 'barrel' ? ev.kind : ev.of]) } : null;
    case 'barge': // held, by its warning under the reticle too (hud.js tractorWarning)
      if (ev.what === 'finds') return ev.mate ? onMate(ev, sim, 'HOLDING BEAM') : ev.first ? { news: news('plain', 'A COLD LINE ON YOU · SWERVE OFF IT AS IT STOPS') } : null;
      if (ev.what === 'winds') return ev.mate ? onMate(ev, sim, 'SCRAP GUNS') : ev.first ? { news: news('plain', 'ITS BOW IS GLOWING · SCRAP GUNS · GET OFF ITS NOSE') } : null;
      if (ev.what === 'ports') return ev.mate ? (ev.again ? null : onMate(ev, sim, 'SCRAP PORTS')) : ev.first ? { news: news('bad', 'ITS PORTS ARE GLOWING · SCRAP · GET CLEAR OF ITS HULL') } : null;
      if (ev.what === 'opens') return ev.mate ? onMate(ev, sim, 'ROCKETS') : ev.first ? { news: news('plain', 'ITS ROCKET DRUMS ARE TURNING · SHOOT THE ROCKETS DOWN') } : null;
      if (ev.what === 'empty') return ev.first && !ev.mate ? { news: news('good', 'THAT DRUM IS EMPTY · NINE SECONDS TO FILL') } : null;
      if (ev.what === 'spins') return ev.mate ? onMate(ev, sim, 'CORKSCREW') : { news: news('bad', ev.first ? 'A DRUM IS SPINNING · CORKSCREW · THROUGH ITS MIDDLE, OR WELL WIDE' : 'CORKSCREW · THROUGH ITS MIDDLE, OR WELL WIDE') };
      if (ev.what === 'riot') return ev.mate ? onMate(ev, sim, 'RIOT LINE') : { news: news('bad', ev.first ? 'ITS HATCH IS OPENING · A RIOT LINE IS COMING OUT' : 'ANOTHER RIOT LINE IS COMING OUT') };
      if (ev.what === 'elites') return ev.mate ? onMate(ev, sim, 'ELITES') : { news: news('bad', ev.first ? `ITS HATCH IS OPENING · ${ev.many > 2 ? 'THREE' : 'TWO'} ELITES ARE COMING OUT` : 'MORE ELITES ARE COMING OUT') };
      if (ev.what === 'wall') return ev.first && !ev.mate ? { news: news('plain', 'PLATES IN FRONT ONLY · SHOOT THEM FROM ABOVE OR THE SIDE') } : null;
      if (ev.what === 'breaks') return ev.first && !ev.mate ? { news: news('good', 'THE RIOT LINE HAS BROKEN UP') } : null;
      if (ev.what === 'lights') return ev.mate ? onMate(ev, sim, 'BROADSIDE') : { news: news('bad', ev.first ? 'ITS WINDOWS ARE LIGHTING · BROADSIDE · SLIP BETWEEN THE TWO ROWS OF FIRE' : 'BROADSIDE · BETWEEN THE TWO ROWS') };
      if (ev.what === 'rattles') return ev.mate ? onMate(ev, sim, 'FIRE DRUMS') : { news: news('bad', `FIRE DRUMS ${ev.close ? 'OUT OF ITS SIDE' : 'OFF ITS STERN'}${ev.first ? ' · THEY GO UP IF SHOT' : ''}`) };
      if (ev.what === 'tears') return { news: news('bad', 'A CELL BLOCK IS TEARING OFF IT · KEEP CLEAR OF ITS SIDE') };
      if (ev.what === 'storm') return { news: news('bad', 'ITS WRECKAGE IS SWIRLING ROUND IT · GO IN AND OUT BY THE GAPS') };
      if (ev.what === 'caught') return ev.mate ? onMate(ev, sim, 'SCRAP STORM') : null;
      if (ev.what === 'free') return !ev.mate && ev.first && ev.why !== 'gone' ? { news: news('good', FREED[ev.why] ?? "YOU'RE LOOSE") } : null;
      return null;
    case 'organ':
      if (ev.what === 'leave') return { news: news('plain', 'SATELLITES OUT · SOUND FROM THE SIDES') };
      if (ev.what === 'keel') return { news: news('plain', "ITS UNDERSIDE'S OPEN · GUARDS · SHOOT IN THERE FOR MORE") };
      if (ev.what === 'ring') return ev.first ? { news: news('plain', "THE SOUND'S SETTING THEM OFF") } : null;
      if (ev.what === 'bite') return ev.first && !ev.mate ? { news: news('plain', 'YOUR HULL IS RINGING · ANOTHER NOW BITES DEEPER') } : null;
      if (ev.what === 'fill') return ev.mate ? onMate(ev, sim, 'SOUND') : null;
      if (ev.what !== 'shudder') return null;
      return ev.mate ? onMate(ev, sim, 'SOUND') : ev.first ? { news: news('plain', 'ITS HORNS ARE SHAKING · CLIMB OR TURN AWAY · IT GOES PAST SHIELDS') } : null;
    case 'ghost': return ghostSays(ev, sim);
    case 'bossWarning': return { turn: turn(BIG, 'bad', BOSS_NAMES[ev.role], 'Inbound') };
    case 'bossArrive': return ev.role === 'droneswarm' ? swarmSays('arrive', sim) : stageNote(ev.role, 1);
    case 'swarm':
      if (ev.what === 'burst') return ev.mate ? onMate(ev, sim, 'DRONES') : null;
      if (ev.what === 'peels') return ev.mate ? onMate(ev, sim, 'CLAMPS') : ev.first ? swarmSays('peels', sim, 'bad') : null;
      if (ev.what === 'lays') return ev.mate ? onMate(ev, sim, 'BROADSIDE') : null; // yours is under the reticle
      if (ev.what === 'charges') return ev.mate ? onMate(ev, sim, 'BOW GUN') : null;
      if (ev.what === 'draws') return ev.mate ? onMate(ev, sim, 'DRONE CANNON') : null;
      if (ev.what === 'comes') return ev.mate ? onMate(ev, sim, 'RAM') : null;
      if (ev.what === 'wakes') return swarmSays('wakes', sim, 'bad');
      if (ev.what === 'more') return swarmSays('more', sim, 'bad');
      if (ev.what === 'fell' && ev.of === 4) return swarmSays(ev.rams ? { 3: 'two', 2: 'two4', 1: 'one4' }[ev.left] : 'bare4', sim, 'good');
      if (ev.what === 'fell') return swarmSays(ev.left === 0 ? 'three' : `${ev.left === 2 ? 'two' : 'one'}${ev.rams ? '' : 'Left'}`, sim, 'good');
      if (ev.what === 'change' && ev.shape === 'drill' && !ev.first) return ev.mate ? onMate(ev, sim, 'DRILL') : ev.fresh ? swarmSays('drill', sim, 'bad') : null;
      return ev.what === 'change' && ev.first ? swarmSays({ defend: 'cover', ship: 'ship' }[ev.shape] ?? (sim.swarm?.plan === 'four' ? 'orders4' : 'orders'), sim) : null;
    case 'bossPhase': return stageNote(ev.role, ev.phase);
    case 'gunsLaid': return ev.mate ? onMate(ev, sim, 'BROADSIDE') : null; // yours is under the reticle (see hud.js broadsideWarning)
    case 'beamCharge': return ev.mate ? onMate(ev, sim, 'BEAM') : { centre: windUp(sim, ev.id, 'BEAM CHARGING', { over: ev.role.toUpperCase() }) };
    case 'prismLance': return ev.mate ? onMate(ev, sim, 'LANCE') : null;
    case 'ramTell': return ev.mate ? onMate(ev, sim, 'RAM') : null;
    case 'covering': return { news: news('plain', 'THE MIRROR SHIP ONLY COVERS ONE AT A TIME') };
    case 'boost': return ev.stage === 'glow' ? { centre: windUp(sim, ev.id, 'BOOSTED SHOT', { over: BOSS_NAMES.prism, still: () => sim.enemies.some((e) => e.id === ev.id && e.ai.boost) }) } : null;
    case 'railCharge': if (ev.mate) return onMate(ev, sim, 'RAIL SHOT');
      return { centre: windUp(sim, ev.id, 'RAIL CHARGING', { over: BOSS_NAMES.ironmaw }) };
    case 'bladeSpin': // an Ironmaw's launcher: said once a fight, and whenever its burst is a wingman's
      if (ev.first) return { news: news('plain', 'BLADE LAUNCHERS ON BOTH SIDES · THEY HAVE TO RELOAD') };
      return ev.mate ? onMate(ev, sim, 'BLADES') : null;
    case 'bossShatter': return { turn: turn(NOW, 'bad', 'DESTROY ITS SHIPS', `${BOSS_NAMES[ev.role]} APART`) };
    case 'lockingUp': return { turn: turn(NOW, 'bad', 'THEY ARE LOCKING UP') };
    case 'bossFuse': return { news: news('bad', `${BOSS_NAMES[ev.role]} LOCKED TOGETHER`) };
    case 'riderLatch': case 'riderFree': case 'riderFuse': { // on you the reticle warns while it holds on
      const text = riderText(ev);
      return text === null ? null : { news: news(ev.type === 'riderFree' ? 'good' : 'bad', text) };
    }
    case 'wakeClaim': case 'wakeRise': case 'wakeStop': {
      const text = wakeText(ev);
      return text === null ? null : { news: news(ev.type === 'wakeStop' ? 'good' : 'bad', text) };
    }
    case 'crescentTurns': return ev.sat ? { news: news('bad', 'THE CRESCENT IS TURNING ON THE SATELLITE · BREAK ITS HORN TIPS', { key: 'cairn cruiser' }) } : ev.mate ? onMate(ev, sim, 'THE CRESCENT') : ev.first ? { news: news('bad', 'THE CRESCENT IS TURNING ON YOU · GET OFF ITS LINE') } : null;
    case 'crescentSpent': return ev.first ? { news: news('good', 'ITS BEAM IS SPENT · ITS FLANKS ARE OPEN') } : null;
    case 'broodStirs': return ev.first && !sim.baseFight ? { news: news('bad', 'NO WRECKS LEFT TO HAUL · THE CRESCENT BREEDS ITS OWN') } : null;
    case 'crescentLeaves': return { news: news('plain', 'THE CRESCENT IS OUT OF PODS · IT LEAVES', { key: 'cairn cruiser' }) };
    case 'crescentIn': if (ev.again) return null; // (it was there before you came: podsboth.js)
      return ev.pods ? { news: news('bad', `THE CRESCENT IS ${ev.above ? 'OVER CAIRN' : 'HERE'} · ${ev.pods} PODS IN ITS SEATS`, { key: 'cairn cruiser' }) } : { news: news('bad', 'THE CRESCENT IS HERE · IT WAKES WHAT DIES NEAR IT') };
    case 'raiderOut': return ev.first ? { news: news('bad', "THE DEAD COME OUT AT ITS STERN · HIT THEM IN THE GATE") } : null;
    case 'satSees': return { news: news('bad', 'THEIR SATELLITE HAS SEEN US · BREAK ITS DISH BEFORE IT CALLS', { key: 'their satellite' }) };
    case 'satCalls': return { news: news('bad', ev.early ? 'WE FIRED ON THEIR SATELLITE · IT CALLS THEM NOW' : 'THEIR SATELLITE CALLS · THEIR SHIPS ARE COMING', { key: 'their satellite' }) };
    case 'satSilenced': return { news: news('good', ev.inTime ? 'ITS DISH IS DOWN · IT NEVER CALLED' : 'ITS DISH IS DOWN · IT CALLS NO MORE', { key: 'their satellite' }) };
    case 'satMends': return { news: news('bad', 'THEIR SATELLITE MENDS THEIR HURT SHIPS') };
    case 'satPart': return { news: news('good', `PART OF THEIR SATELLITE IS GONE · ${ev.left} LEFT`, { key: 'their satellite' }) };
    case 'satBelow': return belowSays(ev);
    case 'cruiserIn': if (ev.again) return null; // (it was there before you came: baseboth.js)
      if (ev.errand) return { news: news('bad', `A ${ev.design.toUpperCase()} IS HERE · IT WILL FIRE ON CAIRN`, { key: 'cairn cruiser' }) };
      return { news: news('bad', ev.design === 'vigil' ? 'A VIGIL LEADS THEM · ITS LAMPS COVER THEIR SHIPS' : 'A BOMBARD LEADS THEM · KEEP OUT OF ITS LANE') };
    case 'cruiserCharge': if (ev.errand) return { news: news('bad', `THE ${ev.design.toUpperCase()} TAKES AIM AT ${ev.at === 'sat' ? 'THE SATELLITE' : 'CAIRN'} · HIT ITS ${ev.design === 'vigil' ? 'LENS' : 'BREECH'}`, { key: 'cairn cruiser' }) };
      if (!ev.leads) return null; // a fleet battle's is said by nobody
      return ev.mate !== undefined ? onMate(ev, sim, 'THE BOMBARD') : ev.first ? { news: news('bad', 'THE BOMBARD IS CHARGING · HIT ITS BREECH TO SPOIL THE SHOT') } : null;
    case 'shotSpoiled': return ev.errand ? { news: news('good', 'ITS SHOT IS SPOILED', { key: 'cairn cruiser' }) } : ev.leads && ev.first ? { news: news('good', 'ITS SHOT IS SPOILED') } : null;
    case 'lampTurns': return ev.first && ev.mate === undefined ? { news: news('bad', 'ITS FREE LAMPS ARE TURNING ON YOU') } : null;
    case 'sheath': // the rogues' cruiser
      if (ev.what === 'comes' && ev.escapes) return { news: news('bad', `THE ROGUE CRUISER IS BACK · ${ev.plated ? `PLATED AGAINST ${ev.plated.toUpperCase()}` : 'ITS ENGINES ARE CAGED'}`) };
      if (ev.what === 'comes') return { news: news('bad', ev.found ? 'ROGUE CRUISER LYING DARK · IT IS WAKING' : 'A ROGUE CRUISER IS HERE · SHOOT OFF ITS FINS AND GUNS') };
      return ev.what === 'leaves' ? { news: news('bad', 'THE ROGUE CRUISER IS HURT · IT IS LEAVING') } : null;
    case 'cruiserDown': if (ev.design === 'sheath') return { news: news('good', 'THE ROGUE CRUISER IS BREAKING UP', { ends: true }) };
      if (RIVAL_SAT_PLANS[ev.design]) return { news: news('good', 'THEIR SATELLITE IS BREAKING UP', { key: 'their satellite', ends: true }) };
      return ev.design === 'crescent' || ev.leads ? { news: news('good', `THE ${ev.design.toUpperCase()} IS BREAKING UP`, { ends: true }) } : null;
    case 'gunTaken': return ev.place < 0 ? null : { news: news('good', ev.kind.toUpperCase()) }; // a Grafter's new gun, by name
    case 'targetDown': return ev.left > 0 ? { news: news('good', `${TARGET_DOWN[ev.role] ?? 'TARGET DESTROYED'} · ${ev.left} LEFT`, { key: 'target' }) } : null;
    case 'dropship': return ev.again || ev.by ? null : { // (two armies' are told of in the comms: sim/warwords.js)
      news: news('bad', 'DROPSHIP COMING DOWN', { key: 'dropship' }) };
    case 'beachhead': return { news: news('bad', 'BEACHHEAD SET DOWN · KILL ITS BURNER', { key: 'beachhead' }) };
    case 'nestBurning': return { news: news('bad', 'A NEST IS BURNING', { key: 'nest' }) };
    case 'nestLost': return { news: news('bad', `NEST LOST · ${ev.left} LEFT`, { key: 'nest' }) };
    case 'groundLost': return { turn: turn(BIG, 'bad', 'NESTS LOST', sim.endsOnSurface ? 'Objective lost' : 'Objective lost · climb to orbit') };
    case 'vehicleEscaped': // the last one's cost is said in the objective's line
      return ev.left > 0 ? { news: news('bad', `${!ev.first ? 'ANOTHER' : ev.kind === 'brood' ? 'BROOD' : 'CONVOY'} ESCAPED · −${scoreText(ev.cost)} BONUS`, { key: 'escaped' }) } : null;
    case 'domeHit': // (your base's own dome speaks for itself) main.js says this once a run, with its own count of relays and generator
      return {
        kit: kit(shieldedText(ev), { key: 'shielded', seconds: 4 }),
        news: news('plain', 'HEAVY FIRE BREAKS THE DOME TOO'),
      };
    case 'wallHit': return { news: news('bad', 'A WALL OF LIGHT · OVER IT, ROUND IT, OR BREAK IT') }; // main.js says this once a run
    case 'domeBreak': return ev.yours ? { news: news('bad', 'YOUR SHIELD DOME IS BROKEN') } : { news: news('money', 'SHIELD DOME BROKEN · STRIKE BEFORE IT RETURNS') };
    case 'domeBack': return ev.yours ? { news: news('good', 'YOUR SHIELD DOME IS BACK') } : ev.guarding ? { news: news('bad', 'SHIELD DOME BACK UP') } : null; // over a target already destroyed, nothing worth saying
    case 'domeDown': return ev.guarding && !ev.yours ? { news: news('good', 'SHIELD DOME DOWN · ITS TARGET IS OPEN') } : null;
    case 'objectiveDone':
      return { turn: turn(SMALL, 'good', sim.landing ? 'GROUND HELD' : sim.yards ? 'YARDS BROKEN' : 'TARGETS DOWN', `+${scoreText(ev.bonus)}${ev.deduction > 0 ? ` · −${scoreText(ev.deduction)} escaped` : ''}`) };
    case 'descent': return { turn: turn(SMALL, 'plain', 'DESCEND', homeGround(sim.territory, sim.ship?.side) ? 'Defend the nests' : sim.front ? 'Two armies fight below' : biomeBelow(sim) === GAS ? 'Destroy the targets on the works' : biomeBelow(sim) === SHORE ? 'Break the reactor of each yard' : 'Destroy the ground targets') };
    case 'gateOpen': // a warp hole opens on a lost battle, which has said so; a duel's way out says which it is
      if (ev.snare) return { news: news('good', 'WARP GATE OPEN') };
      if (ev.breakOff) return { news: news('plain', 'BREAK OFF HOLE ASTERN · LEAVE IF YOU MUST') };
      if (ev.hole && sim.duel) return null; // lost with no room astern all duel long: the comms have said the way out is open
      return ev.hole ? { news: news('plain', 'WARP HOLE OPEN · OR STAY AND FIGHT', { ends: true }) } : { turn: turn(SMALL, 'plain', 'WARP GATE OPEN', ev.mends ? 'Its light mends your hull' : undefined) };
    case 'pickup': return { kit: pickupNote(ev, sim.ship?.side) };
    case 'supply': return { kit: supplyNote(ev.id, ev.stowed, sim.ship?.side), ...(ev.from === 'foundry' && { news: news('good', `FOUNDRY · A FREE ${itemFor(ev.id, sim.ship?.side).name.toUpperCase()}`) }) };
    case 'foundryIdle': return { news: news('plain', ev.why === 'full' ? 'FOUNDRY · YOU CARRY ALL YOU CAN' : ev.why === 'spent' ? 'FOUNDRY · NOTHING MORE THIS SECTOR' : `FOUNDRY · THE NEXT ITEM IS READY IN ${ev.wait} S`) };
    case 'distress': return { news: news('bad', distressText(ev), { ends: true }) };
    case 'freighterSafe': return { news: news('good', distressText(ev), { ends: true }) };
    case 'freighterLost': return { news: news('bad', ev.tender ? beaconText(ev) : ev.left === null ? distressText(ev) : escortText(ev), { ends: true }) }; // a convoy's says how many are left
    case 'tenderDocked': return { news: news('plain', beaconText(ev)) };
    case 'beaconStall': return { news: news('bad', beaconText(ev)) };
    case 'huntersBehind': return { news: news('bad', 'HUNTERS COMING IN BEHIND YOU') };
    case 'woundTorn': return { news: news('bad', 'THEY CUT THE WOUND OPEN AGAIN · KEEP THEM OFF THE HULL') };
    case 'beaconLit': return { news: news('good', beaconText(ev), { ends: true }) };
    case 'convoySafe': return { news: news('good', escortText(ev)) };
    case 'convoyThrough': return { news: news('good', escortText(ev), { ends: true }) };
    case 'convoyLost': return { news: news('bad', escortText(ev), { ends: true }) };
    case 'baseBroken': return { news: news('bad', brokenAt([ev]), { key: 'base broken', value: ev, join: brokenAt }) };
    case 'baseRise': return { news: news('good', ev.there ? "THE SATELLITE SAW THEM · CAIRN'S SHIPS ARE WITH YOU" : ev.seen ? "THE SATELLITE SAW THEM · CAIRN'S SHIPS ARE COMING" : "CAIRN'S SHIPS ARE COMING UP TO YOU") };
    case 'yourSat': return satelliteSays(ev);
    case 'baseStruck': return { news: news('bad', `CAIRN IS HIT · ITS TOWER TAKES ${ev.left > 0 ? `${ev.left} MORE` : 'NO MORE'}`, { key: 'cairn cruiser' }) };
    case 'cruiserAbove': return aboveSays(ev);
    case 'bothCrossed': return { news: crossedSays(ev) };
    case 'squadAlone': return { news: news(ev.stopped ? 'good' : 'bad', `GROUND: A ${ev.pack ? (ev.stopped ? `PACK IS BEATEN · TOWER AT ${ev.tower}%` : 'PACK IS HITTING THE TOWER') : ev.stopped ? 'SQUAD IS STOPPED AT THE WALL' : `SQUAD GOT IN · TOWER AT ${ev.tower}%`}`, { key: 'squad alone' }) };
    case 'baseSpared': return { news: news('good', ev.how === 'dome' ? 'GROUND: THE DOME TOOK THE SHOT' : "GROUND: CAIRN'S GUNS STOPPED THE SHOT", { key: 'cairn cruiser' }) };
    case 'pod': return ev.what === 'sent' && ev.seat === undefined ? { news: news('bad', 'PODS COMING DOWN', { key: 'dropship' }) } : null;
    case 'dropshipPast': return { news: news('bad', ev.pod ? `A POD GOT DOWN TO CAIRN${ev.stands === null ? '' : ` · ITS TOWER TAKES ${ev.stands || 'NO'} MORE`}` : 'A DROPSHIP GOT DOWN TO CAIRN', { key: 'dropship' }) };
    case 'towerWarn': return { news: news('bad', `TOWER AT ${Math.round(100 * ev.share)}%`, { key: 'tower' }) };
    case 'towerLeft': return { news: news('bad', `${ev.what.toUpperCase()} AT THE TOWER · DRIVE IT OFF`, { key: 'tower left' }) };
    case 'lastFliers': if (ev.overPlanet) return { news: news('good', 'THEIR LAST SHIP IS OVER THE PLANET. CLIMB AFTER IT, OR IT LEAVES.', { key: 'last fliers' }) };
      return { news: news('good', `${sim.front ? 'THE GROUND IS YOURS' : ev.ground ? 'NOTHING LEFT ON THE GROUND' : 'NOTHING MORE IS COMING'}. CLEAR THE SKY AND IT'S OVER.`, { key: 'last fliers' }) };
    case 'baseShips': return { news: news('good', `BEACON LIT · ${ev.count === 1 ? '1 SHIP COMES' : `${ev.count} SHIPS COME`} TO CAIRN`) };
    case 'waveNext': if (ev.pods) return { news: news('bad', `MORE PODS${ev.from ? ` · ${podSidesText(ev.from).replace('every side but the', 'all but').toUpperCase()}` : ''}`) };
      return { news: news('bad', [`${NTH[ev.n - 1]} WAVE`, ev.from && ev.from.join(', ').replace(/, (?=[^,]*$)/, ' and ').toUpperCase()].filter(Boolean).join(' · ')) };
    case 'dropEscort': return { news: news('bad', `${[...new Set(ev.roles)].map((role) => ESCORT_SAYS[role][ev.roles.filter((r) => r === role).length > 1 ? 1 : 0]).join(' AND ')} BESIDE THE DROPSHIP`, { key: 'dropship' }) };
    case 'landingSoon': return { news: news('bad', `LANDING IN THE ${ev.from.toUpperCase()}`, { key: 'dropship' }) };
    case 'raidSoon': return { news: news('bad', `RAIDERS FOR ${RAID_FOR[ev.at]}`, { key: 'raid soon' }) };
    case 'postRaid': return { news: news('bad', `RAIDERS GOING FOR THE ${outpost(ev.side)}`, { key: 'outpost' }) };
    case 'postHeld': return { news: news('good', `${outpost(ev.side)} HOLDS`, { key: 'outpost' }) };
    case 'postShield': return { news: news('good', 'SHIELD FULL') };
    case 'garage': return GARAGE_SAYS[ev.what]?.(VEHICLE_SAYS[ev.kind], ev.left) ?? null;
    case 'gunsLay': return { news: news('good', 'YOUR GUNS FIRE AT WHAT YOU HIT') };
    case 'stalkerBail': return ev.first ? { news: news('bad', 'A STALKER GOT OUT · COMING DOWN') } : null;
    case 'stalkerCrouch': return ev.first ? { news: news('bad', "THEY'RE COMING OVER THE WALL") } : null;
    case 'towerDown': return { turn: turn(NOW, 'bad', 'CAIRN HAS FALLEN', `The ${shortName(ev.by)} brought the tower down`) };
    case 'stationWarn': return { news: news('bad', defendText(ev, sim.mission?.kind === 'wound'), { key: 'station' }) };
    case 'stationHeld': return { news: news('good', defendText(ev, sim.mission?.kind === 'wound'), { ends: true }) };
    case 'stationLost': return { news: news('bad', defendText(ev, sim.mission?.kind === 'wound'), { ends: true }) };
    case 'standoffStrike': return { news: news('bad', `ROGUES · FOR ${ev.side ? `THE ${shipOf(ev.side)}` : 'BOTH SHIPS'}`, { key: 'strike' }) };
    case 'standoffWarn': return ev.share < 0.75 ? null : { news: news('bad', `THE ${shipOf(ev.side)} IS CLOSE TO FIRING`, { key: 'anger' }) }; // its officer says the rest
    case 'standoffLost': return { centre: danger(`${shipOf(ev.side)} ABOUT TO FIRE`, { seconds: LANE_TIME }) };
    case 'standoffWon': return { turn: turn(BIG, 'good', 'THEY STAND DOWN', 'Both lower their guns') };
    case 'courierCharge': return { turn: turn(NOW, 'bad', 'COURIER CHARGING', 'Its jump') };
    case 'courierDown': return { news: news('good', interceptText(ev), { ends: true }) };
    case 'courierJump': return { news: news('bad', interceptText(ev), { ends: true }) };
    case 'consumable': case 'consumableRefused': return { kit: kit(consumableText(ev, sim.ship?.side)) };
    case 'abilityRefused': return { kit: kit(abilityText(ev), { key: 'refused' }) };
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

/** The warning while a leech, a rider or the Swarm's drones hold on to you, or ''. */
export function latchWarning(sim) {
  if (sim.swarm?.dragOn(sim.player) < 1) return 'DRONES ON YOUR HULL · BOOST OR ROLL THEM OFF';
  let rider = false;
  for (const e of sim.enemies) {
    if (!e.alive || e.latch?.host !== sim.player) continue;
    if (e.role === 'leech') return 'LEECH · BOOST TO SHAKE IT OFF';
    rider ||= e.role === 'rider';
  }
  return rider ? 'RIDER · BOOST TO THROW IT OFF' : '';
}

/** What the status line says while a fleet battle's opening waits in your bay (see world.js stepOpening), or ''. */
export const launchWarning = (sim) => (sim.opening?.phase === 'bay' ? 'FIRE TO LAUNCH' : '');

/** News and kit notes on screen at most, and how long each stays. */
export const NEWS_MAX = 2, NEWS_TIME = 4, KIT_MAX = 2, KIT_TIME = 1.6;
/** Voice lines on screen at most, a recording aside; a block's seconds after its last line (a recording has its own); and how long after an exchange's the next waits. */
export const VOICE_MAX = 3, VOICE_TIME = 5, VOICE_HOLD = 2.5;
/** Turning points on screen at most, and how long each stays. */
export const TURN_MAX = 2, TURN_TIME = 5.5;
/** Spoken lines are this far apart. */
const SPEAK_GAP = 2;

/**
 * What is on screen, stepped by `dt`: `show(message)` takes a message (messageFor's), `step(dt)` ages it, `clear()`
 * empties it (a new sector or leg), `step(dt, { holdKit })` stops the kit notes' clocks while they are not shown.
 * `centre` the card up (or null), `turns`, `news` and `kit` their lines oldest first, `voices` blocks of
 * `{ talk, lines }`, `boss` the tag on the boss bar, `spoken` the last line to read out (`seq` counts them). `version`
 * moves whenever something to draw changes.
 */
export function createBoard() {
  let ids = 0, clockNow = 0, spokeAt = -Infinity, pending = null, held = null, owed = null;
  const told = new Set(); // the turning points said once a sector (their `once`)
  const board = { centre: null, turns: [], news: [], kit: [], voices: [], boss: null, spoken: { text: '', seq: 0 }, version: 0 };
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
    line.left = item.seconds ?? time;
    line.text = !item.join ? item.text : item.join(list === board.kit ? line.values.reduce((a, b) => a + b, 0) : line.values);
    list.push(line);
    // With no room the one with least time left goes: a longer note outlives the pickups that follow it.
    if (list.length > max) list.splice(list.reduce((least, l, i) => (l.left < list[least].left ? i : least), 0), 1);
    if (read && at < 0 && !item.quiet && (item.tone === 'bad' || item.ends)) speak(item.text, item.ends ? 2 : 1);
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

  /** The centre's card: your death is over everything, a newer great shot over the last. */
  function offer(card) {
    if (board.centre?.death) return;
    if (card.death) board.kit = [];
    board.centre = { ...card, left: card.seconds };
    speak([card.head, card.under].filter(Boolean).join('. '), card.death ? 5 : 4);
    changed();
  }

  /** A turning point that has no place, said small: nothing is lost. It has been read out already. */
  const demote = ({ tone, head, under }) => addNews(news(tone, [head, under].filter(Boolean).join(' · '), { quiet: true }));
  /** A turning point: its own lines, which small news never pushes out. With no room the least gives way, the oldest of equals. */
  function addTurn(item) {
    if (item.once) {
      if (told.has(item.once)) return addNews(item.again);
      told.add(item.once);
    }
    speak([item.head, item.under].filter(Boolean).join('. '), item.rank + 1);
    const at = board.turns.findIndex((t) => t.key === item.key);
    if (at >= 0) board.turns.splice(at, 1);
    else if (board.turns.length === TURN_MAX) {
      const least = leastTurn();
      if (item.rank < board.turns[least].rank) return demote(item);
      demote(board.turns.splice(least, 1)[0]);
    }
    board.turns.push({ ...item, id: ids++, left: TURN_TIME });
    changed();
    return undefined;
  }
  const leastTurn = () => board.turns.reduce((least, t, i) => (t.rank < board.turns[least].rank ? i : least), 0);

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
      if (message.centre) offer(message.centre);
      if (message.turn) addTurn(message.turn);
      for (const item of [message.news ?? []].flat()) addNews(item);
      if (message.say) owed = [owed, message.say].filter(Boolean).join('. '); // words on no card or line of their own
      if (message.kit) addLine(board.kit, message.kit, KIT_MAX, KIT_TIME, false);
      if (message.voice) addVoice(message.voice);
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
          changed();
        }
      }
      age(board.turns, dt);
      age(board.news, dt);
      if (!holdKit) age(board.kit, dt); // they wait while the line over the deck says something else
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
    /**
     * The log gives up a line: the oldest news, else the lesser of two turning points, else the oldest pilot's line, a
     * recording only for the newest of those (the dock's Log has it), else the turning point; never the last. Whether one went.
     */
    trim() {
      const lines = board.voices.reduce((n, b) => n + b.lines.length, 0);
      if (board.news.length + board.turns.length + lines <= 1) return false;
      if (board.news.length > 0) board.news.shift();
      else if (board.turns.length > 1) board.turns.splice(leastTurn(), 1);
      else if (lineCount() > 1) dropOldest();
      else if (board.turns.length > 0 && lines > 0) board.turns.shift(); // never push the voices off
      else board.voices.shift();
      changed();
      return true;
    },
    clear() {
      told.clear();
      board.centre = board.boss = null;
      board.turns = [];
      board.news = [];
      board.kit = [];
      board.voices = [];
      held = pending = owed = null;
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
