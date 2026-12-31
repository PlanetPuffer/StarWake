// What the build map of your base says (the home-planet design's §3), apart from the page: the places on the map, the one
// panel for what is picked, the words, and which place an arrow key goes to. Pure; ui/basemap.js draws it.
import { LOTS, OUTPOSTS, SECTIONS, SPOTS, sideOf } from '../gen/baseplan.js';
import {
  allowed, allowsAt, BASE_NAME, BAY_EVERY, BAY_PRICES, BAY_WRECKS, bayWork, BEACON_SHIPS, breakAt, BUILDINGS, countOf, DEFENCES, dutyPlaces, fixAll, garageOf, keysOf, levelStands, MAKES, MEDICAL, mendTimes, movesFor, onDuty, placeOf, placesOf, placesTaken, PORT_PAYS, PORT_PRICES, portPays, POST_PRICES, postKey, readyOf, SAT_PRICES, SCHOOL, sellsFor, SHIP_PRICES, SPOT_AT, takesPlaces, thingAt, tryAct, VEHICLES, WORKSHOP_OFF, YARD_EVERY, yardWork, ZONES,
} from '../sim/base.js';
import { GUNS } from '../sim/baseguns.js';
import { POD_SIDES } from '../sim/baseattack.js';
import { UP_MOST } from '../sim/baseships.js';
import { STAND_HULL } from '../sim/basestands.js';
import { GARAGE, GARAGE_PLACES } from '../gen/garageplan.js';
import { BAY } from '../sim/garagefight.js';
import { SHIPS, listedShips } from '../sim/progress.js';
import { SIDES } from '../sim/sides.js';
import { scoreText } from './figures.js';

/** The part of the land the map shows: [x, z, across, down]. */
export const VIEW = Object.freeze([-685, -699, 1370, 1110]);

/** Each thing's name and what it does, in a line. */
export const THINGS = Object.freeze({
  flak: ['Flak gun', 'For fliers first, then what drives in.'],
  fieldgun: ['Field gun', 'One hard shot at a time, the cheap answer to tanks.'],
  popup: ['Pop-up gun', 'Hides between shots, so it is hard to break.'],
  pointdef: ['Point defence', 'Shoots down what is fired at its part of the base.'],
  smokegun: ['Smoke gun', 'Lays a cloud over what is shelled, so guns lose it.'],
  mortar: ['Siege mortar', 'Shells troops over the wall as they gather.'],
  repairrig: ['Repair rig', 'Makes five repairs a fight, on the tower too from most of the yard.'],
  rocketcarrier: ['Rocket carrier', 'Fires a lane of rockets, then moves.'],
  battery: ['Missile battery', 'Missiles that reach far out.'],
  flakbattery: ['Flak battery', 'A wall of bursts over a landing ground.'],
  beamtower: ['Beam tower', 'The longest, hardest single shot.'],
  generator: ['Shield dome', 'Covers a third of the town until worn down.'],
  homes: ['Homes', 'More room for defences, and the town grows.'],
  hangar: ['Hangar', 'More defending ships on duty.'],
  power: ['Power station', 'Powers beam towers and shield domes.'],
  workshop: ['Workshop', 'Repair rigs, and cheaper fixing.'],
  radar: ['Radar station', 'Says more of an attack before it comes.'],
  builders: ['Builders’ yard', 'Mends what is broken for nothing as you clear sectors.'],
  gunnery: ['Gunnery school', 'The base’s guns fire faster.'],
  beacon: ['Beacon', 'Once an attack, friendly ships come as the tower falls under half.'],
  medical: ['Medical bay', 'A defending ship shot down flies again, once a fight.'],
  garage: ['Garage', 'Keeps vehicles that fight for the base, and repairs them.'],
  tank: ['Tank', 'Stands in their way: the field gun that moves.'],
  flaktank: ['Flak tank', 'Goes with the others and keeps fliers off them.'],
  siegegun: ['Siege gun', 'Shells what gathers at a landing ground.'],
  rack: ['Rocket rack', 'Twelve rockets on a squad as it lands.'],
  shield: ['Shield carrier', 'Its wall of light goes before the others.'],
  arcgun: ['Arc gun', 'Breaks up what stands close together.'],
  greatrockets: ['Great rockets', 'Two a fight for each landing, and a squad is gone.'],
  wall: ['Wall', 'Stops vehicles and their shots. Never yours.'],
  port: ['Trade port', 'Pays for every sector you clear.'],
  post: ['Outpost', 'Looks after its own side.'],
  sat: ['Satellite', 'Warns your ships of an attack and repairs them over Cairn.'],
  tower: ['Tower armour', 'If the tower falls while you fight there, the run is over.'],
});
const ZONE_WORDS = Object.freeze({ inside: 'Inside the wall', wall: 'On the wall', outside: 'Outside the wall', strip: 'By the strip' });
const { wall: WALL_HULL, tower: TOWER_HULL } = STAND_HULL;
export const ROMAN = Object.freeze(['', 'I', 'II', 'III', 'IV', 'V']);
/** What `by` lands on your base. */
export const landsBy = (by) => (by === 'bloom' ? 'pods' : 'dropships');
/** The best level of the thing `id`. */
const mostOf = (id) => (id === 'port' ? PORT_PRICES.length : id === 'post' ? POST_PRICES.length : id === 'sat' ? SAT_PRICES.length : 3);

