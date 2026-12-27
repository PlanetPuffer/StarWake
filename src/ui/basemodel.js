// What the build map of your base says (the home-planet design's §3), apart from the page: the places on the map, the one
// panel for what is picked, the words, and which place an arrow key goes to. Pure; ui/basemap.js draws it.
import { LOTS, SECTIONS, SPOTS, sideOf } from '../gen/baseplan.js';
import { BASE_NAME, BEACON_SHIPS, BUILDINGS, DEFENCES, MEDICAL, SCHOOL, SHIP_PRICES, SPOT_AT, WORKSHOP_OFF, YARD_EVERY, ZONES, allowed, allowsAt, countOf, dutyPlaces, fixAll, keysOf, movesFor, onDuty, placeOf, sellsFor, thingAt, tryAct, yardWork } from '../sim/base.js';
import { GUNS } from '../sim/baseguns.js';
import { UP_MOST } from '../sim/baseships.js';
import { STAND_HULL } from '../sim/basestands.js';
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
  wall: ['Wall', 'Stops vehicles and their shots. Never yours.'],
  tower: ['Tower armour', 'If the tower falls while you fight there, the run is over.'],
});
const ZONE_WORDS = Object.freeze({ inside: 'Inside the wall', wall: 'On the wall', outside: 'Outside the wall', strip: 'By the strip' });
const { wall: WALL_HULL, tower: TOWER_HULL } = STAND_HULL, ROMAN = Object.freeze(['', 'I', 'II', 'III']);

const SHIPS_LINE = `They take off from your strip when Cairn is attacked, ${UP_MOST} at a time.`;
/** Where the defending ships are on the map: south of the pads they stand on. */
const SHIPS_AT = Object.freeze([-46, 366]);

/** The spots a rig cannot leave for the town: the strip's cutting lies between. */
const CUT_OFF = new Set(['s1', 's2', 's3']);

/** The name of a thing of your base by its id, a ship's too. */
export const thingName = (id) => (Object.hasOwn(SHIP_PRICES, id) ? SHIPS[id].name : THINGS[id][0]);
/** Where ship `at`, whole, is in the line: its turn on duty, or in reserve. */
const dutyOf = (base, at) => { const n = onDuty(base).indexOf(at); return n < 0 ? 'In reserve' : `On duty, ${n + 1} of ${onDuty(base).length}`; };
const nameOf = (base, at) => (placeOf(at) === 'wall' ? `Wall ${at.slice(4)}` : thingName(thingAt(base, at).id));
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
  const { defences, ships, beamtower, generator, repairrig } = allowsAt(id, level);
  if (id === 'hangar') return `${ships} ships on duty`;
  if (id === 'homes') return `${defences} defences`;
  if (id === 'power') return `${counted(beamtower, 'beam tower', 'beam towers')}, ${counted(generator, 'shield dome', 'shield domes')}`;
  return id === 'workshop' ? `${counted(repairrig, 'repair rig', 'repair rigs')}, fixing ${WORKSHOP_OFF[level]}% cheaper` : RADAR_TELLS[level];
}

/** What the next level of `t` adds. */
function nextLine(t) {
  const level = t.level + 1;
  if (level > 3) return '';
  if (t.id === 'wall') return `Level ${ROMAN[level]}: ${scoreText(WALL_HULL[level - 1])} hull.`;
  if (t.id === 'tower') return `Level ${ROMAN[level]}: ${scoreText(TOWER_HULL[level - 1])} hull.`;
  if (Object.hasOwn(BUILDINGS, t.id)) return `Level ${ROMAN[level]}: ${givesAt(t.id, level)}.`;
  return level === 2 ? 'Level II: a quarter more hull, 15% more fire.' : 'Level III: half more hull, 30% more fire.';
}

