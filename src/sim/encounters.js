// The encounters: the enemies and breakable structures the dock's Encounters tab lists, and the record of how many
// of each you have destroyed. A defeat is a player kill or a structure brought down; a boss counts when the boss
// itself dies (its parts are described in its entry, never counted on their own).
import { createRng } from '../core/rng.js';
import { ENVIRONMENTS, ENVIRONMENT_NAMES } from '../gen/scene.js';
import { planShip } from '../gen/shipplan.js';
import { LAYOUTS, STRUCTURES } from '../gen/sites.js';
import { ROLE_STATS } from './ai.js';
import { layerHits } from './matchups.js';
import { PLANET_FROM, bossOf, roleMix } from './run.js';
import { POINTS } from './world.js';

/** The four sections of the Encounters tab, in order, and the ids in each. */
export const ENCOUNTER_SECTIONS = Object.freeze([
  { title: 'Ships', ids: ['dart', 'strafer', 'rammer', 'sniper', 'minelayer', 'frigate', 'shielder', 'gunboat'] },
  { title: 'Creatures', ids: ['leech', 'jelly', 'spore', 'mimic'] },
  { title: 'Ground', ids: ['generator', 'flak', 'hive', 'tank', 'pod', 'mast', 'silo'] },
  { title: 'Bosses', ids: ['carrier', 'dreadnought', 'leviathan'] },
]);

export const ENCOUNTER_IDS = Object.freeze(ENCOUNTER_SECTIONS.flatMap((s) => s.ids));
const KNOWN = new Set(ENCOUNTER_IDS);

/** Whether `id` is one of the encounters (a name every object has, such as `toString`, is not). */
export const isEncounter = (id) => KNOWN.has(id);

/** The sum of two defeat records; neither is changed. */
export function addDefeats(a, b) {
  const sum = { ...a };
  for (const [id, n] of Object.entries(b)) sum[id] = (sum[id] ?? 0) + n;
  return sum;
}

/** A defeat record from whatever was saved: only known ids with a whole count above 0. */
export function mergeDefeats(saved) {
  const out = {};
  if (saved === null || typeof saved !== 'object' || Array.isArray(saved)) return out;
  for (const id of ENCOUNTER_IDS) {
    const n = Object.hasOwn(saved, id) ? saved[id] : undefined;
    if (Number.isSafeInteger(n) && n > 0) out[id] = n;
  }
  return out;
}

// ---- The entries: the words are written here; every number, place and weakness comes from the game's tables ----