const SHIPS_LINE = `They take off from your strip when Cairn is attacked, ${UP_MOST} at a time.`;
/** Where the defending ships are on the map: south of the pads they stand on. */
const SHIPS_AT = Object.freeze([-20, 366]);
/** …and the trade port, at the brink. */
const PORT_AT = Object.freeze([98, 386]);
/** …and the outposts, which lie off the map: at its edge where the way to each leaves it, `out` that way (deg, from east round by south). */
const POSTS_AT = Object.freeze(OUTPOSTS.map(({ id, x, z }) => { const k = Math.min(645 / Math.abs(x), (z < 0 ? 659 : 370) / Math.abs(z)); return Object.freeze({ at: postKey(id), x: x * k, z: z * k, out: (Math.atan2(z, x) * 180) / Math.PI }); }));

/** …and the satellite, up over the map. */
const SAT_AT = Object.freeze([-560, -610]);

/** The spots a rig cannot leave for the town: the strip's cutting lies between. */
const CUT_OFF = new Set(['s1', 's2', 's3']);

/** The name of a thing of your base by its id, a ship's too. */
export const thingName = (id) => (Object.hasOwn(SHIP_PRICES, id) ? SHIPS[id].name : THINGS[id][0]);
/** The place on the map of what `at` is: the ships have one between them, as the Garage's vehicles have it; null for the store's. */
export const homeOf = (at) => { const kind = at && placeOf(at); return kind === 'ship' ? 'ship' : kind === 'veh' ? GARAGE.id : kind === 'store' ? null : at; };
/** Where ship `at`, whole, is in the line: its turn on duty, or in reserve. */
/** The name of the outpost at `at`. */
const postName = (at) => `${at[4].toUpperCase()}${at.slice(5)} outpost`;
const nameOf = (base, at) => (placeOf(at) === 'wall' ? `Wall ${at.slice(4)}` : placeOf(at) === 'post' ? postName(at) : thingName(thingAt(base, at).id));
const zoneOf = (at) => (placeOf(at) === 'spot' ? ZONE_WORDS[SPOTS.find((s) => s.id === at).zone] : placeOf(at) === 'lot' ? 'Building lot' : '');

/** Why something cannot be done, in the few words the player reads. */
export function whyText(why) {
  if (why.short !== undefined) return `Short ${scoreText(why.short)}`;
  if (why.need) return `Needs ${THINGS[why.need][0]} ${ROMAN[why.level]}`;
  if (why.broken) return `${THINGS[why.broken][0]} broken`;
  if (why.fixFirst) return 'Fix it first';
  if (why.gunOn) return 'Move its gun first';
  if (why.wall) return `Build Wall ${why.wall} first`;
  if (why.wallFirst) return `Fix Wall ${why.wallFirst} first`;
  if (why.built) return 'Built already';
  return why.most ? 'No room' : '';
}

/** What costs nothing, ever, and so has no price on its button. */
const FREE = new Set(['move', 'line', 'mark']);
/** A button for `act`: `label` and its price, and what stops it (`why`, else `short` of the credits). */
function button(progress, act, label) {
  const r = tryAct(progress.base, act, progress.credits), cost = r.cost;
  const price = cost === undefined || FREE.has(act.do) ? '' : scoreText(Math.abs(cost));
  return { act, label, price, short: Boolean(r.why?.short), why: r.ok ? '' : whyText(r.why), ok: r.ok };
}

const RADAR_TELLS = Object.freeze(['', 'how many are coming', 'where they land', 'a sector sooner']);
const counted = (n, one, many) => `${n} ${n === 1 ? one : many}`;
/** What building `id` gives at `level`, in a few words. */
function givesAt(id, level) {
  if (id === 'builders') return `mends one thing every ${YARD_EVERY[level] > 1 ? `${YARD_EVERY[level]} sectors` : 'sector'}`;
  if (id === 'gunnery') return `${Math.round(100 * (SCHOOL[level] - 1))}% faster`;
  if (id === 'beacon') return BEACON_SHIPS[level] === 1 ? '1 ship' : `${BEACON_SHIPS[level]} ships`;
  if (id === 'medical') return `after ${MEDICAL[level]} s`;
  if (id === 'garage') return `${GARAGE_PLACES[level]} places`;
  const { defences, ships, beamtower, generator, repairrig } = allowsAt(id, level);
  if (id === 'hangar') return `${ships} ships on duty`;
  if (id === 'homes') return `${defences} defences`;
  if (id === 'power') return `${counted(beamtower, 'beam tower', 'beam towers')}, ${counted(generator, 'shield dome', 'shield domes')}`;
  return id === 'workshop' ? `${counted(repairrig, 'repair rig', 'repair rigs')}, fixing ${WORKSHOP_OFF[level]}% cheaper` : RADAR_TELLS[level];
}

/** What each level of the port brings to see beside its pay. */
const PORT_ADDS = Object.freeze(['', '', ', and a second bay', ', and the first pier', ', and a pier on each side', ', and the great arch']);
/** What the port that stands pays, and what a hit would cost to fix; broken, what it pays till then. */
function portLine(base) {
  const pays = `Pays ${portPays(base)}`;
  if (base.port.broken) return `Level ${ROMAN[base.port.level]} broken. ${pays} till fixed.`;
  return `${pays} a sector. Hit, ${scoreText(tryAct(breakAt(base, 'port'), { do: 'fix', at: 'port' }).cost)} to fix.`;
}

