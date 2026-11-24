// The Encounters tab's variants of an entry, which its arrows step through: each of a role's designs (and a Ship's
// again as elites, once you have met that role as one), each of a derelict's satellite designs, and every
// combination of a boss's hull and part designs. Read from the game's own plans; nothing here draws from a sim.
import { createRng } from '../core/rng.js';
import { planShip } from '../gen/shipplan.js';
import { SATELLITE_DESIGNS } from '../gen/satellites.js';
import { STRUCTURES } from '../gen/sites.js';
import { bossParts } from './bossparts.js';
import { ENCOUNTER_SECTIONS } from './encounters.js';

const SCAN = 32;       // looks tried for a role's designs; every role's come up well within it
const BOSS_SCAN = 512; // looks tried at most for a boss's combinations; every boss's come up well within it
const SHIPS = new Set(ENCOUNTER_SECTIONS.find((s) => s.title === 'Ships').ids);
const BOSSES = new Set(ENCOUNTER_SECTIONS.find((s) => s.title === 'Bosses').ids);

/**
 * What a boss's host is called in its label (a hull unless named here: an ovarch's design is where its egg sac
 * hangs), and each kind of part.
 */
const HOST_NOUNS = { leviathan: 'head', ringfort: 'hub', ovarch: 'sac' };
const PART_NOUNS = { turret: 'turrets', hangar: 'bays', vent: 'vents', broadside: 'batteries', coil: 'body', node: 'nodes', ring: 'rings', pylon: 'pylons' };

const capital = (s) => s[0].toUpperCase() + s.slice(1);

const looksCache = new Map();
/** The first look of each of `role`'s designs, in the order they come up. */
export function designLooks(role) {
  if (!looksCache.has(role)) {
    const firsts = new Map();
    for (let look = 0; look < SCAN; look++) {
      const { design } = planShip(createRng(look), role);
      if (!firsts.has(design)) firsts.set(design, look);
    }
    looksCache.set(role, [...firsts.values()]);
  }
  return looksCache.get(role);
}

/** Boss `role` at `look`: its host's design, then each kind of part's, in bossParts order, with the kinds. */
function bossDesigns(role, look) {
  const host = planShip(createRng(look), role);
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

const bossCache = new Map();
/**
 * A boss's combinations: for every combination of the designs its host and each kind of part come in, the first
 * look that builds it, in Gray order. `{ kinds, combos: [{ look, designs }] }`.
 */
function bossCombos(role) {
  if (bossCache.has(role)) return bossCache.get(role);
  const firsts = new Map(); // a combination's designs, joined, to its first look
  let kinds = [], slots = []; // each place's designs, in the order they came up
  for (let look = 0; look < BOSS_SCAN; look++) {
    const found = bossDesigns(role, look);
    kinds = found.kinds;
    found.designs.forEach((d, k) => {
      slots[k] ??= [];
      if (!slots[k].includes(d)) slots[k].push(d);
    });
    const key = found.designs.join();
    if (!firsts.has(key)) firsts.set(key, look);
    if (look >= SCAN && firsts.size === slots.reduce((n, s) => n * s.length, 1)) break;
  }
  const combos = grayOrder(slots.map((s) => s.length)).map((idx) => {
    const designs = idx.map((i, k) => slots[k][i]);
    const look = firsts.get(designs.join());
    if (look === undefined) throw new Error(`${role}: no look builds ${designs.join(', ')} in ${BOSS_SCAN}`);
    return { look, designs };
  });
  const result = { kinds, combos };
  bossCache.set(role, result);
  return result;
}

/** A boss variant's label: "Bulwark hull · twin turrets · clam bays". */
function bossLabel(role, kinds, designs) {
  const [host, ...parts] = designs;
  return [`${capital(host)} ${HOST_NOUNS[role] ?? 'hull'}`, ...parts.map((d, k) => `${d} ${PART_NOUNS[kinds[k]] ?? `${kinds[k]}s`}`)].join(' · ');
}

/**
 * Encounter `id`'s variants in the order its arrows step through them: `[{ key, look, elite, design, label }]`.
 * `look` builds it (null for a derelict or a structure, drawn by `design`); `design` is its design (a boss's: its
 * host's and each part kind's, as a list). `elites` is the record of kitted ships shot down by role: a Ship's
 * designs come again as elites once it holds one of that role.
 */
export function encounterVariants(id, elites) {
  if (id === 'derelict') return SATELLITE_DESIGNS.map((design) => ({ key: design, look: null, elite: false, design, label: capital(design) }));
  if (Object.hasOwn(STRUCTURES, id)) return [{ key: id, look: null, elite: false, design: id, label: capital(id) }];
  if (BOSSES.has(id)) {
    const { kinds, combos } = bossCombos(id);
    return combos.map(({ look, designs }) => ({ key: designs.join('-'), look, elite: false, design: designs, label: bossLabel(id, kinds, designs) }));
  }
  const plain = designLooks(id).map((look) => {
    const { design } = planShip(createRng(look), id);
    return { key: design, look, elite: false, design, label: capital(design) };
  });
  const met = SHIPS.has(id) && Object.hasOwn(elites, id) && elites[id] > 0;
  return met ? [...plain, ...plain.map((v) => ({ ...v, key: `${v.key}-elite`, elite: true, label: `${v.label} · elite` }))] : plain;
}
