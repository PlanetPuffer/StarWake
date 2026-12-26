// What the build map of your base says (the home-planet design's §3), apart from the page: the places on the map, the one
// panel for what is picked, the words, and which place an arrow key goes to. Pure; ui/basemap.js draws it.
import { LOTS, SECTIONS, SPOTS, sideOf } from '../gen/baseplan.js';
import { BASE_NAME, BEACON_SHIPS, BUILDINGS, ON_SALE, SCHOOL, WORKSHOP_OFF, YARD_EVERY, allowed, allowsAt, countOf, fixAll, keysOf, movesFor, placeOf, thingAt, tryAct, yardWork } from '../sim/base.js';
import { GUNS } from '../sim/baseguns.js';
import { STAND_HULL } from '../sim/basestands.js';
import { SIDES } from '../sim/sides.js';
import { scoreText } from './figures.js';

/** The part of the land the map shows: [x, z, across, down]. */
export const VIEW = Object.freeze([-685, -699, 1370, 1110]);

/** Each thing's name and what it does, in a line. */
export const THINGS = Object.freeze({
  flak: ['Flak gun', 'For fliers first, then what drives in.'],
  fieldgun: ['Field gun', 'One straight shot at a time, the cheap answer to tanks.'],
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
  hangar: ['Hangar', 'Room for defending ships.'],
  power: ['Power station', 'Powers beam towers and shield domes.'],
  workshop: ['Workshop', 'Repair rigs, and cheaper fixing.'],
  radar: ['Radar station', 'Says more of an attack before it comes.'],
  builders: ['Builders’ yard', 'Mends what is broken for nothing as you clear sectors.'],
  gunnery: ['Gunnery school', 'The base’s guns fire faster.'],
  beacon: ['Beacon', 'Once an attack, friendly ships come as the tower falls under half.'],
  medical: ['Medical bay', 'A ship shot down flies again.'],
  wall: ['Wall', 'Stops vehicles and their shots. Never yours.'],
  tower: ['Tower armour', 'If the tower falls while you fight there, the run is over.'],
});
const ZONE_WORDS = Object.freeze({ inside: 'Inside the wall', wall: 'On the wall', outside: 'Outside the wall', strip: 'By the strip' });
const { wall: WALL_HULL, tower: TOWER_HULL } = STAND_HULL, ROMAN = Object.freeze(['', 'I', 'II', 'III']);

const nameOf = (base, at) => (placeOf(at) === 'wall' ? `Wall ${at.slice(4)}` : THINGS[thingAt(base, at).id][0]);
const zoneOf = (at) => (placeOf(at) === 'spot' ? ZONE_WORDS[SPOTS.find((s) => s.id === at).zone] : placeOf(at) === 'lot' ? 'Building lot' : '');

/** Why something cannot be done, in the few words the player reads. */
export function whyText(why) {
  if (why.short !== undefined) return `Short ${scoreText(why.short)}`;
  if (why.need) return `Needs ${THINGS[why.need][0]} ${ROMAN[why.level]}`;
  if (why.broken) return `${THINGS[why.broken][0]} broken`;
  if (why.gunOn) return 'Move its gun first';
  if (why.wall) return `Build Wall ${why.wall} first`;
  if (why.wallFirst) return `Fix Wall ${why.wallFirst} first`;
  if (why.built) return 'Built already';
  return why.most ? 'No room' : '';
}

/** A button for `act`: `label` and its price, and what stops it (`why`, else `short` of the credits). */
function button(progress, act, label) {
  const r = tryAct(progress.base, act, progress.credits), cost = r.cost;
  const price = cost === undefined ? '' : scoreText(Math.abs(cost));
  return { act, label, price, short: Boolean(r.why?.short), why: r.ok ? '' : whyText(r.why), ok: r.ok };
}

const RADAR_TELLS = Object.freeze(['', 'how many are coming', 'where they land', 'a sector sooner']);
const counted = (n, one, many) => `${n} ${n === 1 ? one : many}`;
/** What building `id` gives at `level`, in a few words. */
function givesAt(id, level) {
  if (id === 'builders') return `mends one thing every ${YARD_EVERY[level] > 1 ? `${YARD_EVERY[level]} sectors` : 'sector'}`;
  if (id === 'gunnery') return `${Math.round(100 * (SCHOOL[level] - 1))}% faster`;
  if (id === 'beacon') return BEACON_SHIPS[level] === 1 ? '1 ship' : `${BEACON_SHIPS[level]} ships`;
  const { defences, beamtower, generator, repairrig } = allowsAt(id, level);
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
  if (!ON_SALE.includes(t.id)) return '';
  if (Object.hasOwn(BUILDINGS, t.id)) return `Level ${ROMAN[level]}: ${givesAt(t.id, level)}.`;
  return level === 2 ? 'Level II: a quarter more hull, 15% more fire.' : 'Level III: half more hull, 30% more fire.';
}