/** What each level of an outpost brings, and all that stands at each. */
const POST_ADDS = Object.freeze(['', '', 'two flak guns', 'a flak battery and a ship of its own', 'a second flak battery and a second, better ship']);
const POST_HAS = Object.freeze(['', '', ' Two flak guns.', ' Two flak guns, a flak battery, a ship.', ' Two flak guns, two flak batteries, two ships.']);
/** What the outpost at `at` does at level I, and, built, what stands there and what a hit would cost to fix, or what it is worth till then. */
const postGives = (at) => `Tells of ${at === 'postsouth' ? 'raids' : 'landings on its side'} sooner. Fly low along its strip, once an attack: full shield.`;
function postLine(base, at) {
  const { level, broken } = thingAt(base, at);
  if (broken) return level === 1 ? 'Broken. It does nothing till fixed.' : `Level ${ROMAN[level]} broken. Works as level ${ROMAN[level - 1]}.`;
  return `${postGives(at)}${POST_HAS[level]} Hit, ${scoreText(tryAct(breakAt(base, at), { do: 'fix', at }).cost)} to fix.`;
}

/** What each level of the satellite is called and brings (the satellite's design §1, §2). */
const SAT_ADDS = Object.freeze(['', 'Lookout. Your ships come sooner, and one at a time is repaired up there', 'Armed. Four guns, and two repairs at once', 'Station. Missiles, four repairs at once, and you can dock', 'Fortress. Eight guns, and the great gun']);
/** What the satellite that stands is, and what a hit would cost to fix; broken, what it is till then. */
function satLine(base) {
  const { level, broken } = base.sat;
  if (broken) return level === 1 ? 'Broken. It does nothing till fixed.' : `Level ${ROMAN[level]} broken. Works as level ${ROMAN[level - 1]}.`;
  return `${THINGS.sat[1]} Hit, ${scoreText(tryAct(breakAt(base, 'sat'), { do: 'fix', at: 'sat' }).cost)} to fix.`;
}

/** What the Garage's repair bay does between battles at `level`. */
const bayGives = (level) => `${BAY.quick[level - 1]} quick repairs an attack, then ${BAY.timed[level - 1]} s each. After it, hurt ones whole in ${counted(BAY_EVERY[level - 1], 'sector', 'sectors')}, then ${BAY_WRECKS[level - 1] === 1 ? 'a wreck' : `${BAY_WRECKS[level - 1]} wrecks`}`;
/** …and what it is on now, `Repairs 2, whole in 2 sectors`, or that it cannot. */
function bayLine(base) {
  const { level, bay = 1, broken } = garageOf(base), work = bayWork(base);
  if (broken) return `Level ${ROMAN[level]} broken. It sells and repairs nothing till fixed.`;
  return `Repair bay ${ROMAN[bay]}: ${work ? `${counted(work.at.length, 'vehicle', 'vehicles')} whole in ${counted(work.left, 'sector', 'sectors')}` : bayGives(bay)}.`;
}

/** What the next level of `t` adds. */
function nextLine(t) {
  const level = t.level + 1;
  if (level > mostOf(t.id)) return '';
  if (t.id === 'port') return `Level ${ROMAN[level]}: pays ${PORT_PAYS[level]} a sector${PORT_ADDS[level]}.`;
  if (t.id === 'post') return `Level ${ROMAN[level]}: ${POST_ADDS[level]}.`;
  if (t.id === 'sat') return `Level ${ROMAN[level]}: ${SAT_ADDS[level]}.`;
  if (t.id === 'wall') return `Level ${ROMAN[level]}: ${scoreText(WALL_HULL[level - 1])} hull.`;
  if (t.id === 'tower') return `Level ${ROMAN[level]}: ${scoreText(TOWER_HULL[level - 1])} hull.`;
  if (Object.hasOwn(BUILDINGS, t.id)) return `Level ${ROMAN[level]}: ${givesAt(t.id, level)}.`;
  return level === 2 ? 'Level II: a quarter more hull, 15% more fire.' : 'Level III: half more hull, 30% more fire.';
}

const AIR = Object.freeze({ words: 'HITS AIR', marks: Object.freeze(['ship']) });
const hits = (...at) => Object.freeze({ words: `HITS ${at.map((m) => (m === 'ship' ? 'AIR' : 'GROUND')).join(' AND ')}`, marks: Object.freeze(at) }), GROUND = hits('vehicle');
const VEHICLE_HITS = Object.freeze({ tank: GROUND, flaktank: AIR, siegegun: GROUND, rack: GROUND, shield: Object.freeze({ words: 'HITS NOTHING, SHIELDS OTHERS', marks: Object.freeze([]) }), arcgun: hits('vehicle', 'ship'), greatrockets: GROUND });
/** What a defence, a vehicle or a defending ship hits, `{ words, marks }`, a gun's read from the guns' own table, or null for one that does not shoot. */
export function hitsOf(id) {
  if (Object.hasOwn(SHIP_PRICES, id)) return AIR;
  if (Object.hasOwn(VEHICLES, id)) return VEHICLE_HITS[id];
  if (id === 'pointdef') return { words: 'STOPS SHELLS AND MISSILES', marks: [] };
  const { ground, air } = GUNS[id] ?? {};
  if (!ground && !air) return null;
  return { words: `HITS ${[ground && 'GROUND', air && 'AIR'].filter(Boolean).join(' AND ')}`, marks: [ground && 'vehicle', air && 'ship'].filter(Boolean) };
}

/** What the yard is on, `Wall 3 in 2 sectors`, or that it is broken; '' with none, or nothing for it. */
function yardLine(base) {
  const work = yardWork(base);
  if (work) return `${nameOf(base, work.at)} in ${counted(work.left, 'sector', 'sectors')}`;
  return Object.values(base.lots).some((t) => t.id === 'builders' && t.broken) ? 'broken' : '';
}

