// The encounters: the enemies and breakable structures the dock's Encounters tab lists, and the record of how many
// of each you have destroyed. A defeat is a player kill, a structure brought down or a derelict satellite your fire
// broke open; a boss counts when the boss
// itself dies (its parts are described in its entry, never counted on their own), a great walker or a diving warship when its core does, a capital ship when your fire
// breaks the part that cripples it (see capitalraid.js), and a cruiser when you break it, in a wave
// or a fleet battle (see cruiser.js, crescent.js).

import { SIM_SIDES } from './sides.js';

/** The kinds of encounter, in order, and the ids in each: the catalogue the Encounters tab's pages are made from (see encounterpages.js). */
export const ENCOUNTER_SECTIONS = Object.freeze([
  { title: 'Ships', ids: ['dart', 'strafer', 'grazer', 'rammer', 'sniper', 'minelayer', 'courier', 'frigate', 'shielder', 'gunboat', 'warden', 'aegis', 'reaver', 'tether', 'destroyerhegemony', 'destroyercompact'] },
  { title: 'Machines', ids: ['pulsedrone', 'scavenger', 'buzzsaw'] },
  { title: 'Creatures', ids: ['skimmer', 'rider', 'leech', 'jelly', 'spore', 'mimic', 'needlefin', 'veilwing', 'barbshell', 'striker', 'gunner', 'shutter'] },
  { title: 'Satellites', ids: ['derelict', 'relay', 'tender', 'ironstar', 'lensstation', 'seedcrown'] },
  { title: 'Ground', ids: ['generator', 'airfield', 'reactor', 'flak', 'battery', 'beamtower', 'mortar', 'pointdef', 'radar', 'popup', 'flakbattery', 'rocketcarrier', 'repairrig', 'smokegun', 'hive', 'spitter', 'eggsac', 'dropship', 'burner', 'truck', 'railcar', 'crawler', 'tank', 'pod', 'mast', 'silo', 'waybuoy', 'balloon', 'gasbarge', 'walkercore', 'divercore', 'fortcore'] },
  { title: 'Ground war', ids: ['frontline', 'postbunker', 'shieldvehicle', 'greatrockets', 'arcgun', 'commandcrawler'] }, // a battle on a planet's ground, and its units (see warunits.js)
  { title: 'Guards', ids: ['fork', 'anvil'] }, // an Organ's, and a gas giant's works'
  { title: 'Bosses', ids: ['carrier', 'dreadnought', 'arsenal', 'devilfish', 'stormfort', 'organ', 'barge', 'droneswarm', 'maelstrom', 'ghost', 'ovarch', 'prism', 'ironmaw', 'greatgate'] },
  { title: 'Capital ships', ids: ['meridian', 'bastion', 'hiveark'] },
  { title: 'Cruisers', ids: ['crescent', 'vigil', 'bombard', 'sheath'] },
]);

export const ENCOUNTER_IDS = Object.freeze(ENCOUNTER_SECTIONS.flatMap((s) => s.ids));
const KNOWN = new Set(ENCOUNTER_IDS);

/** Whether `id` is one of the encounters (a name every object has, such as `toString`, is not). */
export const isEncounter = (id) => KNOWN.has(id);

/** The sum of two count records (`{ [id]: count }`: defeats, or stowed consumables); neither is changed. */
export function addCounts(a, b) {
  const sum = { ...a };
  for (const [id, n] of Object.entries(b)) sum[id] = (sum[id] ?? 0) + n;
  return sum;
}

const isRecord = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);

/** Names a record was once kept under, by the name it goes on under: the Devilfish came in the Leviathan's place. */
const RENAMED = Object.freeze({ devilfish: 'leviathan' });
const count = (saved, id) => (Object.hasOwn(saved, id) && Number.isSafeInteger(saved[id]) && saved[id] > 0 ? saved[id] : 0);

/** A defeat record from whatever was saved: only `ids` (the known ones) with a whole count above 0, an old name's added to its new one's. */
export function mergeDefeats(saved, ids = ENCOUNTER_IDS) {
  const out = {};
  if (!isRecord(saved)) return out;
  for (const id of ids) {
    const n = count(saved, id) + (RENAMED[id] ? count(saved, RENAMED[id]) : 0);
    if (n > 0) out[id] = n;
  }
  return out;
}

/** The elites record (kitted ships shot down, by role) from whatever was saved: only the Ships, cleaned as defeats are. */
export const mergeElites = (saved) => mergeDefeats(saved, ENCOUNTER_SECTIONS[0].ids);

// The record by side, `{ [side]: { [id]: count } }`: of the defeats of a type more than one side builds (a shared
// raider role), how many were each side's. It sits beside the record by type, which still counts every defeat.

/** The sum of two records by side (see addCounts); neither is changed. */
export function addSideCounts(a, b) {
  const sum = { ...a };
  for (const [side, counts] of Object.entries(b)) sum[side] = addCounts(sum[side] ?? {}, counts);
  return sum;
}

/** A record by side from whatever was saved: each side in the sim (SIM_SIDES) cleaned as defeats are, a side with none left out. None in a save from before. */
export function mergeSideDefeats(saved) {
  const out = {};
  if (!isRecord(saved)) return out;
  for (const side of SIM_SIDES) {
    const counts = Object.hasOwn(saved, side) ? mergeDefeats(saved[side]) : {};
    if (Object.keys(counts).length) out[side] = counts;
  }
  return out;
}
