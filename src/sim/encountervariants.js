// The Encounters tab's variants of an entry, which its arrows step through: each of a role's designs (and a Ship's
// again as elites, once you have met that role as one), each of a derelict's satellite designs, and every
// combination of a host's (a boss's, a machine's with parts) hull and part designs; a capital ship is its one design.
// Read from the game's own plans; nothing here draws from a sim.
import { createRng } from '../core/rng.js';
import { planRole } from '../gen/sidekits.js';
import { SATELLITE_DESIGNS } from '../gen/satellites.js';
import { STRUCTURES } from '../gen/sites.js';
import { CAPITAL_PLANS } from '../gen/capitalplan.js';
import { bossParts, hostsParts } from './bossparts.js';
import { ENCOUNTER_SECTIONS } from './encounters.js';
import { KITS } from './kits.js';

const SCAN = 32;       // looks tried for a role's designs; every role's come up well within it
const HOST_SCAN = 512; // looks tried at most for a host's combinations; every host's come up well within it
const SHIPS = new Set(ENCOUNTER_SECTIONS.find((s) => s.title === 'Ships').ids);

/**
 * What a host is called in its label (a hull unless named here: an ovarch's design is where its egg sac
 * hangs), and each kind of part.
 */
const HOST_NOUNS = { leviathan: 'head', ringfort: 'hub', ovarch: 'sac', prism: 'crystal' };
const PART_NOUNS = { turret: 'turrets', hangar: 'bays', vent: 'vents', broadside: 'batteries', coil: 'body', node: 'nodes', ring: 'rings', pylon: 'pylons', capacitor: 'banks', pulser: 'machines', saw: 'saws', buzzblade: 'saw', gear: 'gears', reflector: 'mirrors', aegisring: 'ring', tetherarm: 'arms' };
/** Whether ship `id` carries parts of its own (a boss, a buzzsaw), so its variants are its combinations. */
const hosts = (id) => hostsParts(planRole(createRng(0), id));

const capital = (s) => s[0].toUpperCase() + s.slice(1);

const looksCache = new Map();
/** The first look of each of `role`'s designs, in the order they come up. */
export function designLooks(role) {
  if (!looksCache.has(role)) {
    const firsts = new Map();
    for (let look = 0; look < SCAN; look++) {
      const { design } = planRole(createRng(look), role);
      if (!firsts.has(design)) firsts.set(design, look);
    }
    looksCache.set(role, [...firsts.values()]);
  }
  return looksCache.get(role);
}

/** Host `role` at `look`: its own design, then each kind of part's, in bossParts order, with the kinds. */
function hostDesigns(role, look) {
  const host = planRole(createRng(look), role);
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
function hostCombos(role) {
  if (hostCache.has(role)) return hostCache.get(role);
  const { kinds } = hostDesigns(role, 0);
  const at = (look) => {
    const found = hostDesigns(role, look);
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
  hostCache.set(role, result);
  return result;
}

/** A host variant's label: "Bulwark hull · twin turrets · clam bays". */
function hostLabel(role, kinds, designs) {
  const [host, ...parts] = designs;
  return [`${capital(host)} ${HOST_NOUNS[role] ?? 'hull'}`, ...parts.map((d, k) => `${d} ${PART_NOUNS[kinds[k]] ?? `${kinds[k]}s`}`)].join(' · ');
}

const variantsCache = new Map();
/**
 * Encounter `id`'s variants in the order its arrows step through them: `[{ key, look, elite, design, label }]`.
 * `look` builds it (null for a derelict or a structure, drawn by `design`); `design` is its design (a host's: its
 * own and each part kind's, as a list). `elites` is the record of kitted ships shot down by role: a Ship's
 * designs come again as elites once it holds one of that role, if the role flies kitted at all (see kits.js KITS: a
 * Reaver never does). Worked out once for each entry with and without its
 * elites, and frozen, since every caller shares the list.
 */
export function encounterVariants(id, elites) {
  const met = SHIPS.has(id) && Object.hasOwn(KITS, id) && Object.hasOwn(elites, id) && elites[id] > 0;
  const key = `${id}:${met}`;
  if (!variantsCache.has(key)) variantsCache.set(key, Object.freeze(buildVariants(id, met).map((v) => Object.freeze(v))));
  return variantsCache.get(key);
}

/** Encounter `id`'s variants (see encounterVariants), with a Ship's elites once `met`. */
function buildVariants(id, met) {
  if (id === 'derelict') return SATELLITE_DESIGNS.map((design) => ({ key: design, look: null, elite: false, design, label: capital(design) }));
  if (Object.hasOwn(STRUCTURES, id)) return [{ key: id, look: null, elite: false, design: id, label: capital(id) }];
  if (Object.hasOwn(CAPITAL_PLANS, id)) return [{ key: id, look: null, elite: false, design: id, label: CAPITAL_PLANS[id].name }];
  if (hosts(id)) {
    const { kinds, combos } = hostCombos(id);
    return combos.map(({ look, designs }) => ({ key: designs.join('-'), look, elite: false, design: Object.freeze([...designs]), label: hostLabel(id, kinds, designs) }));
  }
  const plain = designLooks(id).map((look) => {
    const { design } = planRole(createRng(look), id);
    return { key: design, look, elite: false, design, label: capital(design) };
  });
  return met ? [...plain, ...plain.map((v) => ({ ...v, key: `${v.key}-elite`, elite: true, label: `${v.label} · elite` }))] : plain;
}