/** How many defences stand of those allowed; with more than that (Homes broken, or gone), that they stay and no more may go up. */
function roomLine(base) {
  const n = countOf(base, 'defences'), most = allowed(base, 'defences');
  if (n <= most) return `${n} of ${most}`;
  return `${n} · no more ${Object.values(base.lots).some((t) => t.id === 'homes') ? 'till Homes are fixed' : 'without Homes'}`;
}
/** How many ships are on duty, of the places there are for them. */
const dutyLine = (base) => `${onDuty(base).length} of ${dutyPlaces(base)}`;

/** What is in the store that `fits` (all, unless given), alike ones as one: `{ at, t, n, next }`, `at` the first of them. Alike: of a kind and level, whole or broken the same way, bought or given, and what the yard is on alone. */
function inStore(base, fits = () => true) {
  const alike = new Map(), kinds = Object.keys(DEFENCES), mends = yardWork(base)?.at;
  base.store.forEach((t, i) => {
    if (!fits(t)) return;
    const at = `store${i}`, next = mends === at, key = [t.id, t.level, t.broken, t.free, next].join(), g = alike.get(key);
    if (g) g.all.push(at);
    else alike.set(key, { at, t, all: [at], next });
  });
  return [...alike.values()].sort((a, b) => kinds.indexOf(a.t.id) - kinds.indexOf(b.t.id) || b.t.level - a.t.level);
}

/**
 * A row of a list: what it is (`id`, `level` as dots, `n` alike, broken, `tags`), what it `hits`, what it tells of itself (`line`) `all` of them by key), and `btn`,
 * the one button at its right, with its colour (`cls`: rose for a price, gold for Place and Put on duty, '' for Fix). A click on its name
 * picks the thing `go`, or else only tells of it.
 */
function rowOf(key, id, more = {}) {
  const t = { level: 0, all: [key], broken: false, tags: [], hits: hitsOf(id), line: '', btn: null, cls: '', go: '', ...more };
  return { key, id, name: thingName(id), n: t.all.length, ...t };
}
/** A row of the store, or of what stands broken. */
const ownRow = (base, at, t, more = {}) => rowOf(at, t.id, { level: t.level, broken: Boolean(t.broken), tags: [t.free && 'given', t.broken && 'broken', more.next && 'mended next'].filter(Boolean), ...more });
/** The button on a row of the store or of what stands broken: Fix while it is broken, or else `more`. */
const rowFix = (progress, at, readOnly, more = null) => (readOnly ? null : thingAt(progress.base, at).broken ? button(progress, { do: 'fix', at }, 'Fix') : more);

/** What may be bought for the place `at`, or into the store, of what is sold: rows, each with its price, or why not. */
function offers(progress, at) {
  const lot = placeOf(at) === 'lot', price = (id) => (lot ? BUILDINGS[id][0] : DEFENCES[id]);
  return Object.keys(lot ? BUILDINGS : DEFENCES).sort((a, b) => price(a) - price(b)).flatMap((id) => {
    const r = tryAct(progress.base, { do: 'buy', at, id }, progress.credits);
    if (r.why?.zone || r.why?.built || r.why?.unknown) return [];
    const line = Object.hasOwn(BUILDINGS, id) ? `${THINGS[id][1]} Level I: ${givesAt(id, 1)}.` : THINGS[id][1];
    return [rowOf(id, id, { line, btn: button(progress, { do: 'buy', at, id }, ''), cls: 'main' })];
  });
}
/** What is whole in the store that may stand at spot `at`: rows, each to be placed, or why not now. */
const fromStore = (progress, at) => inStore(progress.base, (t) => !t.broken && ZONES[SPOT_AT[at].zone].includes(t.id)).map(({ at: from, t, all, next }) =>
  ownRow(progress.base, from, t, { all, next, line: THINGS[t.id][1], btn: button(progress, { do: 'move', at: from, to: at }, 'Place'), cls: 'gold' }));
/** The parts of a list that hold something (or say that they do not: `empty`), each under its title. */
const parts = (...all) => all.filter((p) => p.rows.length > 0 || p.empty);

/** What sets a defending ship apart: its hull. */
function shipLine(id) {
  const more = Math.round(100 * (SHIPS[id].hull - 1));
  return `${SHIPS[id].role}.${more ? ` ${Math.abs(more)}% ${more > 0 ? 'more' : 'less'} hull than a ${SHIPS.wayfarer.name}.` : ''}`;
}
/** The ships on sale for the base: those the dock would show you, cheapest first. */
const shipOffers = (progress) => listedShips(progress).filter((id) => Object.hasOwn(SHIP_PRICES, id)).sort((a, b) => SHIP_PRICES[a] - SHIP_PRICES[b]).map((id) =>
  rowOf(id, id, { line: shipLine(id), btn: button(progress, { do: 'buy', at: 'ship', id }, ''), cls: 'main' }));

/** The places in the line of the whole ships: those on duty first, then the reserve. */
const wholeLine = (base) => base.ships.flatMap((s, i) => (s.broken ? [] : [i]));
/** The act that takes the whole ship `at` to the `n`th place among the whole ones. */
const toPlace = (base, at, n) => ({ do: 'line', at, to: wholeLine(base)[n] ?? Number(at.slice(4)) });
/** One place sooner (`by` -1) or later (1) for the ship `at`, over the end of those on duty too; null where it is broken or there is no such place. */
export function shift(base, at, by) {
  const line = wholeLine(base), n = line.indexOf(Number(at.slice(4))) + by;
  return base.ships[at.slice(4)].broken || n < 0 || n >= line.length ? null : toPlace(base, at, n);
}