/** Each encounter's (and each boss part's) name, what it is and how it fights, and a tip for beating it. */
const ENTRIES = {
  dart: {
    name: 'Dart', description: 'Raider fighters that come in packs of three. They dive in, fire a burst, then break away and swing round for another pass.',
    tip: 'Light ships take extra from energy weapons. Catch them as they swing back round.',
  },
  strafer: {
    name: 'Strafer', description: 'A shielded fighter that circles you and fires in bursts.',
    tip: 'Energy strips its shield fast; kinetic rounds glance off it.',
  },
  rammer: {
    name: 'Rammer', description: 'Unarmed, and built to crash into you: it charges at full boost.',
    tip: 'Keep moving across its line. A charge that misses has to come all the way round again.',
  },
  sniper: {
    name: 'Sniper', description: 'Hangs far ahead and off to one side, then aims a long beam at you. A cue shows before it fires.',
    tip: 'Turn off its line when the cue shows. A stunned sniper loses its charge.',
  },
  minelayer: {
    name: 'Minelayer', description: 'Runs up beside your path and crosses it, sowing mines across the way ahead.',
    tip: 'Bring it down before it crosses, and watch the path it just laid.',
  },
  frigate: {
    name: 'Missile frigate', description: 'Keeps its distance, circling, and launches homing missiles.',
    tip: 'Close in on it. Flares throw its missiles off.',
  },
  shielder: {
    name: 'Shield drone', description: 'Shelters the ships around it: while it lives they take a quarter of the damage.',
    tip: 'Kill the drone first, then its friends.',
  },
  gunboat: {
    name: 'Gunboat', description: 'A heavy raider that holds station off your side, its turrets firing at you whichever way it faces.',
    tip: 'Strip the shield with energy, then use explosives on the armour.',
  },
  leech: {
    name: 'Leech', description: 'Flies straight at you and latches on, draining your shield, then your hull.',
    tip: 'Boost to shake it off: it is flung away, stunned.',
  },
  jelly: {
    name: 'Spore jelly', description: 'Drifts near you and pulses a shock ring that hurts and shoves. It bursts into spores when it dies.',
    tip: 'Kinetic weapons tear creatures. Keep clear of the spores it leaves.',
  },
  spore: {
    name: 'Spore', description: 'A small creature that homes in and pops against your hull. It soon withers.',
    tip: 'Shoot them as they come, or outfly them until they wither.',
  },
  mimic: {
    name: 'Mimic', description: 'Looks like a rock and lies still until you come close, then circles you and lunges.',
    tip: 'Before it lunges it slows and turns to face you: that is the moment to move.',
  },
  generator: {
    name: 'Shield generator', description: 'One of the targets you are sent down to a planet for. It does not fight, only waits behind a deep shield.',
    tip: 'Energy for the shield, then explosives for the structure.',
  },
  flak: {
    name: 'Flak gun', description: 'A ground gun that fires bursting shells up at you.',
    tip: 'Explosives level structures. Do not linger above it.',
  },
  hive: {
    name: 'Hive', description: 'A creature nest on the ground that sends spores at you while you are within reach.',
    tip: 'Kinetic weapons tear it. Thin out its spores or keep moving.',
  },
  tank: {
    name: 'Fuel tank', description: 'Stands in a row with others. It goes up when shot, and its blast sets off the next.',
    tip: 'Hit one end of a row and let the chain do the rest, from a distance: the blast hurts you too.',
  },
  pod: {
    name: 'Spore pod', description: 'Grows in clusters round a hive. It bursts when shot, hurting everything near it.',
    tip: 'One pod sets off the next, as fuel tanks do.',
  },
  mast: {
    name: 'Mast', description: 'A tall, thin antenna mast at outposts and mining camps.',
    tip: 'Thin from every side: line up before you fire.',
  },
  silo: {
    name: 'Silo', description: 'A big storage silo: slow to bring down, and the structure worth the most.',
    tip: 'Explosives make short work of it.',
  },
  carrier: {
    name: 'Carrier', description: 'A capital ship that circles you while its parts fight: turrets on its hull, and two hangar bays launching fighters.',
    tip: 'Its hull is armoured while a bay stands. Take out the bays: each one tears into the hull.',
  },
  dreadnought: {
    name: 'Dreadnought', description: 'A capital ship that circles you, then charges and sweeps a wide beam across your path.',
    tip: 'Its hull is armoured while a vent stands. Destroy the vents: each one tears into the hull.',
  },
  leviathan: {
    name: 'Leviathan', description: 'A vast creature that weaves round you, its body trailing behind its head and glowing nodes riding it.',
    tip: 'Its head is armoured while a node stands. Shoot the nodes; a hit on the body passes half to the head.',
  },
  // A boss's parts, described in its entry.
  turret: { name: 'Turret', description: 'A gun on the hull. It fires at you while you are on its side of the ship.' },
  hangar: { name: 'Hangar bay', description: "Launches the carrier's fighters. Destroying it tears into the hull." },
  vent: { name: 'Vent', description: "A weak point on the dreadnought's hull. Destroying it tears into the hull." },
  coil: { name: 'Body', description: "The leviathan's trailing segments. They never break, but half of every hit passes to the head." },
  node: { name: 'Node', description: 'A glowing node riding the body. Destroying it tears into the head.' },
};

export const CLASS_NAMES = Object.freeze({ light: 'Light ship', armoured: 'Armoured', creature: 'Creature', structure: 'Structure' });
const LAYOUT_NAMES = { outpost: 'Outposts', camp: 'Mining camps', nest: 'Nests round hives' };
const GROUND_PLACES = {
  generator: ['Planet surfaces, as a target'],
  flak: ['Planet surfaces, as a target', 'Outposts, camps and nests, standing guard from sector 4'],
  hive: ['Planet surfaces where creatures live, as a target'],
};
const LAST_SECTOR = 12; // how far ahead "where found" looks for a role's first sector or a boss's sectors

