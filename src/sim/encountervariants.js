// The Encounters tab's variants of an entry, which its arrows step through: each of a role's designs (and a Ship's
// again as elites, once you have met that role as one), each of a derelict's satellite designs, each great walker, and every
// combination of a host's (a boss's, a machine's with parts) hull and part designs; a capital ship is its one design.
// A type a side builds in its own look is staged for one side at a time (the page it is on, see encounterpages.js):
// its designs are that side's. Read from the game's own plans; nothing here draws from a sim.
import { createRng } from '../core/rng.js';
import { buildersOf, planRole } from '../gen/sidekits.js';
import { SATELLITE_DESIGNS, SATELLITE_NAMES } from '../gen/satellites.js';
import { burnerOf } from '../gen/shipkit/burners.js';
import { DESIGNS_OF_AIRFIELD } from '../gen/shipplan.js';
import { STRUCTURES } from '../gen/sites.js';
import { CAPITAL_PLANS } from '../gen/capitalplan.js';
import { CRESCENT_PLAN } from '../gen/crescentplan.js';
import { DIVER } from '../gen/diverplan.js';
import { FORT } from '../gen/fortplan.js';
import { CRUISER_PLANS } from '../gen/cruiserplan.js';
import { RIVAL_SAT_PLANS } from '../gen/rivalsatplan.js';
import { WALKERS } from '../gen/walkerplan.js';
import { bossParts, hostsParts } from './bossparts.js';
import { ENCOUNTER_SECTIONS } from './encounters.js';
import { KITS } from './kits.js';
import { SIDE_IDS, sideCopy } from './sides.js';
import { WAR_UNITS } from './warunits.js';

const SCAN = 32;       // looks tried for a role's designs; every role's come up well within it
const HOST_SCAN = 512; // looks tried at most for a host's combinations; every host's come up well within it
const SHIPS = new Set(ENCOUNTER_SECTIONS.find((s) => s.title === 'Ships').ids);

/**
 * What a host is called in its label (a hull unless named here), and each kind of part.
 */
const HOST_NOUNS = { stormfort: 'keep' };
const PART_NOUNS = { turret: 'turrets', deckgun: 'deck guns', hangar: 'bays', vent: 'vents', broadside: 'guns', slab: 'slabs', rack: 'racks', frame: 'doors', stormcoil: 'coils', speargun: 'spear guns', organgun: 'turrets', organsat: 'satellites', organbay: 'bay', nose: 'nose guns', drive: 'engines', veilmast: 'masts', tailgun: 'tail gun', hatch: 'hatches', rockets: 'rocket boxes', core: 'core', bridge: 'bridge', coil: 'body', node: 'nodes', capacitor: 'banks', pulser: 'machines', launcher: 'launchers', buzzblade: 'saw', gear: 'gears', reflector: 'mirrors', aegisring: 'ring', tetherarm: 'arms' };
/** Whether ship `id` (as `side` builds it, if a side does) carries parts of its own (a boss, a buzzsaw), so its variants are its combinations. */
const hosts = (id, side) => hostsParts(planRole(createRng(0), id, side));

const capital = (s) => s[0].toUpperCase() + s.slice(1);

/** What a design is called in a label: a side's by the side (its one design), any other by its own name. */
const designName = (design, side) => (side ? sideCopy(side).short : capital(design));

const looksCache = new Map();
/** The first look of each of `role`'s designs (as `side` builds it, if a side does), in the order they come up. */
export function designLooks(role, side = null) {
  const key = `${role}:${side}`;
  if (!looksCache.has(key)) {
    const firsts = new Map();
    for (let look = 0; look < SCAN; look++) {
      const { design } = planRole(createRng(look), role, side);
      if (!firsts.has(design)) firsts.set(design, look);
    }
    looksCache.set(key, [...firsts.values()]);
  }
  return looksCache.get(key);
}