/** What opens under the picked ship: buttons. Those on duty move up and down the line, and to the reserve where there is one. */
function shipMoves(progress, at, ask) {
  const { base } = progress, t = thingAt(base, at), duty = onDuty(base).length, line = wholeLine(base), n = line.indexOf(Number(at.slice(4)));
  if (t.broken) {
    const salvage = button(progress, { do: 'salvage', at }, ask === at ? 'Salvage for' : 'Salvage');
    return [{ ...salvage, asked: ask === at }, ...markButton(progress, at)];
  }
  const move = (to, label, k, title) => ({ ...button(progress, toPlace(base, at, to), label), k, title });
  const up = n < duty ? [move(Math.max(0, n - 1), '▲', 'up', 'Fly sooner'), move(Math.min(duty - 1, n + 1), '▼', 'down', 'Fly later')] : [];
  const rest = n < duty && line.length > duty ? [move(duty, 'To reserve', 'reserve')] : [];
  return [...up, ...rest, ...(t.level < 3 ? [button(progress, { do: 'improve', at }, 'Improve')] : [])];
}

/** The ships' own list: those on duty in the order they take off, the broken, those in reserve, and those on sale. The picked one is open. */
function shipParts(progress, pick, ask, readOnly) {
  const { base } = progress, duty = onDuty(base);
  const ship = (i, more) => {
    const at = `ship${i}`, s = base.ships[i], open = pick === at;
    return rowOf(at, s.ship, {
      level: s.level, broken: Boolean(s.broken), hits: null, go: at, ship: true, open, grip: !readOnly && !s.broken, moves: open && !readOnly ? shipMoves(progress, at, ask) : [], ...more,
    });
  };
  const rest = base.ships.map((_, i) => i).filter((i) => !duty.includes(`ship${i}`));
  return parts(
    { title: '', rows: duty.map((at, i) => ship(Number(at.slice(4)), { num: String(i + 1), before: i === UP_MOST ? 'Next, as those fall' : '' })) },
    { title: 'Broken', rows: rest.filter((i) => base.ships[i].broken).map((i) => ship(i, { num: '', btn: rowFix(progress, `ship${i}`, readOnly) })) },
    { title: 'In reserve', rows: rest.filter((i) => !base.ships[i].broken).map((i) => ship(i, { num: '', btn: readOnly ? null : button(progress, toPlace(base, `ship${i}`, duty.length - 1), 'Put on duty'), cls: 'gold' })) },
    { title: 'For sale', rows: readOnly ? [] : shipOffers(progress) },
  );
}

/** What opens under the picked vehicle: buttons. One that stands ready goes to the store where another then takes its place. */
function vehicleMoves(progress, at, ask) {
  const { base } = progress, t = thingAt(base, at);
  if (t.broken) return [{ ...button(progress, { do: 'salvage', at }, ask === at ? 'Salvage for' : 'Salvage'), asked: ask === at }];
  const last = base.vehicles.length - 1, away = { do: 'line', at, to: last }, r = tryAct(base, away), swaps = r.ok && readyOf(base).includes(at) && !readyOf(r.base).includes(`veh${last}`);
  return [...(swaps ? [button(progress, away, 'To store')] : []), ...(t.level < 3 ? [button(progress, { do: 'improve', at }, 'Improve')] : [])];
}

/** The makes a pilot may buy: a navy's own its own, any other either. */
export const makesFor = ({ side }) => (MAKES.includes(side) ? [side] : MAKES);
/** The Garage's lists: the vehicles that stand ready, the wrecks, those in store, and those on sale, in the make `wants` where either may be had. The picked one is open. */
function vehicleParts(progress, pick, ask, readOnly, wants) {
  const { base } = progress, all = base.vehicles ?? [], ready = readyOf(base), makes = makesFor(progress), made = makes.includes(wants) ? wants : makes[0], mends = mendTimes(base), mixed = new Set(all.map((v) => v.make)).size > 1;
  const own = (i, more) => {
    const at = `veh${i}`, v = all[i], open = pick === at;
    const tags = [mixed && SIDES[v.make].short, v.broken ? 'broken' : v.hull !== undefined && `${Math.round(100 * (1 - v.hull))}% hurt`, mends[at] && `whole in ${counted(mends[at], 'sector', 'sectors')}`].filter(Boolean);
    return rowOf(at, v.id, { level: v.level, broken: Boolean(v.broken), tags, go: at, opens: true, open, moves: open && !readOnly ? vehicleMoves(progress, at, ask) : [], ...more });
  };
  const rest = all.map((_, i) => i).filter((i) => !ready.includes(`veh${i}`));
  return parts(
    { title: 'Ready', rows: ready.map((at) => own(Number(at.slice(3)))) },
    { title: 'Broken', rows: rest.filter((i) => all[i].broken).map((i) => own(i, { btn: rowFix(progress, `veh${i}`, readOnly) })) },
    { title: 'In store', rows: rest.filter((i) => !all[i].broken).map((i) => own(i, { btn: readOnly ? null : button(progress, { do: 'line', at: `veh${i}`, to: 0 }, 'Make ready'), cls: 'gold' })) },
    {
      title: 'For sale', choice: makes.length > 1 ? makes.map((id) => ({ act: { do: 'make', at: id }, label: SIDES[id].short, price: '', ok: true, on: id === made })) : null,
      rows: readOnly || thingAt(base, GARAGE.id).broken ? [] : Object.keys(VEHICLES).map((id) => rowOf(id, id, { tags: takesPlaces(id) > 1 ? ['2 places'] : [], line: THINGS[id][1], btn: button(progress, { do: 'buy', at: 'veh', id, make: made }, ''), cls: 'main' })),
    },
  );
}
/** The Garage's panel, standing or not. */
function garagePanel(progress, panel, { pick, ask, make }, readOnly) {
  const { base } = progress, at = GARAGE.id, t = garageOf(base), title = THINGS.garage[0];
  if (!t) return { ...panel, title, sub: 'Not built', line: THINGS.garage[1], then: nextLine({ id: 'garage', level: 0 }), buttons: readOnly ? [] : [button(progress, { do: 'buy', at, id: 'garage' }, 'Build')] };
  const { level, bay = 1, broken } = t, salvage = button(progress, { do: 'salvage', at }, ask === at ? 'Salvage for' : 'Salvage'), better = bay < BAY_PRICES.length;
  return {
    ...panel, title, sub: [broken && 'Broken', `Level ${ROMAN[level]}`, `${placesTaken(base)} of ${placesOf(base)} places in use`].filter(Boolean).join(' · '), line: bayLine(base),
    then: broken || readOnly ? '' : [nextLine(t), better && `Repair bay ${ROMAN[bay + 1]}: ${bayGives(bay + 1)}.`].filter(Boolean).join(' ') || 'At its best.',
    buttons: readOnly ? [] : broken ? [button(progress, { do: 'fix', at }, 'Fix'), { ...salvage, asked: ask === at }, ...markButton(progress, at)]
      : [...(level < 3 ? [button(progress, { do: 'improve', at }, 'Improve')] : []), ...(better ? [button(progress, { do: 'bay', at }, `Repair bay ${ROMAN[bay + 1]}`)] : [])],
    parts: vehicleParts(progress, pick, ask, readOnly, make),
  };
}