// The leviathan's body is laid on its trail by the sim, not mounted on its plan.
const BODY_PARTS = { leviathan: ['coil', 'node'] };

/** What an enemy of role `id` (or a structure of that kind) is to the player's weapons, and what it pays. */
function statsOf(id) {
  if (Object.hasOwn(STRUCTURES, id)) {
    const s = STRUCTURES[id];
    return { class: s.class, hull: s.hp, shield: 0, explodes: s.blast !== null, points: s.points };
  }
  const s = ROLE_STATS[id];
  return { class: s.class, hull: s.hull, shield: s.shield, explodes: false, points: POINTS[id] };
}

/** The layers a hit meets, outermost first (the shield while it has one, then its class), with each kind's multiplier. */
const weaknessesOf = ({ shield, class: cls }) => [...(shield > 0 ? ['shield'] : []), cls].map((layer) => ({ layer, hits: layerHits(layer) }));

const sectorsWhere = (test) => Array.from({ length: LAST_SECTOR }, (_, i) => i + 1).filter(test);

/** Where an encounter in `section` is met, and from which sector. */
function foundOf(id, section) {
  if (section === 'Bosses') {
    const sectors = sectorsWhere((s) => bossOf(s) === id);
    return { from: sectors[0], places: [`The boss of sectors ${sectors.slice(0, 4).join(', ')}…`] };
  }
  if (section === 'Ground') {
    if (Object.hasOwn(GROUND_PLACES, id)) return { from: PLANET_FROM, places: GROUND_PLACES[id] };
    const layouts = Object.entries(LAYOUTS).filter(([, l]) => [...l.pieces, ...l.rows].some(([kind]) => kind === id));
    return { from: PLANET_FROM, places: layouts.map(([name]) => `${LAYOUT_NAMES[name]} on planet surfaces`) };
  }
  if (id === 'spore') {
    const parents = Object.keys(ROLE_STATS).filter((role) => ROLE_STATS[role].brood === id);
    return { from: foundOf(parents[0], 'Creatures').from, places: [...parents.map((role) => `Burst from a dying ${ENTRIES[role].name.toLowerCase()}`), 'Sent by hives'] };
  }
  const firstIn = (env) => sectorsWhere((s) => roleMix(s, env).some(([role]) => role === id))[0];
  const envs = ENVIRONMENTS.filter((env) => firstIn(env) !== undefined);
  const from = Math.min(...envs.map(firstIn));
  if (section === 'Ships') return { from, places: envs.length === ENVIRONMENTS.length ? ['Every environment'] : envs.map((e) => ENVIRONMENT_NAMES[e]) };
  return { from, places: [...envs.map((e) => ENVIRONMENT_NAMES[e]), ...(id === 'mimic' ? ['Lying dormant on planet surfaces'] : [])] };
}

/** A boss's parts in the order its plan mounts them (one of each), then its body's; each with what it is and its weaknesses. */
function partsOf(id) {
  const mounts = planShip(createRng(0), id).mounts ?? [];
  const roles = [...new Set([...mounts.map((m) => m.kind), ...(BODY_PARTS[id] ?? [])])];
  return roles.map((role) => ({ role, ...ENTRIES[role], weaknesses: weaknessesOf(ROLE_STATS[role]) }));
}

/**
 * Everything the Encounters tab shows about `id`: its name, description and tip; its class, traits and base hull,
 * shield and points; its weaknesses layer by layer (the matchup table's); where it is found and from which sector;
 * and for a boss, its parts.
 */
export function encounterFacts(id) {
  if (!isEncounter(id)) throw new Error(`unknown encounter '${id}'`);
  const section = ENCOUNTER_SECTIONS.find((s) => s.ids.includes(id)).title;
  const stats = statsOf(id);
  const traits = [CLASS_NAMES[stats.class], ...(stats.shield > 0 ? ['Shielded'] : []), ...(stats.explodes ? ['Explodes'] : [])];
  return {
    id, section, ...ENTRIES[id], class: stats.class, traits, hull: stats.hull, shield: stats.shield, points: stats.points,
    weaknesses: weaknessesOf(stats), found: foundOf(id, section), parts: section === 'Bosses' ? partsOf(id) : [],
  };
}