/** Host `role` (as `side` builds it) at `look`: its own design, then each kind of part's, in bossParts order, with the kinds. */
function hostDesigns(role, side, look) {
  const host = planRole(createRng(look), role, side);
  const parts = bossParts(host, look);
  const kinds = [...new Set(parts.map((p) => p.role))];
  return { kinds, designs: [host.design, ...kinds.map((k) => parts.find((p) => p.role === k).plan.design)] };
}

/**
 * Index tuples over `sizes` in reflected (Gray) order: each differs from the one before in one place, the first
 * place changing slowest.
 */
function grayOrder(sizes) {
  if (!sizes.length) return [[]];
  const rest = grayOrder(sizes.slice(1));
  const out = [];
  for (let i = 0; i < sizes[0]; i++) for (const tail of i % 2 ? [...rest].reverse() : rest) out.push([i, ...tail]);
  return out;
}

const hostCache = new Map();
/**
 * A host's combinations: for every combination of the designs its host and each kind of part come in (those the
 * first SCAN looks build, as for a role), the first look that builds it, in Gray order. Every look it reads must mount
 * the same kinds of part in the same order, since a design is filed by its place. `{ kinds, combos: [{ look, designs
 * }] }`.
 */
function hostCombos(role, side) {
  const cacheKey = `${role}:${side}`;
  if (hostCache.has(cacheKey)) return hostCache.get(cacheKey);
  const { kinds } = hostDesigns(role, side, 0);
  const at = (look) => {
    const found = hostDesigns(role, side, look);
    if (found.kinds.join() !== kinds.join()) throw new Error(`${role}: look ${look} mounts ${found.kinds.join(', ')}, look 0 ${kinds.join(', ')}`);
    return found.designs;
  };
  const slots = [[], ...kinds.map(() => [])]; // the host's designs, then each kind's, in the order they came up
  for (let look = 0; look < SCAN; look++) {
    at(look).forEach((d, k) => { if (!slots[k].includes(d)) slots[k].push(d); });
  }
  const wanted = grayOrder(slots.map((s) => s.length)).map((idx) => idx.map((i, k) => slots[k][i]));
  const keys = new Set(wanted.map((designs) => designs.join()));
  const firsts = new Map(); // a wanted combination's designs, joined, to its first look
  for (let look = 0; look < HOST_SCAN && firsts.size < keys.size; look++) {
    const key = at(look).join();
    if (keys.has(key) && !firsts.has(key)) firsts.set(key, look);
  }
  const combos = wanted.map((designs) => {
    const look = firsts.get(designs.join());
    if (look === undefined) throw new Error(`${role}: no look builds ${designs.join(', ')} in ${HOST_SCAN}`);
    return { look, designs };
  });
  const result = { kinds, combos };
  hostCache.set(cacheKey, result);
  return result;
}

/** A host variant's label: "Bulwark hull · twin turrets · clam bays" (as a side builds it, the side for the hull: "Compact · disc saw"). */
function hostLabel(role, side, kinds, designs) {
  const [host, ...parts] = designs;
  return [side ? designName(host, side) : `${capital(host)} ${HOST_NOUNS[role] ?? 'hull'}`, ...parts.map((d, k) => `${d === kinds[k] ? '' : `${d} `}${PART_NOUNS[kinds[k]] ?? `${kinds[k]}s`}`)].join(' · '); // (a warship's part has no design of its own to say)
}

const variantsCache = new Map();
/**
 * Encounter `id`'s variants as `side` builds it, in the order its arrows step through them: `[{ key, look, elite,
 * design, label, side }]`. `side` is the side whose look it is staged in (encounterpages.js entrySide): one of the
 * sides that build it (sidekits.js buildersOf), or null for a type no side builds in its own look. `look` builds it
 * (null for a derelict or a structure, drawn by `design`); `design` is its design (a host's: its own and each part
 * kind's, as a list). `elites` is the record of kitted ships shot down by role: a Ship's designs come again as elites
 * once it holds one of that role, if the role flies kitted at all (see kits.js KITS: a Reaver never does). Worked out
 * once for each entry and side, with and without its elites, and frozen, since every caller shares the list.
 */