/** What there is for place `at`, free or taken: of the store, then on sale. */
const forPlace = (progress, at) => parts({ title: 'In store', rows: placeOf(at) === 'spot' ? fromStore(progress, at) : [] }, { title: 'For sale', rows: offers(progress, at) });

/** The button that sets the yard on the broken thing at `at`, or takes the mark off it: none with no yard, or where what stops it stops Fix too, which says so. */
function markButton(progress, at) {
  const mark = button(progress, { do: 'mark', at }, progress.base.yard.next === at ? 'Unmark' : 'Yard: mend next');
  return mark.ok ? [mark] : [];
}

/** What may be done with what is picked in the store: better it, fix it, sell it. */
function storeButtons(progress, at, ask) {
  const { base } = progress, t = thingAt(base, at), sells = sellsFor(base, at);
  return [
    ...(t.broken ? [button(progress, { do: 'fix', at }, 'Fix'), ...markButton(progress, at)] : t.level < 3 ? [button(progress, { do: 'improve', at }, 'Improve')] : []),
    ...(sells === null ? [] : [{ ...button(progress, { do: 'salvage', at }, 'Sell for'), asked: ask === at }]),
  ];
}
/** What to do with a whole thing picked up from the store, or why no place takes it. */
function placeWords(base, at) {
  const places = movesFor(base, at);
  if (places.length) return `Pick a lit spot.${places.some((to) => thingAt(base, to)) ? ' On a dashed one, the gun there goes into the store.' : ''}`;
  const why = Object.keys(SPOT_AT).map((to) => tryAct(base, { do: 'move', at, to })).find((r) => !r.ok && !r.why.zone && !r.why.wall && !r.why.wallFirst); // (what stands in the way of a free spot)
  return why ? whyText(why.why) : '';
}