/** What a defence hits, `{ words, marks }`, read from the guns' own table, or null for one that does not shoot. */
export function hitsOf(id) {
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

/** How many defences there are of those allowed; with more than that (Homes broken, or gone), that they stay and no more may be had. */
function defencesLine(base) {
  const n = countOf(base, 'defences'), most = allowed(base, 'defences');
  if (n <= most) return `${n} of ${most}`;
  return `${n} · no more ${Object.values(base.lots).some((t) => t.id === 'homes') ? 'till Homes are fixed' : 'without Homes'}`;
}

/** What may be bought for the empty place `at`, of what is sold. */
function offers(progress, at) {
  const kind = placeOf(at);
  return ON_SALE.filter((id) => id !== 'wall' && id !== 'tower').flatMap((id) => {
    const r = tryAct(progress.base, { do: 'buy', at, id }, progress.credits);
    if (r.why?.zone || r.why?.built || (kind === 'lot') !== Object.hasOwn(BUILDINGS, id)) return [];
    return [{ id, name: THINGS[id][0], hits: hitsOf(id), line: Object.hasOwn(BUILDINGS, id) ? `${THINGS[id][1]} Level I: ${givesAt(id, 1)}.` : THINGS[id][1], ...button(progress, { do: 'buy', at, id }, 'Buy') }];
  }).sort((a, b) => tryAct(progress.base, a.act).cost - tryAct(progress.base, b.act).cost);
}

/** The panel for what is picked: `{ title, hits, sub, line, then, rows, broken, buttons, note }`. */
function panelOf(progress, { pick = null, move = null, ask = null }, readOnly, foe) {
  const { base } = progress;
  const panel = { title: '', hits: null, sub: '', line: '', then: '', rows: [], broken: [], buttons: [], note: '' };
  if (move) return { ...panel, title: `Move the ${nameOf(base, move)}`, sub: 'Pick a lit spot. Esc keeps it where it is.' };
  if (!pick) {
    const coming = foe && { line: `The ${SIDES[foe.by].short} is coming. ${foe.drops ? `${foe.drops} dropships.` : ''}`.trim(), note: 'Esc goes back to the choices.' };
    const broken = keysOf(base).filter((at) => thingAt(base, at).broken);
    return {
      ...panel,
      title: broken.length ? `${broken.length} ${broken.length === 1 ? 'thing is' : 'things are'} broken` : BASE_NAME,
      sub: broken.length || readOnly ? '' : 'Pick a place to build.',
      broken: broken.map((at) => ({ at, id: thingAt(base, at).id, name: nameOf(base, at), ...(readOnly ? {} : button(progress, { do: 'fix', at }, 'Fix')) })),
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
    const rows = readOnly ? [] : offers(progress, pick);
    return {
      ...panel, title: kind === 'lot' ? 'Empty lot' : 'Empty spot', sub: kind === 'lot' ? 'Building lot' : zoneOf(pick), rows,
      line: rows.length || readOnly ? '' : 'Nothing more to build here yet.',
    };
  }
  const out = {
    ...panel, title: nameOf(base, pick), hits: hitsOf(t.id), line: THINGS[t.id][1],
    sub: [t.broken && 'Broken', `Level ${ROMAN[t.level]}`, zoneOf(pick)].filter(Boolean).join(' · '),
  };
  if (readOnly) return out;
  if (t.broken) {
    const fix = button(progress, { do: 'fix', at: pick }, 'Fix'), salvage = button(progress, { do: 'salvage', at: pick }, 'Salvage');
    if (ask === pick) Object.assign(salvage, { label: 'Salvage for', asked: true });
    out.buttons = [fix, salvage];
    if (yardWork(base)) {
      const mark = button(progress, { do: 'mark', at: pick }, base.yard.next === pick ? 'Unmark' : 'Yard: mend next');
      if (mark.ok) out.buttons.push({ ...mark, price: '' }); // (what stops it stops Fix too, and that says so)
    }
  } else if (t.level < 3 && (ON_SALE.includes(t.id))) {
    out.buttons = [button(progress, { do: 'improve', at: pick }, 'Improve')];
    out.then = nextLine(t);
  } else if (t.level >= 3) out.then = 'At its best.';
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
      defences: defencesLine(base),
      yard: yardLine(base),
      fixAll: !readOnly && every.keys.length ? { act: { do: 'fixAll' }, label: 'Fix all', price: scoreText(every.cost), short: !some.ok, why: some.ok ? '' : whyText(some.why), ok: some.ok } : null,
    },
    places: [...spots, ...lots, place('tower', 0, 0, 'tower', base, ui, lit)], walls, panel: panelOf(progress, ui, readOnly, foe),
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