/** What a defence or a defending ship hits, `{ words, marks }`, a gun's read from the guns' own table, or null for one that does not shoot. */
export function hitsOf(id) {
  if (Object.hasOwn(SHIP_PRICES, id)) return { words: 'HITS AIR', marks: ['ship'] };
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

/** What is in the store that `fits` (all, unless given), alike ones as one: `{ at, id, name }`, `at` the first of them. Alike: of a kind and level, whole or broken the same way, bought or given, and what the yard is on alone. */
function inStore(base, fits = () => true) {
  const alike = new Map(), kinds = Object.keys(DEFENCES), mends = yardWork(base)?.at;
  base.store.forEach((t, i) => {
    if (!fits(t)) return;
    const at = `store${i}`, next = mends === at, key = [t.id, t.level, t.broken, t.free, next].join(), g = alike.get(key);
    if (g) g.n++;
    else alike.set(key, { at, t, n: 1, next });
  });
  return [...alike.values()].sort((a, b) => kinds.indexOf(a.t.id) - kinds.indexOf(b.t.id) || b.t.level - a.t.level)
    .map(({ at, t, n, next }) => ({ at, id: t.id, name: [`${THINGS[t.id][0]} ${ROMAN[t.level]}${n > 1 ? ` ×${n}` : ''}`, t.free && 'given', t.broken && 'broken', next && 'mended next'].filter(Boolean).join(', ') }));
}

/** What may be bought for the place `at`, or into the store, of what is sold: rows, each with its price, or why not. */
function offers(progress, at) {
  const kind = placeOf(at);
  return [...Object.keys(kind === 'lot' ? BUILDINGS : DEFENCES)].flatMap((id) => {
    const r = tryAct(progress.base, { do: 'buy', at, id }, progress.credits);
    if (r.why?.zone || r.why?.built) return [];
    return [{ key: id, id, name: THINGS[id][0], hits: hitsOf(id), line: Object.hasOwn(BUILDINGS, id) ? `${THINGS[id][1]} Level I: ${givesAt(id, 1)}.` : THINGS[id][1], ...button(progress, { do: 'buy', at, id }, 'Buy') }];
  }).sort((a, b) => tryAct(progress.base, a.act).cost - tryAct(progress.base, b.act).cost);
}
/** What is whole in the store that may stand at spot `at`, one of a kind and level: rows, each with why not where it may not now. */
const fromStore = (progress, at) => inStore(progress.base, (t) => !t.broken && ZONES[SPOT_AT[at].zone].includes(t.id)).map(({ at: from, id, name }) => ({
  key: from, id, name, hits: hitsOf(id), line: THINGS[id][1], ...button(progress, { do: 'move', at: from, to: at }, 'Place'),
}));
/** The parts of a list that hold something, each under its title. */
const parts = (...all) => all.filter((p) => (p.rows ?? p.things).length > 0);

/** What sets a defending ship apart: its hull. */
function shipLine(id) {
  const more = Math.round(100 * (SHIPS[id].hull - 1));
  return `${SHIPS[id].role}.${more ? ` ${Math.abs(more)}% ${more > 0 ? 'more' : 'less'} hull than a ${SHIPS.wayfarer.name}.` : ''}`;
}
/** The ships on sale for the base: those the dock would show you, cheapest first. */
const shipOffers = (progress) => listedShips(progress).filter((id) => Object.hasOwn(SHIP_PRICES, id)).sort((a, b) => SHIP_PRICES[a] - SHIP_PRICES[b]).map((id) => ({
  key: id, id, name: SHIPS[id].name, hits: hitsOf(id), line: shipLine(id), ...button(progress, { do: 'buy', at: 'ship', id }, 'Buy'),
}));
/** A line that goes to the thing at `at`, with its Fix while it is broken, or else `more`, a button. */
const lineOf = (progress, at, name, readOnly, more = null) => {
  const t = thingAt(progress.base, at);
  return { at, id: t.id, name, broken: Boolean(t.broken), ...(readOnly ? null : t.broken ? button(progress, { do: 'fix', at }, 'Fix') : more) };
};

/** What may be done with the place of the whole ship `at` in the line: buttons. With places to spare all are on duty, and there is no reserve to go to. */
function lineActs(progress, at) {
  const { base } = progress, line = base.ships.flatMap((s, i) => (s.broken ? [] : [i])), n = line.indexOf(Number(at.slice(4))), duty = onDuty(base).length;
  const go = (k, label) => button(progress, { do: 'line', at, to: line[k] }, label);
  if (n >= duty) return [go(duty - 1, 'Put on duty')];
  return [...(n > 0 ? [go(n - 1, 'Fly sooner')] : []), ...(n < duty - 1 ? [go(n + 1, 'Fly later')] : []), ...(line.length > duty ? [go(duty, 'To reserve')] : [])];
}

/** The ships' own list: those on duty in the order they take off, the broken, those in reserve, and those on sale. */
function shipParts(progress, readOnly) {
  const { base } = progress, duty = onDuty(base), line = base.ships.map((s, i) => ({ s, at: `ship${i}`, name: `${SHIPS[s.ship].name} ${ROMAN[s.level]}` })), of = (at) => line.find((l) => l.at === at);
  return parts(
    { title: 'On duty, in turn', things: duty.map((at, i) => lineOf(progress, at, `${i + 1}. ${of(at).name}`, readOnly)) },
    { title: 'Broken', things: line.filter((l) => l.s.broken).map((l) => lineOf(progress, l.at, l.name, readOnly)) },
    { title: 'In reserve', things: line.filter((l) => !l.s.broken && !duty.includes(l.at)).map((l) => lineOf(progress, l.at, l.name, readOnly, lineActs(progress, l.at)[0])) },
    { title: 'For sale', rows: readOnly ? [] : shipOffers(progress) },
  );
}

/** What there is for place `at`, free or taken: of the store, then on sale. */
const forPlace = (progress, at) => parts({ title: 'In store', rows: placeOf(at) === 'spot' ? fromStore(progress, at) : [] }, { title: 'For sale', rows: offers(progress, at) });

/** The button that sets the yard on the broken thing at `at`, or takes the mark off it: none with no yard, or where what stops it stops Fix too, which says so. */
function markButton(progress, at) {
  const mark = button(progress, { do: 'mark', at }, progress.base.yard.next === at ? 'Unmark' : 'Yard: mend next');
  return mark.ok ? [mark] : [];
}

/** What to do with what is picked in the store: put it up, better it, sell it. */
function storeButtons(progress, at, ask) {
  const { base } = progress, t = thingAt(base, at), sells = sellsFor(base, at);
  const spot = Object.keys(SPOT_AT).map((to) => tryAct(base, { do: 'move', at, to })).find((r) => !r.ok && !r.why.zone && !r.why.wall && !r.why.wallFirst); // (what stands in the way of a free spot)
  const place = { act: { do: 'place', at }, label: 'Place', price: '', short: false, ok: movesFor(base, at).length > 0, why: '' };
  if (!place.ok) place.why = spot ? whyText(spot.why) : '';
  return [
    ...(t.broken ? [button(progress, { do: 'fix', at }, 'Fix'), ...markButton(progress, at)] : [place, ...(t.level < 3 ? [button(progress, { do: 'improve', at }, 'Improve')] : [])]),
    ...(sells === null ? [] : [{ ...button(progress, { do: 'salvage', at }, ask === at ? 'Sell for' : 'Sell'), asked: ask === at }]),
  ];
}

/** The panel for what is picked: `{ title, hits, sub, line, then, parts, buttons, note }`, `parts` its lists, `{ title, things (each goes to one) or rows (each to be had for the place picked, or the store) }`. */
function panelOf(progress, { pick = null, move = null, ask = null }, readOnly, foe) {
  const { base } = progress;
  const panel = { title: '', hits: null, sub: '', line: '', then: '', parts: [], buttons: [], note: '' };
  if (move) {
    const taken = movesFor(base, move).some((at) => thingAt(base, at));
    return { ...panel, title: `${placeOf(move) === 'store' ? 'Place' : 'Move'} the ${nameOf(base, move)}`, sub: 'Pick a lit spot. Esc keeps it where it is.', line: taken ? 'On a dashed one, the gun there goes into the store.' : '' };
  }
  if (!pick) {
    const coming = foe && { line: `The ${SIDES[foe.by].short} is coming. ${foe.drops ? `${foe.drops} dropships.` : ''}`.trim(), note: 'Esc goes back to the choices.' };
    const broken = keysOf(base).filter((at) => placeOf(at) !== 'store' && thingAt(base, at).broken);
    return {
      ...panel,
      title: broken.length ? `${broken.length} ${broken.length === 1 ? 'thing is' : 'things are'} broken` : BASE_NAME,
      sub: broken.length || readOnly ? '' : 'Pick a place to build.',
      parts: parts(
        { title: '', things: broken.map((at) => lineOf(progress, at, nameOf(base, at), readOnly)) },
        { title: 'In store', things: inStore(base).map(({ at, name }) => lineOf(progress, at, name, readOnly)) },
        { title: 'For sale, into the store', rows: readOnly ? [] : offers(progress, 'store') },
      ),
      note: base.fell ? `The ${SIDES[base.fell].short} will not be back for ${counted(base.quiet, 'sector', 'sectors')}.` : '',
      ...coming,
    };
  }
  const t = thingAt(base, pick), kind = placeOf(pick);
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
    if (kind === 'ship') {
      return {
        ...panel, title: 'Defending ships', sub: `${dutyLine(base)} on duty`, line: SHIPS_LINE, parts: shipParts(progress, readOnly),
      };
    }
    const lists = readOnly ? [] : forPlace(progress, pick);
    return {
      ...panel, title: kind === 'lot' ? 'Empty lot' : 'Empty spot', sub: kind === 'lot' ? 'Building lot' : zoneOf(pick), parts: lists,
      line: lists.length || readOnly ? '' : 'Nothing more to build here yet.',
    };
  }
  const out = {
    ...panel, title: nameOf(base, pick), hits: hitsOf(t.id), line: kind === 'ship' ? shipLine(t.id) : `${THINGS[t.id][1]}${t.id === 'repairrig' && CUT_OFF.has(pick) ? ' From here: only what stands by the strip.' : ''}`,
    sub: [t.broken && 'Broken', `Level ${ROMAN[t.level]}`, kind === 'store' ? 'In store' : kind === 'ship' && !t.broken ? dutyOf(base, pick) : zoneOf(pick)].filter(Boolean).join(' · '),
    parts: kind === 'ship' ? [{ title: '', things: [{ at: 'ship', id: 'hangar', name: 'All defending ships', broken: false }] }] : [],
  };
  if (readOnly) return out;
  if (kind === 'store') out.buttons = storeButtons(progress, pick, ask);
  else if (t.broken) {
    const fix = button(progress, { do: 'fix', at: pick }, 'Fix'), salvage = button(progress, { do: 'salvage', at: pick }, 'Salvage');
    if (ask === pick) Object.assign(salvage, { label: 'Salvage for', asked: true });
    out.buttons = [fix, salvage, ...markButton(progress, pick)];
  } else {
    if (t.level < 3) out.buttons = [button(progress, { do: 'improve', at: pick }, 'Improve')];
    if (kind === 'ship') out.buttons.push(...lineActs(progress, pick));
  }
  if (!t.broken) out.then = t.level < 3 ? nextLine(t) : 'At its best.';
  if (kind === 'spot') {
    out.buttons.push(button(progress, { do: 'move', at: pick, to: 'store' }, 'Take down'));
    out.parts = forPlace(progress, pick).map((p) => ({ ...p, title: `${p.title}, in its place` }));
  }
  if (kind === 'spot' || kind === 'lot') out.note = 'Drag it, or press M, to move it.';
  return out;
}