export function encounterVariants(id, elites, side = null) {
  const builders = buildersOf(id);
  if (builders.length ? !builders.includes(side) : side !== null) {
    throw new Error(`a${/^[aeiou]/.test(id) ? 'n' : ''} ${id} is built by ${builders.length ? builders.join(', ') : 'no side'}, not ${side}`);
  }
  const met = SHIPS.has(id) && Object.hasOwn(KITS, id) && Object.hasOwn(elites, id) && elites[id] > 0;
  const key = `${id}:${side}:${met}`;
  if (!variantsCache.has(key)) variantsCache.set(key, Object.freeze(buildVariants(id, side, met).map((v) => Object.freeze({ ...v, side }))));
  return variantsCache.get(key);
}

/** Encounter `id`'s variants as `side` builds it (see encounterVariants), with a Ship's elites once `met`. */
function buildVariants(id, side, met) {
  if (id === 'derelict') return SATELLITE_DESIGNS.map((design) => ({ key: design, look: null, elite: false, design, label: SATELLITE_NAMES[design] }));
  if (Object.hasOwn(STRUCTURES, id)) return [{ key: id, look: null, elite: false, design: id, label: capital(id) }];
  if (Object.hasOwn(CAPITAL_PLANS, id)) return [{ key: id, look: null, elite: false, design: id, label: CAPITAL_PLANS[id].name }];
  if (id === CRESCENT_PLAN.design) return [{ key: id, look: null, elite: false, design: id, label: CRESCENT_PLAN.name }];
  if (id === 'fortcore') return ['hegemony', 'compact'].map((side) => ({ key: side, look: null, elite: false, side, design: 'fort', label: `${FORT.name}, the ${side === 'compact' ? 'Compact' : 'Hegemony'}'s` }));
  if (id === 'divercore') return [{ key: 'diver', look: null, elite: false, design: 'diver', label: DIVER.name }];
  const sats = Object.values(RIVAL_SAT_PLANS).filter((p) => p.known === id); // a navy's satellite, its three sizes
  if (sats.length) return sats.map((p) => ({ key: p.design, look: null, elite: false, design: p.design, label: p.size[0].toUpperCase() + p.size.slice(1) }));
  if (Object.hasOwn(CRUISER_PLANS, id)) return [{ key: id, look: null, elite: false, design: id, label: CRUISER_PLANS[id].name }];
  if (id === 'sheath') return [{ key: id, look: null, elite: false, design: id, label: 'Rogue cruiser' }];
  if (id === 'airfield') return DESIGNS_OF_AIRFIELD.map((holder) => ({ key: holder, look: null, elite: false, design: holder, label: sideCopy(holder).short, holder })); // by whose it is
  if (id === 'relay' || id === 'burner') return ['hegemony', 'compact', 'rogue'].map((holder) => ({ key: holder, look: 1, elite: false, design: id === 'burner' ? burnerOf(holder) : `${holder} relay`, label: sideCopy(holder).short, holder }));
  if (Object.hasOwn(WAR_UNITS, id)) return SIDE_IDS.map((holder) => ({ key: holder, look: null, elite: false, design: holder, label: sideCopy(holder).short, holder }));
  if (id === 'walkercore') return Object.keys(WALKERS).map((design) => ({ key: design, look: null, elite: false, design, label: WALKERS[design].name }));
  if (hosts(id, side)) {
    const { kinds, combos } = hostCombos(id, side);
    return combos.map(({ look, designs }) => ({ key: designs.join('-'), look, elite: false, design: Object.freeze([...designs]), label: hostLabel(id, side, kinds, designs) }));
  }
  const plain = designLooks(id, side).map((look) => {
    const { design } = planRole(createRng(look), id, side);
    return { key: design, look, elite: false, design, label: designName(design, side) };
  });
  return met ? [...plain, ...plain.map((v) => ({ ...v, key: `${v.key}-elite`, elite: true, label: `${v.label} · elite` }))] : plain;
}