const listed = (words) => (words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words.at(-1)}` : words[0]);
/** The sides of your base the Bloom's pods fall on, `from` of them, in words: with one left free, the one you need not look to. */
export const podSidesText = (from) => (from.length === POD_SIDES.length - 1 ? `every side but the ${POD_SIDES.find((side) => !from.includes(side))}` : from.length >= POD_SIDES.length ? 'every side' : listed(from));

/** The panel for what is picked: `{ title, level, hits, sub, line, hint, then, parts, buttons, note }`, `parts` its lists, `{ title, rows, empty }` (see rowOf). */
function panelOf(progress, { pick = null, move = null, ask = null, make = null }, readOnly, foe) {
  const { base } = progress;
  const panel = { title: '', level: 0, hits: null, sub: '', line: '', hint: '', then: '', parts: [], buttons: [], note: '' };
  if (move && placeOf(move) !== 'store') {
    const taken = movesFor(base, move).some((at) => thingAt(base, at));
    return { ...panel, title: `Move the ${nameOf(base, move)}`, sub: 'Pick a lit spot. Esc keeps it where it is.', line: taken ? 'On a dashed one, the gun there goes into the store.' : '' };
  }
  if (!pick) {
    const coming = foe && { line: `The ${SIDES[foe.by].short} is coming${foe.both ? ', above and below' : ''}. ${foe.drops ? `${foe.drops} ${landsBy(foe.by)}.` : ''}${foe.post ? ` They will go for the ${foe.post} outpost.` : ''}${foe.sat ? (foe.by === 'bloom' ? ' The Crescent will fire on the satellite.' : ' Their cruiser goes for the satellite first.') : ''}`.trim(), note: 'Esc goes back to the choices.' };
    const broken = keysOf(base).filter((at) => !['store', 'veh'].includes(placeOf(at)) && thingAt(base, at).broken);
    const stored = inStore(base).map(({ at, t, all, next }) => ownRow(base, at, t, { all, next, go: at, btn: rowFix(progress, at, readOnly) }));
    return {
      ...panel,
      title: broken.length ? `${broken.length} ${broken.length === 1 ? 'thing is' : 'things are'} broken` : 'In store',
      parts: parts(
        { title: '', rows: broken.map((at) => ownRow(base, at, thingAt(base, at), { name: nameOf(base, at), go: at, btn: rowFix(progress, at, readOnly) })) },
        { title: broken.length ? 'In store' : '', rows: stored, empty: stored.length ? '' : 'Nothing in store.' },
        { title: 'For sale', rows: readOnly ? [] : offers(progress, 'store') },
      ),
      note: base.fell ? `The ${SIDES[base.fell].short} will not be back for ${counted(base.quiet, 'sector', 'sectors')}.` : '',
      ...coming,
    };
  }
  const t = thingAt(base, pick), kind = placeOf(pick);
  if (kind === 'ship') {
    return {
      ...panel, title: 'Defending ships', sub: base.ships.length ? `They take off in this order.${readOnly ? '' : ' Drag to change it.'}` : SHIPS_LINE,
      parts: shipParts(progress, pick, ask, readOnly),
    };
  }
  if (homeOf(pick) === GARAGE.id) return garagePanel(progress, panel, { pick, ask, make }, readOnly);
  if (!t) {
    if (kind === 'wall') {
      return {
        ...panel, title: `Wall ${pick.slice(4)}`, sub: 'Not built', line: THINGS.wall[1],
        buttons: readOnly ? [] : [button(progress, { do: 'buy', at: pick }, 'Build')],
      };
    }
    if (kind === 'tower') {
      return {
        ...panel, title: 'Tower', sub: 'No armour', line: THINGS.tower[1], then: nextLine({ id: 'tower', level: 1 }),
        buttons: readOnly ? [] : [button(progress, { do: 'buy', at: pick }, 'Armour')],
      };
    }
    if (kind === 'port') {
      return {
        ...panel, title: THINGS.port[0], sub: 'Not built', line: THINGS.port[1], then: nextLine({ id: 'port', level: 0 }),
        buttons: readOnly ? [] : [button(progress, { do: 'buy', at: pick }, 'Build')],
      };
    }
    if (kind === 'post') {
      return {
        ...panel, title: postName(pick), sub: 'Not built', line: THINGS.post[1], then: postGives(pick),
        buttons: readOnly ? [] : [button(progress, { do: 'buy', at: pick }, 'Build')],
      };
    }
    if (kind === 'sat') {
      return {
        ...panel, title: THINGS.sat[0], sub: 'Not built', line: THINGS.sat[1], then: nextLine({ id: 'sat', level: 0 }),
        buttons: readOnly ? [] : [button(progress, { do: 'buy', at: pick }, 'Build')],
      };
    }
    const lists = readOnly ? [] : forPlace(progress, pick);
    const sub = kind === 'lot' ? 'Building lot' : SPOT_AT[pick].zone === 'wall' ? 'On the wall: light guns only' : zoneOf(pick);
    return { ...panel, title: kind === 'lot' ? 'Empty lot' : 'Empty spot', sub, parts: lists, line: lists.length || readOnly ? '' : 'Nothing more to build here yet.' };
  }
  const out = {
    ...panel, title: nameOf(base, pick), hits: hitsOf(t.id), line: `${THINGS[t.id][1]}${t.id === 'repairrig' && CUT_OFF.has(pick) ? ' From here: only what stands by the strip.' : ''}`,
    sub: [t.broken && 'Broken', `Level ${ROMAN[t.level]}`, kind === 'store' ? 'In store' : zoneOf(pick)].filter(Boolean).join(' · '),
  };
  if (kind === 'port') out.line = portLine(base);
  if (kind === 'sat') out.line = satLine(base);
  if (kind === 'post') Object.assign(out, { line: postLine(base, pick), hits: levelStands(t) >= 2 ? AIR : null });
  if (kind === 'store') {
    out.level = t.level;
    if (!readOnly) Object.assign(out, { buttons: storeButtons(progress, pick, ask), hint: t.broken ? '' : placeWords(base, pick), note: move ? 'Esc puts it back.' : '' });
    return out;
  }
  if (readOnly) return out;
  if (t.broken) {
    const fix = button(progress, { do: 'fix', at: pick }, 'Fix'), salvage = button(progress, { do: 'salvage', at: pick }, 'Salvage');
    if (ask === pick) Object.assign(salvage, { label: 'Salvage for', asked: true });
    out.buttons = [fix, ...(['port', 'post', 'sat'].includes(kind) ? [] : [salvage]), ...markButton(progress, pick)];
  } else {
    if (t.level < mostOf(t.id)) out.buttons = [button(progress, { do: 'improve', at: pick }, 'Improve')];
    out.then = nextLine(t) || 'At its best.';
  }
  if (kind === 'spot') {
    out.buttons.push(button(progress, { do: 'move', at: pick, to: 'store' }, 'Take down'));
    out.parts = forPlace(progress, pick);
  }
  if (kind === 'spot' || kind === 'lot') out.note = 'Drag it, or press M, to move it.';
  return out;
}

/** A spot, a lot or a section of wall on the map, `x` and `y` as shares of VIEW. */
function place(at, x, z, kind, base, ui, lit) {
  const t = thingAt(base, at), next = at === ui.next, where = kind === 'spot' ? zoneOf(at) : kind === 'lot' ? 'Building lot' : '';
  const name = kind === 'wall' ? `Wall ${at.slice(4)}` : kind === 'tower' ? 'Tower' : kind === 'port' || kind === 'sat' ? THINGS[kind][0] : kind === 'post' ? postName(at) : t ? THINGS[t.id][0] : kind === 'lot' ? 'Empty lot' : 'Empty spot';
  const words = [name, !t && where, t && `level ${t.level}`, t?.broken && 'broken', next && 'mended next', !t && ['wall', 'port', 'post', 'sat'].includes(kind) && 'not built', !t && kind === 'tower' && 'no armour', t && where].filter(Boolean).join(', ');
  return {
    at, kind, x: (x - VIEW[0]) / VIEW[2], y: (z - VIEW[1]) / VIEW[3], id: t?.id ?? null, level: t?.level ?? 0, broken: Boolean(t?.broken),
    on: ui.pick === at, next, lit: lit.includes(at), label: words,
  };
}

/** The Garage's, broken too where a vehicle of its is. */
function garagePlace(base, ui) {
  const p = place(GARAGE.id, GARAGE.x, GARAGE.z, 'lot', base, ui, []);
  return [{ ...p, on: homeOf(ui.pick) === GARAGE.id, label: p.id ? `${p.label}, ${placesTaken(base)} of ${placesOf(base)} places in use` : 'Garage, not built' }];
}

/** The defending ships' one place: how many are on duty, and whether one is broken. */
function shipsPlace(base, ui) {
  const n = onDuty(base).length, broken = base.ships.filter((s) => s.broken).length;
  return {
    ...place('ship', ...SHIPS_AT, 'ship', base, ui, []), id: base.ships.length ? base.ships[0].ship : null, count: n, broken: broken > 0, on: placeOf(ui.pick) === 'ship', next: placeOf(ui.next) === 'ship',
    label: ['Defending ships', `${dutyLine(base)} on duty`, broken && `${broken} broken`].filter(Boolean).join(', '),
  };
}

/** The middle of section `n`'s longest side, clear of the corner its gun stands on. */
function middleOf({ sides }) {
  const [a, b] = sides.map(sideOf).sort((p, q) => long(q) - long(p))[0];
  return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
}
const long = ([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/**
 * The whole screen: `top` (the figures along the top), `places` (the tower among them) and `walls` (the map), `panel`, and `held`, what is off
 * the ground or in hand: what is moving, or a whole thing picked in the store that some place takes. `asked`: what is picked, moving or asked about; `readOnly`: mid-run, when it only shows. `foe`: what is known of an attack on it you are about to meet (baseattack.js knownOf), or null.
 */
export function baseMapModel(progress, asked = {}, { readOnly = false, foe = null } = {}) {
  const { base } = progress, { pick = null } = asked;
  const held = asked.move ?? (!readOnly && placeOf(pick) === 'store' && movesFor(base, pick).length ? pick : null);
  const ui = { ...asked, move: held, next: yardWork(base)?.at ?? null }, lit = held ? movesFor(base, held) : [];
  // A wall's gun spot shows once its section is built, or a gun is there.
  const spots = SPOTS.filter((s) => s.zone !== 'wall' || base.walls[s.id.slice(1)] || base.spots[s.id]).map((s) => place(s.id, s.x, s.z, 'spot', base, ui, lit));
  const lots = LOTS.map((l) => place(l.id, l.x, l.z, 'lot', base, ui, lit));
  const walls = SECTIONS.map((s) => {
    const [x, z] = middleOf(s);
    return { ...place(`wall${s.id}`, x, z, 'wall', base, ui, lit), sides: s.sides };
  });
  const every = fixAll(base), some = tryAct(base, { do: 'fixAll' }, progress.credits);
  return {
    held,
    top: {
      defences: roomLine(base),
      ships: `${dutyLine(base)} on duty`,
      store: String(base.store.length),
      yard: yardLine(base),
      fixAll: !readOnly && every.keys.length ? { act: { do: 'fixAll' }, label: 'Fix all', price: scoreText(every.cost), short: !some.ok, why: some.ok ? '' : whyText(some.why), ok: some.ok } : null,
    },
    places: [...spots, ...lots, ...garagePlace(base, ui), place('tower', 0, 0, 'tower', base, ui, lit), place('port', ...PORT_AT, 'port', base, ui, lit), ...POSTS_AT.map(({ at, x, z, out }) => ({ ...place(at, x, z, 'post', base, ui, lit), out })), place('sat', ...SAT_AT, 'sat', base, ui, lit), shipsPlace(base, ui)], walls, panel: panelOf(progress, ui, readOnly, foe),
  };
}

/** Where you may begin in an attack fought on the ground and over it: a button each before Go, the first the one you begin at if you choose nothing; and what they are called. */
export const BEGINS = Object.freeze({ title: 'Begin', at: Object.freeze([['ground', 'On the ground'], ['space', 'Above']]), note: 'Climb or dive to cross at any time.' });

const WAYS = Object.freeze({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] });

/** The place an arrow `key` goes to from `from` among `places`: the nearest that way, or null. */
export function nearest(places, from, key) {
  const way = WAYS[key], a = places.find((p) => p.at === from);
  if (!way || !a) return null;
  let best = null, least = Infinity;
  for (const p of places) {
    const dx = (p.x - a.x) * VIEW[2], dy = (p.y - a.y) * VIEW[3], along = dx * way[0] + dy * way[1], off = Math.abs(dx * way[1] - dy * way[0]);
    if (p === a || along <= 1 || off > along * 2) continue;
    const score = along + off * 1.6;
    if (score < least) [best, least] = [p.at, score];
  }
  return best;
}

/** The button that mends the hull on a visit, from `quote` (visit.js hullQuote): what one press costs, or what a full mend would and that it is short; null with nothing to mend. */
export function mendButton({ missing, points, price, toFull }) {
  if (missing <= 0) return null;
  const part = points < missing;
  return { act: { do: 'mend' }, label: part && points > 0 ? `Mend ${Math.floor(points)} of ${Math.ceil(missing)}` : 'Mend hull', price: scoreText(points > 0 ? price : toFull), ok: points > 0, short: points === 0, why: points === 0 ? 'Short of credits' : '' };
}