/** A spot, a lot or a section of wall on the map, `x` and `y` as shares of VIEW. */
function place(at, x, z, kind, base, ui, lit) {
  const t = thingAt(base, at), next = at === ui.next, where = kind === 'spot' ? zoneOf(at) : kind === 'lot' ? 'Building lot' : '';
  const name = kind === 'wall' ? `Wall ${at.slice(4)}` : kind === 'tower' ? 'Tower' : t ? THINGS[t.id][0] : kind === 'lot' ? 'Empty lot' : 'Empty spot';
  const words = [name, !t && where, t && `level ${t.level}`, t?.broken && 'broken', next && 'mended next', !t && kind === 'wall' && 'not built', !t && kind === 'tower' && 'no armour', t && where].filter(Boolean).join(', ');
  return {
    at, kind, x: (x - VIEW[0]) / VIEW[2], y: (z - VIEW[1]) / VIEW[3], id: t?.id ?? null, level: t?.level ?? 0, broken: Boolean(t?.broken),
    on: ui.pick === at, next, lit: lit.includes(at), label: words,
  };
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
 * The whole screen: `top` (the figures along the top), `places` (the tower among them) and `walls` (the map) and `panel`. `asked`: what is picked,
 * moving or asked about; `readOnly`: mid-run, when it only shows. `foe`: what is known of an attack on it you are about to meet (baseattack.js knownOf), or null.
 */
export function baseMapModel(progress, asked = {}, { readOnly = false, foe = null } = {}) {
  const { base } = progress, ui = { ...asked, next: yardWork(base)?.at ?? null }, lit = ui.move ? movesFor(base, ui.move) : [];
  // A wall's gun spot shows once its section is built, or a gun is there.
  const spots = SPOTS.filter((s) => s.zone !== 'wall' || base.walls[s.id.slice(1)] || base.spots[s.id]).map((s) => place(s.id, s.x, s.z, 'spot', base, ui, lit));
  const lots = LOTS.map((l) => place(l.id, l.x, l.z, 'lot', base, ui, lit));
  const walls = SECTIONS.map((s) => {
    const [x, z] = middleOf(s);
    return { ...place(`wall${s.id}`, x, z, 'wall', base, ui, lit), sides: s.sides };
  });
  const every = fixAll(base), some = tryAct(base, { do: 'fixAll' }, progress.credits);
  return {
    top: {
      defences: roomLine(base),
      ships: dutyLine(base),
      store: String(base.store.length),
      yard: yardLine(base),
      fixAll: !readOnly && every.keys.length ? { act: { do: 'fixAll' }, label: 'Fix all', price: scoreText(every.cost), short: !some.ok, why: some.ok ? '' : whyText(some.why), ok: some.ok } : null,
    },
    places: [...spots, ...lots, place('tower', 0, 0, 'tower', base, ui, lit), shipsPlace(base, ui)], walls, panel: panelOf(progress, ui, readOnly, foe),
  };
}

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
